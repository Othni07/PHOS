// Sans quoi Windows ouvrirait une console noire à côté de la régie.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod serveur;

use std::collections::HashSet;
use std::sync::Arc;

use serde::Serialize;
use tauri::window::Color;
use tauri::{AppHandle, Manager, Monitor, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const NOIR: Color = Color(0, 0, 0, 255);

fn page(chemin: &str) -> WebviewUrl {
    let adresse = format!("http://localhost:{}/{chemin}", serveur::PORT);
    WebviewUrl::External(adresse.parse().expect("adresse de page"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Ecran {
    id: String,
    label: String,
    width: u32,
    height: u32,
    is_primary: bool,
}

// Toutes les commandes sont `async`, et doivent le rester. Une commande
// ordinaire s'exécute sur le fil des fenêtres ; or, sous Windows, créer une
// fenêtre a besoin que ce même fil tourne. Il s'attendrait lui-même : fenêtre
// blanche, « Ne répond pas ». C'est le bug du §8.

#[tauri::command]
async fn lister_ecrans(app: AppHandle) -> Result<Vec<Ecran>, String> {
    let principal = app.primary_monitor().map_err(|e| e.to_string())?;
    let ecrans = app.available_monitors().map_err(|e| e.to_string())?;
    Ok(ecrans
        .iter()
        .enumerate()
        .map(|(i, ecran)| Ecran {
            id: i.to_string(),
            label: format!("Écran {}", i + 1),
            width: ecran.size().width,
            height: ecran.size().height,
            is_primary: principal.as_ref().is_some_and(|p| p.position() == ecran.position()),
        })
        .collect())
}

fn placer(fenetre: &WebviewWindow, ecran: &Monitor) -> tauri::Result<()> {
    // Le plein écran prend l'écran où se trouve la fenêtre : on l'y porte
    // d'abord, et on le quitte avant, sans quoi elle ne bougerait pas.
    fenetre.set_fullscreen(false)?;
    fenetre.set_position(*ecran.position())?;
    fenetre.set_fullscreen(true)
}

#[tauri::command]
async fn ouvrir_projection(app: AppHandle, ecran: Option<usize>) -> Result<(), String> {
    let ouvrir = || -> tauri::Result<()> {
        let fenetre = match app.get_webview_window("projection") {
            Some(fenetre) => fenetre,
            None => WebviewWindowBuilder::new(&app, "projection", page("projection"))
                .title("Projection")
                .inner_size(1280.0, 720.0)
                // Invisible jusqu'à sa place, et noire avant la page : la
                // salle ne doit voir ni un éclair blanc ni un déplacement.
                .visible(false)
                .background_color(NOIR)
                .initialization_script(
                    "addEventListener('keydown', (e) => {
                       if (e.key !== 'F11') return;
                       e.preventDefault();
                       window.__TAURI_INTERNALS__.invoke('basculer_plein_ecran');
                     });",
                )
                .build()?,
        };
        if let Some(ecran) = ecran.and_then(|i| app.available_monitors().ok()?.into_iter().nth(i)) {
            placer(&fenetre, &ecran)?;
        }
        fenetre.show()?;
        // Les flèches doivent continuer de piloter la régie. Une fenêtre à
        // glisser, elle, attend la main de l'opérateur.
        match app.get_webview_window("regie") {
            Some(regie) if ecran.is_some() => regie.set_focus(),
            _ => fenetre.set_focus(),
        }
    };
    ouvrir().map_err(|e| e.to_string())
}

#[tauri::command]
async fn fermer_projection(app: AppHandle) -> Result<(), String> {
    match app.get_webview_window("projection") {
        Some(fenetre) => fenetre.close().map_err(|e| e.to_string()),
        None => Ok(()),
    }
}

#[tauri::command]
async fn basculer_plein_ecran(fenetre: WebviewWindow) -> Result<(), String> {
    fenetre
        .is_fullscreen()
        .and_then(|plein| fenetre.set_fullscreen(!plein))
        .map_err(|e| e.to_string())
}

fn renoncer(raison: &str) -> ! {
    rfd::MessageDialog::new()
        .set_level(rfd::MessageLevel::Error)
        .set_title("Projecteur")
        .set_description(raison)
        .show();
    std::process::exit(1);
}

fn main() {
    tauri::Builder::default()
        // Un second double-clic ramène la régie au lieu d'en ouvrir une autre.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(regie) = app.get_webview_window("regie") {
                let _ = regie.unminimize();
                let _ = regie.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            lister_ecrans,
            ouvrir_projection,
            fermer_projection,
            basculer_plein_ecran
        ])
        .setup(|app| {
            let reseau = std::env::args().any(|a| a == "--reseau");
            let prises = serveur::reserver(reseau).unwrap_or_else(|erreur| {
                renoncer(&format!(
                    "Le port {} est déjà pris. La version navigateur de Projecteur tourne \
                     sans doute : fermez sa fenêtre noire, puis relancez.\n\n({erreur})",
                    serveur::PORT
                ))
            });

            let ajouts = app.path().app_data_dir().ok().map(|d| d.join("data"));
            if let Some(dossier) = &ajouts {
                // Créé d'avance : l'opérateur n'a qu'à y déposer ses fichiers.
                let _ = std::fs::create_dir_all(dossier);
            }

            // `get` rend la page d'accueil pour un fichier absent ; une version
            // biblique manquante passerait alors pour installée.
            let ressources = app.asset_resolver();
            let connus: HashSet<String> = ressources
                .iter()
                .map(|(nom, _)| nom.trim_start_matches('/').to_string())
                .collect();
            let fichiers = move |chemin: &str| {
                if !connus.contains(chemin) {
                    return None;
                }
                ressources.get(chemin.to_string()).map(|r| r.bytes)
            };
            serveur::lancer(prises, Arc::new(fichiers), ajouts);

            WebviewWindowBuilder::new(app, "regie", page("console"))
                .title("Projecteur")
                .inner_size(1440.0, 900.0)
                .min_inner_size(960.0, 640.0)
                .maximized(true)
                .background_color(Color(20, 22, 28, 255))
                .build()?;
            Ok(())
        })
        .on_window_event(|fenetre, evenement| {
            // La salle sans régie resterait figée sur le dernier verset.
            if fenetre.label() == "regie" && matches!(evenement, tauri::WindowEvent::Destroyed) {
                fenetre.app_handle().exit(0);
            }
        })
        .run(tauri::generate_context!())
        .unwrap_or_else(|erreur| renoncer(&format!("Projecteur n'a pas pu démarrer : {erreur}")));
}
