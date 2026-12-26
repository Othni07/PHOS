import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { get, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { WebSocket } from "ws";
import { creerServeur } from "./serveur.ts";

const dossier = mkdtempSync(join(tmpdir(), "projecteur-"));
const dist = join(dossier, "dist");
const ajouts = join(dossier, "public");
mkdirSync(join(dist, "assets"), { recursive: true });
mkdirSync(join(ajouts, "data"), { recursive: true });
writeFileSync(join(dist, "index.html"), "régie");
writeFileSync(join(dist, "overlay.html"), "bandeau");
writeFileSync(join(dist, "assets", "a-1234.js"), "1");
writeFileSync(join(ajouts, "data", "bible.json"), "{}");
writeFileSync(join(dossier, "secret.txt"), "secret");

const serveur = creerServeur([ajouts, dist]);
let port = 0;

before(async () => {
  await new Promise<void>((pret) => serveur.listen(0, "127.0.0.1", pret));
  port = (serveur.address() as AddressInfo).port;
});
after(() => serveur.close());

/** `fetch` normalise les « .. » et l'en-tête Host : il masquerait les refus. */
function lire(path: string, headers: Record<string, string> = {}, method = "GET") {
  return new Promise<{ code?: number; corps: string; entetes: IncomingMessage["headers"] }>(
    (rendre, rejeter) => {
      get({ host: "127.0.0.1", port, path, headers, method, agent: false }, (r) => {
        let corps = "";
        r.on("data", (d) => (corps += d));
        r.on("end", () => rendre({ code: r.statusCode, corps, entetes: r.headers }));
      }).on("error", rejeter);
    },
  );
}

function ouvrir(origin?: string): Promise<{ ws: WebSocket; recus: string[] }> {
  return new Promise((rendre, rejeter) => {
    const recus: string[] = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}/obs`, { origin });
    ws.on("message", (d) => recus.push(d.toString()));
    ws.on("open", () => rendre({ ws, recus }));
    ws.on("error", rejeter);
  });
}

async function attendre(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !condition(); i += 1) {
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.ok(condition());
}

test("les adresses sans extension mènent aux pages", async () => {
  assert.equal((await lire("/console")).corps, "régie");
  assert.equal((await lire("/overlay?x=1")).corps, "bandeau");
});

test("une version biblique absente répond 404, une présente se confirme sans se lire", async () => {
  assert.equal((await lire("/data/absente.json", {}, "HEAD")).code, 404);
  const presente = await lire("/data/bible.json", {}, "HEAD");
  assert.equal(presente.code, 200);
  assert.equal(presente.corps, "");
});

test("aucun chemin ne sort des dossiers servis", async () => {
  for (const chemin of ["/../secret.txt", "/%2e%2e/secret.txt", "/..%5csecret.txt", "/%"]) {
    assert.notEqual((await lire(chemin)).code, 200, chemin);
  }
});

test("la page se revérifie, un fichier à empreinte se garde", async () => {
  const page = await lire("/overlay");
  assert.equal(page.entetes["cache-control"], "no-cache");
  const revue = await lire("/overlay", {
    "if-modified-since": page.entetes["last-modified"] ?? "",
  });
  assert.equal(revue.code, 304);
  assert.match((await lire("/assets/a-1234.js")).entetes["cache-control"] ?? "", /immutable/);
});

test("le jeton ne se donne pas à un site déguisé en cette machine", async () => {
  assert.equal((await lire("/obs/jeton")).code, 200);
  assert.equal((await lire("/obs/jeton", { host: "piege.example" })).code, 403);
});

test("une source qui arrive tard reçoit l'état, jamais un battement à sa place", async () => {
  const regie = await ouvrir();
  const temoin = await ouvrir();
  regie.ws.send('{"slide":1}');
  regie.ws.send('{"__projecteur":"overlay-alive"}');
  await attendre(() => temoin.recus.length === 2);
  const obs = await ouvrir();
  await attendre(() => obs.recus.length > 0);
  assert.deepEqual(obs.recus, ['{"slide":1}']);
  assert.deepEqual(regie.recus, []);
  for (const { ws } of [regie, temoin, obs]) ws.close();
});

test("un autre site ouvert sur la machine ne peut pas écrire à l'écran", async () => {
  await assert.rejects(ouvrir("https://piege.example"), /403/);
  (await ouvrir(`http://127.0.0.1:${port}`)).ws.close();
});

test("un client qui envoie n'importe quoi ne fait pas tomber le serveur", async () => {
  const { ws } = await ouvrir();
  const ferme = new Promise((r) => ws.on("close", r));
  // Une trame non masquée venue d'un client viole le protocole.
  (ws as unknown as { _socket: { write(b: Buffer): void } })._socket.write(
    Buffer.from([0x81, 0x01, 0x41]),
  );
  await ferme;
  assert.equal((await lire("/console")).code, 200);
});

const reseau = Object.values(networkInterfaces())
  .flat()
  .find((c) => c?.family === "IPv4" && !c.internal)?.address;

test("un autre poste n'entre qu'avec le jeton", { skip: !reseau }, async () => {
  const ouvert = creerServeur([ajouts, dist]);
  await new Promise<void>((pret) => ouvert.listen(0, "0.0.0.0", pret));
  const p = (ouvert.address() as AddressInfo).port;
  const { jeton } = (await (await fetch(`http://127.0.0.1:${p}/obs/jeton`)).json()) as {
    jeton: string;
  };
  const essayer = (suite: string) =>
    new Promise<void>((rendre, rejeter) => {
      const ws = new WebSocket(`ws://${reseau}:${p}/obs${suite}`);
      ws.on("open", () => {
        ws.on("close", () => rendre());
        ws.close();
      });
      ws.on("error", rejeter);
    });
  try {
    await assert.rejects(essayer(""), /403/);
    await assert.rejects(essayer("?jeton=faux"), /403/);
    await essayer(`?jeton=${jeton}`);
  } finally {
    ouvert.closeAllConnections();
    ouvert.close();
  }
});
