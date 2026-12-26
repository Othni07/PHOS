import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer, type Server, type ServerResponse } from "node:http";
import { isIP } from "node:net";
import { extname, join, resolve, sep } from "node:path";
import { creerRelais, estRelais } from "./relais.ts";

/**
 * Le serveur du culte : les pages construites et le relais, sans Vite.
 *
 * Le serveur de développement recharge les pages dès qu'un fichier bouge et
 * s'arrête quand son binaire natif manque : deux choses qu'on ne veut pas
 * derrière une diffusion en direct.
 */

const PAGES: Record<string, string> = {
  "/": "index.html",
  "/console": "index.html",
  "/projection": "projection.html",
  "/overlay": "overlay.html",
};

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

/**
 * Seuls « localhost » et une adresse chiffrée désignent cette machine. Un nom
 * de domaine qui y mène est un site qui se fait passer pour elle afin de lire
 * le jeton ; Vite s'en gardait de la même façon.
 */
function hoteAdmis(hote: string | undefined): boolean {
  try {
    const nom = new URL(`http://${hote}`).hostname.replace(/^\[|\]$/g, "");
    return nom === "localhost" || isIP(nom) !== 0;
  } catch {
    return false;
  }
}

export async function trouver(racines: readonly string[], chemin: string) {
  for (const racine of racines) {
    const base = resolve(racine);
    const fichier = join(base, chemin);
    if (!fichier.startsWith(base + sep)) continue;
    const infos = await stat(fichier).catch(() => null);
    if (infos?.isFile()) return { fichier, infos };
  }
  return null;
}

function refuser(response: ServerResponse, code: number): void {
  response.statusCode = code;
  response.end();
}

/** Cherche chaque fichier dans les racines, la première l'emportant. */
export function creerServeur(racines: readonly string[]): Server {
  const relais = creerRelais();

  const serveur = createServer((request, response) => {
    void (async () => {
      if (!hoteAdmis(request.headers.host)) return refuser(response, 403);
      if (relais.repondre(request, response)) return;
      if (request.method !== "GET" && request.method !== "HEAD") {
        return refuser(response, 405);
      }

      let chemin: string;
      try {
        chemin = decodeURIComponent((request.url ?? "/").split("?")[0]);
      } catch {
        return refuser(response, 400);
      }
      if (chemin.includes("\0")) return refuser(response, 400);

      const trouve = await trouver(racines, PAGES[chemin] ?? chemin);
      if (!trouve) return refuser(response, 404);
      const { fichier, infos } = trouve;

      response.setHeader(
        "content-type",
        TYPES[extname(fichier).toLowerCase()] ?? "application/octet-stream",
      );
      response.setHeader("last-modified", infos.mtime.toUTCString());
      // Vite met une empreinte dans le nom de ce qu'il range sous /assets/ :
      // ces fichiers-là ne changent jamais. Tout le reste se revérifie, sans
      // quoi OBS garderait l'ancienne incrustation après une mise à jour.
      response.setHeader(
        "cache-control",
        chemin.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      );

      const connue = Date.parse(request.headers["if-modified-since"] ?? "");
      if (Math.floor(infos.mtimeMs / 1000) * 1000 <= connue) {
        return refuser(response, 304);
      }

      response.setHeader("content-length", infos.size);
      if (request.method === "HEAD") return void response.end();
      const flux = createReadStream(fichier);
      flux.on("error", () => response.destroy());
      response.on("close", () => flux.destroy());
      flux.pipe(response);
    })().catch(() => response.destroy());
  });

  relais.brancher(serveur);
  serveur.on("upgrade", (request, socket) => {
    if (!estRelais(request)) socket.destroy();
  });
  serveur.on("close", () => relais.fermer());
  return serveur;
}
