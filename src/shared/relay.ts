import { encoderService, lireService, type Service, type Sortie } from "./service.ts";
import type { ShowState } from "../types.ts";

/**
 * Pont vers la source Navigateur d'OBS, qui tourne dans un Chromium séparé et
 * ne voit donc pas le BroadcastChannel du navigateur de la régie.
 *
 * La reconnexion est automatique et permanente : OBS peut être lancé avant le
 * serveur, le serveur peut redémarrer en pleine préparation, et l'incrustation
 * doit revenir seule. Un abandon silencieux se paierait en direct.
 */
const PATH = "/obs";
const RETRY_MS = 1000;

export interface Relay {
  /** Publie l'état. Conservé si la liaison est coupée, envoyé au retour. */
  send(state: ShowState): void;
  /** Signale que cette page est une sortie vivante. */
  sendAlive(sortie: Sortie): void;
  /** Envoie un message de service. Perdu si la liaison est coupée — une
   *  demande d'image se repose d'elle-même au retour. */
  sendService(service: Service): void;
  close(): void;
}

/**
 * Jeton d'accès, repris de l'adresse de la page. Une sortie ouverte sur un
 * autre poste est lancée avec « ?jeton=… » ; depuis cette machine, le relais
 * n'en demande pas et le paramètre est absent.
 */
function jetonDeLaPage(): string | null {
  return new URLSearchParams(window.location.search).get("jeton");
}

export function connectRelay(
  onState: ((state: ShowState) => void) | null,
  onService?: (service: Service) => void,
): Relay {
  let socket: WebSocket | null = null;
  let retry: number | undefined;
  let closed = false;
  let pending: ShowState | null = null;

  function open() {
    if (closed) return;
    const scheme = window.location.protocol === "https:" ? "wss:" : "ws:";
    const jeton = jetonDeLaPage();
    const query = jeton === null ? "" : `?jeton=${encodeURIComponent(jeton)}`;
    const next = new WebSocket(`${scheme}//${window.location.host}${PATH}${query}`);
    socket = next;

    next.addEventListener("open", () => {
      if (pending !== null) {
        next.send(JSON.stringify(pending));
        pending = null;
      }
    });

    next.addEventListener("message", (event: MessageEvent<string>) => {
      try {
        const recu: unknown = JSON.parse(event.data);
        // Un message de service n'est jamais un état : le confondre avec un
        // ShowState viderait l'écran de la salle.
        const service = lireService(recu);
        if (service !== null) {
          onService?.(service);
          return;
        }
        onState?.(recu as ShowState);
      } catch {
        // Message illisible : on ignore plutôt que de casser l'affichage.
      }
    });

    next.addEventListener("close", () => {
      if (socket === next) socket = null;
      if (!closed) retry = window.setTimeout(open, RETRY_MS);
    });

    next.addEventListener("error", () => next.close());
  }

  open();

  return {
    sendAlive(sortie) {
      this.sendService({ quoi: "battement", sortie });
    },
    sendService(service) {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(encoderService(service)));
      }
    },
    send(state) {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(state));
      } else {
        // Seul le dernier état compte : rejouer une file entière à la
        // reconnexion ferait défiler l'écran pour rien.
        pending = state;
      }
    },
    close() {
      closed = true;
      window.clearTimeout(retry);
      const open = socket;
      if (!open) return;
      // Fermer une liaison encore en cours d'établissement fait avertir le
      // navigateur. On attend l'ouverture pour refermer proprement : le cas se
      // produit à chaque montage double de StrictMode en développement.
      if (open.readyState === WebSocket.CONNECTING) {
        open.addEventListener("open", () => open.close(), { once: true });
      } else {
        open.close();
      }
    },
  };
}
