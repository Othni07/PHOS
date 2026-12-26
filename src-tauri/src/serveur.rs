//! Le serveur du culte, embarqué : les pages et le relais vers OBS.
//!
//! Même contrat que `scripts/serveur.ts` et `scripts/relais.ts`, dont les
//! commentaires disent le pourquoi. Les pages ne savent pas lequel des deux
//! leur répond.

use std::io::ErrorKind;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, TcpListener, UdpSocket};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::extract::ws::{Message, Utf8Bytes, WebSocket, WebSocketUpgrade};
use axum::extract::{ConnectInfo, Query, Request, State};
use axum::http::{header, HeaderMap, Method, StatusCode, Uri};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;
use tokio::sync::broadcast;

/// Le même port que la version navigateur : l'adresse saisie dans OBS vaut
/// pour les deux.
pub const PORT: u16 = 5173;

/// Rend le contenu d'un fichier de l'application, ou rien s'il n'y est pas.
pub type Fichiers = Arc<dyn Fn(&str) -> Option<Vec<u8>> + Send + Sync>;

struct Relais {
    jeton: String,
    dernier: Mutex<Option<Utf8Bytes>>,
    envois: broadcast::Sender<(u64, Utf8Bytes)>,
    prochain: Mutex<u64>,
    fichiers: Fichiers,
    /// Dossier où l'opérateur dépose ses propres recueils et versions.
    ajouts: Option<PathBuf>,
}

fn est_locale(adresse: SocketAddr) -> bool {
    adresse.ip().to_canonical().is_loopback()
}

fn hote_admis(entetes: &HeaderMap) -> bool {
    let Some(hote) = entetes.get(header::HOST).and_then(|h| h.to_str().ok()) else {
        return false;
    };
    let nom = match hote.rsplit_once(':') {
        Some((nom, port)) if port.bytes().all(|c| c.is_ascii_digit()) => nom,
        _ => hote,
    };
    let nom = nom.trim_start_matches('[').trim_end_matches(']');
    nom.eq_ignore_ascii_case("localhost") || nom.parse::<IpAddr>().is_ok()
}

fn origine_admise(entetes: &HeaderMap) -> bool {
    let Some(origine) = entetes.get(header::ORIGIN) else {
        return true;
    };
    let (Ok(origine), Some(Ok(hote))) = (
        origine.to_str(),
        entetes.get(header::HOST).map(|h| h.to_str()),
    ) else {
        return false;
    };
    origine.strip_prefix("http://") == Some(hote)
}

/// Les adresses de cette machine sur le réseau local, la plus probable devant :
/// celle de la carte que le système emploierait. « Connecter » une prise UDP
/// n'envoie rien, mais ne trouve rien non plus sur un Wi-Fi sans passerelle,
/// d'où les autres cartes à la suite.
fn adresses_locales() -> Vec<String> {
    let probable = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0))
        .and_then(|prise| {
            prise.connect((Ipv4Addr::new(192, 0, 2, 1), 9))?;
            prise.local_addr()
        })
        .map(|a| a.ip())
        .ok();
    let mut adresses: Vec<IpAddr> = if_addrs::get_if_addrs()
        .unwrap_or_default()
        .into_iter()
        .map(|carte| carte.ip())
        .chain(probable)
        .filter(|ip| matches!(ip, IpAddr::V4(v4) if !v4.is_loopback() && !v4.is_link_local() && !v4.is_unspecified()))
        .collect();
    adresses.sort_by_key(|ip| (Some(*ip) != probable, *ip));
    adresses.dedup();
    adresses.iter().map(IpAddr::to_string).collect()
}

async fn filtrer(requete: Request, suite: Next) -> Response {
    if hote_admis(requete.headers()) {
        suite.run(requete).await
    } else {
        StatusCode::FORBIDDEN.into_response()
    }
}

async fn donner_jeton(
    State(relais): State<Arc<Relais>>,
    ConnectInfo(client): ConnectInfo<SocketAddr>,
) -> Response {
    if !est_locale(client) {
        return StatusCode::FORBIDDEN.into_response();
    }
    Json(serde_json::json!({ "jeton": relais.jeton, "adresses": adresses_locales() }))
        .into_response()
}

#[derive(Deserialize)]
struct Acces {
    jeton: Option<String>,
}

async fn brancher(
    State(relais): State<Arc<Relais>>,
    ConnectInfo(client): ConnectInfo<SocketAddr>,
    Query(acces): Query<Acces>,
    entetes: HeaderMap,
    montee: WebSocketUpgrade,
) -> Response {
    let connue = est_locale(client) || acces.jeton.as_deref() == Some(&relais.jeton);
    if !connue || !origine_admise(&entetes) {
        return StatusCode::FORBIDDEN.into_response();
    }
    montee.on_upgrade(move |ws| relayer(relais, ws))
}

async fn relayer(relais: Arc<Relais>, mut ws: WebSocket) {
    let moi = {
        let mut prochain = relais.prochain.lock().unwrap();
        *prochain += 1;
        *prochain
    };
    // S'abonner avant de lire le dernier état : dans l'autre ordre, un verset
    // envoyé entre les deux ne serait jamais reçu.
    let mut recus = relais.envois.subscribe();
    let dernier = relais.dernier.lock().unwrap().clone();
    if let Some(etat) = dernier {
        if ws.send(Message::Text(etat)).await.is_err() {
            return;
        }
    }

    loop {
        tokio::select! {
            message = ws.recv() => match message {
                Some(Ok(Message::Text(texte))) => {
                    if !texte.contains("\"__projecteur\"") {
                        *relais.dernier.lock().unwrap() = Some(texte.clone());
                    }
                    let _ = relais.envois.send((moi, texte));
                }
                Some(Ok(Message::Close(_)) | Err(_)) | None => return,
                Some(Ok(_)) => {}
            },
            envoi = recus.recv() => {
                let texte = match envoi {
                    Ok((auteur, _)) if auteur == moi => continue,
                    Ok((_, texte)) => texte,
                    // Un client trop lent a manqué des messages : seul le
                    // dernier état compte, on le lui redonne.
                    Err(broadcast::error::RecvError::Lagged(_)) => {
                        match relais.dernier.lock().unwrap().clone() {
                            Some(etat) => etat,
                            None => continue,
                        }
                    }
                    Err(broadcast::error::RecvError::Closed) => return,
                };
                if ws.send(Message::Text(texte)).await.is_err() {
                    return;
                }
            }
        }
    }
}

fn type_de(chemin: &str) -> &'static str {
    match chemin.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "svg" => "image/svg+xml",
        "woff2" => "font/woff2",
        "txt" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

/// Un fichier de `data/` déposé par l'opérateur l'emporte sur celui livré.
/// Aucun sous-dossier : le nom seul désigne le fichier, rien n'en sort.
async fn ajout(relais: &Relais, chemin: &str) -> Option<Vec<u8>> {
    let nom = chemin.strip_prefix("data/")?;
    let sur = nom.ends_with(".json")
        && nom.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c));
    if !sur {
        return None;
    }
    let fichier = relais.ajouts.as_ref()?.join(nom);
    tokio::task::spawn_blocking(move || std::fs::read(fichier).ok())
        .await
        .ok()?
}

async fn servir(State(relais): State<Arc<Relais>>, methode: Method, uri: Uri) -> Response {
    if methode != Method::GET && methode != Method::HEAD {
        return StatusCode::METHOD_NOT_ALLOWED.into_response();
    }
    let chemin = match uri.path() {
        "/" | "/console" => "index.html",
        "/projection" => "projection.html",
        "/overlay" => "overlay.html",
        autre => autre.trim_start_matches('/'),
    };
    let contenu = match ajout(&relais, chemin).await {
        Some(contenu) => Some(contenu),
        None => (relais.fichiers)(chemin),
    };
    let Some(contenu) = contenu else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let garde = if chemin.starts_with("assets/") {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };
    let entetes = [
        (header::CONTENT_TYPE, type_de(chemin).to_string()),
        (header::CACHE_CONTROL, garde.to_string()),
        (header::CONTENT_LENGTH, contenu.len().to_string()),
    ];
    let corps = if methode == Method::HEAD { Body::empty() } else { Body::from(contenu) };
    (entetes, corps).into_response()
}

fn routes(fichiers: Fichiers, ajouts: Option<PathBuf>) -> Router {
    let mut hasard = [0u8; 16];
    getrandom::fill(&mut hasard).expect("hasard du système");
    let relais = Arc::new(Relais {
        jeton: hasard.iter().map(|o| format!("{o:02x}")).collect(),
        dernier: Mutex::new(None),
        envois: broadcast::channel(64).0,
        prochain: Mutex::new(0),
        fichiers,
        ajouts,
    });
    Router::new()
        .route("/obs", get(brancher))
        .route("/obs/jeton", get(donner_jeton))
        .fallback(servir)
        .layer(middleware::from_fn(filtrer))
        .with_state(relais)
}

/// Prend le port avant d'ouvrir la moindre fenêtre : s'il est occupé, il faut
/// le dire, pas montrer une régie qui parle au serveur d'un autre.
///
/// « localhost » désigne deux adresses, et chaque navigateur choisit la sienne.
/// Une machine sans IPv6 se contente de l'autre.
pub fn reserver(reseau: bool) -> std::io::Result<Vec<TcpListener>> {
    let adresses: [IpAddr; 2] = if reseau {
        [Ipv4Addr::UNSPECIFIED.into(), Ipv6Addr::LOCALHOST.into()]
    } else {
        [Ipv4Addr::LOCALHOST.into(), Ipv6Addr::LOCALHOST.into()]
    };
    let mut prises = Vec::new();
    let mut echec = None;
    for adresse in adresses {
        match TcpListener::bind((adresse, PORT)) {
            Ok(prise) => prises.push(prise),
            Err(erreur) if erreur.kind() == ErrorKind::AddrInUse => return Err(erreur),
            Err(erreur) => echec = Some(erreur),
        }
    }
    match echec {
        Some(erreur) if prises.is_empty() => Err(erreur),
        _ => Ok(prises),
    }
}

/// Sert dans un fil à part, avec son propre moteur : la boucle de Tauri ne
/// porte que les fenêtres, et rien ici ne peut la bloquer (§8).
pub fn lancer(prises: Vec<TcpListener>, fichiers: Fichiers, ajouts: Option<PathBuf>) {
    let routes = routes(fichiers, ajouts);
    std::thread::spawn(move || {
        let moteur = tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .expect("moteur du serveur");
        moteur.block_on(async {
            let mut taches = Vec::new();
            for prise in prises {
                prise.set_nonblocking(true).expect("prise du serveur");
                let prise = tokio::net::TcpListener::from_std(prise).expect("prise du serveur");
                let service = routes
                    .clone()
                    .into_make_service_with_connect_info::<SocketAddr>();
                taches.push(tokio::spawn(async move { axum::serve(prise, service).await }));
            }
            for tache in taches {
                let _ = tache.await;
            }
        });
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use futures_util::{SinkExt, StreamExt};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio_tungstenite::connect_async;
    use tokio_tungstenite::tungstenite::client::IntoClientRequest;
    use tokio_tungstenite::tungstenite::Message as Trame;

    async fn demarrer(ajouts: Option<PathBuf>) -> u16 {
        demarrer_sur("127.0.0.1", ajouts).await
    }

    async fn demarrer_sur(ip: &str, ajouts: Option<PathBuf>) -> u16 {
        let fichiers: Fichiers = Arc::new(|chemin| match chemin {
            "index.html" => Some(b"regie".to_vec()),
            "data/bible-lsg.json" => Some(b"livree".to_vec()),
            _ => None,
        });
        let prise = tokio::net::TcpListener::bind((ip, 0)).await.unwrap();
        let port = prise.local_addr().unwrap().port();
        let service = routes(fichiers, ajouts).into_make_service_with_connect_info::<SocketAddr>();
        tokio::spawn(async move { axum::serve(prise, service).await });
        port
    }

    async fn lire(port: u16, methode: &str, chemin: &str, hote: &str) -> String {
        let mut prise = tokio::net::TcpStream::connect(("127.0.0.1", port)).await.unwrap();
        let requete =
            format!("{methode} {chemin} HTTP/1.1\r\nhost: {hote}\r\nconnection: close\r\n\r\n");
        prise.write_all(requete.as_bytes()).await.unwrap();
        let mut reponse = String::new();
        prise.read_to_string(&mut reponse).await.unwrap();
        reponse
    }

    #[tokio::test]
    async fn sert_les_pages_et_avoue_les_absences() {
        let port = demarrer(None).await;
        assert!(lire(port, "GET", "/console", "localhost").await.ends_with("regie"));
        assert!(lire(port, "HEAD", "/data/bible-nbs.json", "localhost").await.contains(" 404 "));
        assert!(lire(port, "GET", "/console", "piege.example").await.contains(" 403 "));
        assert!(lire(port, "GET", "/obs/jeton", "[::1]:5173").await.contains("jeton"));
    }

    #[tokio::test]
    async fn un_fichier_depose_l_emporte_sans_ouvrir_le_disque() {
        let dossier = std::env::temp_dir().join(format!("projecteur-{}", std::process::id()));
        std::fs::create_dir_all(dossier.join("data")).unwrap();
        std::fs::write(dossier.join("data/bible-lsg.json"), "deposee").unwrap();
        std::fs::write(dossier.join("secret.json"), "secret").unwrap();
        let port = demarrer(Some(dossier.join("data"))).await;
        assert!(lire(port, "GET", "/data/bible-lsg.json", "localhost").await.ends_with("deposee"));
        for chemin in ["/data/../secret.json", "/data/..%5csecret.json", "/data/%2e%2e/secret.json"] {
            assert!(!lire(port, "GET", chemin, "localhost").await.contains("\r\n\r\nsecret"));
        }
        std::fs::remove_dir_all(dossier).unwrap();
    }

    #[tokio::test]
    async fn une_source_tardive_recoit_l_etat_et_un_autre_site_est_refuse() {
        let port = demarrer(None).await;
        let adresse = format!("ws://127.0.0.1:{port}/obs");
        let (mut regie, _) = connect_async(&adresse).await.unwrap();
        let (mut salle, _) = connect_async(&adresse).await.unwrap();
        for texte in ["{\"slide\":1}", "{\"__projecteur\":\"overlay-alive\"}"] {
            regie.send(Trame::text(texte)).await.unwrap();
            // Reçu en salle : le relais l'a donc aussi retenu.
            assert_eq!(salle.next().await.unwrap().unwrap(), Trame::text(texte));
        }
        let (mut obs, _) = connect_async(&adresse).await.unwrap();
        assert_eq!(obs.next().await.unwrap().unwrap(), Trame::text("{\"slide\":1}"));

        let mut intrus = adresse.into_client_request().unwrap();
        intrus.headers_mut().insert("origin", "https://piege.example".parse().unwrap());
        assert!(connect_async(intrus).await.is_err());
    }

    #[tokio::test]
    async fn un_autre_poste_n_entre_qu_avec_le_jeton() {
        // Une machine sans réseau n'a pas d'autre adresse que la sienne.
        let Some(ip) = adresses_locales().into_iter().next() else { return };
        let port = demarrer_sur("0.0.0.0", None).await;
        let page = lire(port, "GET", "/obs/jeton", "localhost").await;
        let corps: serde_json::Value =
            serde_json::from_str(page.split("\r\n\r\n").nth(1).unwrap()).unwrap();
        let adresse = format!("ws://{ip}:{port}/obs");
        assert!(connect_async(&adresse).await.is_err());
        assert!(connect_async(format!("{adresse}?jeton=faux")).await.is_err());
        let bon = corps["jeton"].as_str().unwrap();
        assert!(connect_async(format!("{adresse}?jeton={bon}")).await.is_ok());
    }
}
