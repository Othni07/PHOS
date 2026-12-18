import { randomBytes } from "node:crypto";
import { networkInterfaces } from "node:os";
import type { Plugin } from "vite";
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
 */
export const RELAY_PATH = "/obs";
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

export function obsRelay(): Plugin {
  const jeton = randomBytes(16).toString("hex");

  return {
    name: "obs-relay",
    configureServer(server) {
      const wss = new WebSocketServer({ noServer: true });
      let last: string | null = null;

      // Le jeton ne se donne qu'à cette machine. Le servir au réseau le
      // rendrait inutile : il suffirait de le demander pour l'obtenir.
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith(JETON_PATH)) return next();
        if (!estLocale(request.socket.remoteAddress)) {
          response.statusCode = 403;
          response.end();
          return;
        }
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify({ jeton, adresses: adressesLocales() }));
      });

      // Vite utilise déjà « upgrade » pour son HMR : on ne prend la main que
      // sur notre chemin et on laisse passer le reste.
      server.httpServer?.on("upgrade", (request, socket, head) => {
        if (!request.url?.startsWith(RELAY_PATH)) return;

        const presente = new URL(
          request.url,
          "http://local",
        ).searchParams.get("jeton");
        if (!estLocale(request.socket.remoteAddress) && presente !== jeton) {
          // Refus net plutôt que silence : une sortie mal configurée doit le
          // savoir tout de suite, pas découvrir un écran noir au culte.
          socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
          socket.destroy();
          return;
        }

        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit("connection", ws, request);
        });
      });

      wss.on("connection", (ws: WebSocket) => {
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

      server.httpServer?.on("close", () => wss.close());
    },
  };
}
