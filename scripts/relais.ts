import { randomBytes } from "node:crypto";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { networkInterfaces } from "node:os";
import { WebSocketServer, type WebSocket } from "ws";

/**
 * Relais d'état pour les sorties — la source Navigateur d'OBS, et la salle
 * quand elle tourne ailleurs que dans le navigateur de la régie.
 *
 * La console diffuse par BroadcastChannel, qui ne relie que des onglets d'une
 * même instance de navigateur. Or OBS embarque son propre Chromium : son
 * canal est distinct de celui de Chrome et ne reçoit rien. Sans ce relais,
 * l'overlay OBS reste transparent et vide indéfiniment.
 *
 * Le serveur mémorise le dernier état et le rejoue à chaque nouveau client :
 * OBS qui se connecte en plein culte doit retrouver l'affichage sans qu'on
 * touche à la régie — même exigence que le rejeu « hello » du §4, et même
 * comportement que le serveur axum prévu au §9 pour la phase 2.
 *
 * Il se branche sur n'importe quel serveur HTTP de Node : celui de Vite
 * pendant le développement, `serveur.ts` pendant le culte. Un seul code pour
 * les deux, sans quoi l'on éprouverait l'un et diffuserait avec l'autre.
 */
const RELAY_PATH = "/obs";
const JETON_PATH = "/obs/jeton";

/**
 * Une connexion venue d'ailleurs que de cette machine doit présenter le
 * jeton. Sans ce garde-fou, ouvrir le serveur au réseau — ce qu'exige une
 * salle sur un second poste — laisserait n'importe qui sur le même Wi-Fi
 * envoyer ce qu'il veut sur l'écran de l'assemblée.
 *
 * Le jeton est tiré à chaque démarrage : il n'y a rien à retenir, rien à
 * mettre dans le dépôt, et une adresse notée la semaine dernière cesse de
 * fonctionner d'elle-même.
 */
function estLocale(adresse: string | undefined): boolean {
  if (!adresse) return false;
  const nue = adresse.replace(/^::ffff:/, "");
  return nue === "127.0.0.1" || nue === "::1" || nue === "localhost";
}

/**
 * Un site quelconque ouvert dans le navigateur de la régie se connecte lui
 * aussi depuis cette machine : l'adresse ne suffit donc pas à le distinguer.
 * Son origine, que le navigateur remplit et qu'il ne peut pas falsifier, si.
 */
function origineAdmise(request: IncomingMessage): boolean {
  const { origin, host } = request.headers;
  if (origin === undefined) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Adresses IPv4 de cette machine sur le réseau local, pour les afficher. */
function adressesLocales(): string[] {
  const trouvees: string[] = [];
  for (const cartes of Object.values(networkInterfaces())) {
    for (const carte of cartes ?? []) {
      if (carte.family === "IPv4" && !carte.internal) trouvees.push(carte.address);
    }
  }
  return trouvees;
}

const chemin = (request: IncomingMessage) => (request.url ?? "").split("?")[0];

export function estRelais(request: IncomingMessage): boolean {
  return chemin(request) === RELAY_PATH;
}

export function creerRelais() {
  const jeton = randomBytes(16).toString("hex");
  const wss = new WebSocketServer({ noServer: true });
  let last: string | null = null;

  wss.on("connection", (ws: WebSocket) => {
    // Sans auditeur, l'erreur d'un seul client arrêterait tout le serveur, et
    // la projection avec lui. La fermeture qui suit suffit : la page revient.
    ws.on("error", () => {});

    if (last !== null) ws.send(last);

    ws.on("message", (data) => {
      const texte = data.toString();
      // Deux natures de messages passent ici : l'état publié par la régie,
      // et les messages de service — le battement par lequel une sortie
      // signale sa présence, la demande d'une image de fond et sa réponse.
      // Un message de service est relayé tel quel et n'écrase jamais
      // l'état mémorisé, sans quoi une source OBS qui se reconnecte
      // recevrait un battement en guise de verset. Le relais ne lit pas
      // leur contenu : c'est l'affaire des pages.
      const estService = texte.includes('"__projecteur"');
      if (!estService) last = texte;

      for (const client of wss.clients) {
        // Ne pas renvoyer à l'émetteur : il est déjà au courant, et l'écho
        // le ferait boucler sur son propre message.
        if (client !== ws && client.readyState === client.OPEN) {
          client.send(texte);
        }
      }
    });
  });

  return {
    /** Rend vrai si la requête était pour lui. */
    repondre(request: IncomingMessage, response: ServerResponse): boolean {
      if (chemin(request) !== JETON_PATH) return false;
      // Le jeton ne se donne qu'à cette machine. Le servir au réseau le
      // rendrait inutile : il suffirait de le demander pour l'obtenir.
      if (!estLocale(request.socket.remoteAddress)) {
        response.statusCode = 403;
        response.end();
        return true;
      }
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify({ jeton, adresses: adressesLocales() }));
      return true;
    },

    brancher(serveur: Pick<Server, "on">): void {
      // Vite utilise déjà « upgrade » pour son HMR : on ne prend la main que
      // sur notre chemin et on laisse passer le reste.
      serveur.on("upgrade", (request, socket, head) => {
        if (!estRelais(request)) return;

        const presente = new URL(request.url ?? "", "http://local").searchParams.get(
          "jeton",
        );
        const connue = estLocale(request.socket.remoteAddress) || presente === jeton;
        if (!connue || !origineAdmise(request)) {
          // Refus net plutôt que silence : une sortie mal configurée doit le
          // savoir tout de suite, pas découvrir un écran noir au culte.
          socket.on("error", () => {});
          socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
          return;
        }

        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit("connection", ws, request);
        });
      });
    },

    fermer(): void {
      for (const client of wss.clients) client.terminate();
      wss.close();
    },
  };
}
