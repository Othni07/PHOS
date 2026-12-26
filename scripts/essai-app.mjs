// Épreuve de l'application installée, sous Windows : ouvre la vraie fenêtre,
// projette, et vérifie que rien ne se fige. Lancée par .github/workflows/app.yml.
//
//   node scripts/essai-app.mjs <chemin de Projecteur.exe> <dossier des captures>

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

process.on("uncaughtException", (erreur) => {
  console.error(erreur);
  try {
    photographier("echec.png");
  } finally {
    process.exit(1);
  }
});

const [exe, captures] = process.argv.slice(2).map((c) => resolve(c));
mkdirSync(captures, { recursive: true });
const ADRESSE = "http://localhost:5173";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const powershell = (commande) =>
  execFileSync("powershell", ["-NoProfile", "-Command", commande], { encoding: "utf8" }).trim();

function photographier(nom) {
  powershell(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing
    $e = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $i = New-Object System.Drawing.Bitmap $e.Width, $e.Height
    [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($e.Location, [System.Drawing.Point]::Empty, $e.Size)
    $i.Save('${join(captures, nom)}')
    $p = New-Object System.Drawing.Bitmap $i, 800, ([int](800 * $e.Height / $e.Width))
    $p.Save('${join(captures, nom)}.jpg', [System.Drawing.Imaging.ImageFormat]::Jpeg)`);
  // Dans le journal aussi, pour qui n'a que lui.
  console.log(`IMAGE ${nom} ${readFileSync(join(captures, `${nom}.jpg`)).toString("base64")}`);
}

/** Windows lui-même dit si la boucle des fenêtres répond : le test du §8. */
function repond() {
  return powershell(`(Get-Process Projecteur | Select-Object -First 1).Responding`) === "True";
}

async function lancer() {
  // Le port 9222 est ouvert par une règle de la machine d'essai, voir app.yml :
  // l'application livrée n'a aucune porte dérobée pour cette épreuve.
  const processus = spawn(exe, [], { stdio: "inherit" });
  for (let i = 0; i < 60; i += 1) {
    await pause(500);
    try {
      const navigateur = await chromium.connectOverCDP("http://127.0.0.1:9222");
      return { processus, navigateur, contexte: navigateur.contexts()[0] };
    } catch {
      // Pas encore prête.
    }
  }
  photographier("echec-lancement.png");
  const page = await fetch(`${ADRESSE}/console`).then((r) => r.status, (e) => String(e.cause ?? e));
  console.log("sortie :", processus.exitCode, "| serveur :", page);
  console.log(powershell(`Get-Process projecteur, msedgewebview2 -ErrorAction SilentlyContinue |
    Format-Table Id, ProcessName, MainWindowTitle, Responding | Out-String;
    Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" |
    Select-Object -First 1 -ExpandProperty CommandLine`));
  throw new Error("L'application ne s'est pas ouverte.");
}

async function trouverPage(contexte, chemin) {
  for (let i = 0; i < 40; i += 1) {
    const page = contexte.pages().find((p) => p.url().startsWith(ADRESSE + chemin));
    if (page) return page;
    await pause(250);
  }
  throw new Error(`Page ${chemin} introuvable.`);
}

async function projeter(regie, texte) {
  await regie.locator(".search__input").fill(texte);
  await pause(500);
  await regie.locator(".search__input").press("Enter");
}

const etape = (texte) => console.log(`ok  ${texte}`);

let app = await lancer();
let regie = await trouverPage(app.contexte, "/console");
await regie.locator(".search__input").waitFor();
etape("la régie s'ouvre");

await projeter(regie, "Jean 3.16");
await regie.getByRole("button", { name: "Projeter sur…" }).click();
let salle = await trouverPage(app.contexte, "/projection");
await salle.locator(".output__stage--on").waitFor({ timeout: 10_000 });
assert.match(await salle.locator(".output__body").innerText(), /Car Dieu/);
assert.ok(repond(), "la boucle des fenêtres est figée");
etape("la salle s'ouvre et affiche le verset, les fenêtres répondent");
photographier("1-fenetre.png");

const ecrans = await regie.evaluate(() => window.__TAURI_INTERNALS__.invoke("lister_ecrans"));
console.log("    écrans :", JSON.stringify(ecrans));
await regie.evaluate(() => window.__TAURI_INTERNALS__.invoke("ouvrir_projection", { ecran: 0 }));
await pause(1500);
const taille = await salle.evaluate(() => [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio]);
assert.deepEqual(taille.map(Math.round), [ecrans[0].width, ecrans[0].height]);
assert.ok(repond());
etape("plein écran exact, sans cadre");
photographier("2-plein-ecran.png");

await projeter(regie, "Jean 11.35");
await salle.getByText("Jean 11.35").waitFor();
etape("la régie pilote toujours la salle");

await assert.rejects(
  salle.evaluate(() => window.__TAURI_INTERNALS__.invoke("fermer_projection")),
);
etape("la salle n'a pas les commandes de la régie");

await regie.evaluate(() => window.__TAURI_INTERNALS__.invoke("fermer_projection"));
await pause(800);
assert.ok(!app.contexte.pages().some((p) => p.url().includes("/projection")));
await regie.evaluate(() => window.__TAURI_INTERNALS__.invoke("ouvrir_projection", { ecran: 0 }));
salle = await trouverPage(app.contexte, "/projection");
await salle.getByText("Jean 11.35").waitFor();
assert.ok(repond());
etape("fermée puis rouverte, elle retrouve le verset");

// OBS est un autre navigateur : seul le relais les relie.
const edge = await chromium.launch({ channel: "msedge" });
const obs = await edge.newPage();
await obs.goto(`${ADRESSE}/overlay`);
await obs.getByText("Jean 11.35").waitFor();
const fond = await obs.evaluate(() => getComputedStyle(document.body).backgroundColor);
assert.equal(fond, "rgba(0, 0, 0, 0)");
etape("un autre navigateur reçoit l'incrustation, transparente");
await edge.close();

await regie.getByRole("tab", { name: "Cantiques" }).click();
await regie.locator(".editor__input").first().fill("Chant d'essai");
await regie.locator(".editor__part textarea").first().fill("Une ligne");
await regie.getByRole("button", { name: "Enregistrer" }).click();
await regie.getByText("Chant d'essai").waitFor();
await pause(500);

// L'export est la seule sauvegarde : un clic qui n'écrit rien la ferait croire
// faite, puisque la régie l'annonce sans pouvoir le vérifier.
const exporte = join(process.env.USERPROFILE, "Downloads", "mes-cantiques.json");
assert.ok(!existsSync(exporte));
// Le pilote détourne les téléchargements vers son propre dossier : on rend à
// l'application le comportement qu'elle a chez l'opérateur.
const porte = await app.navigateur.newBrowserCDPSession();
await porte.send("Browser.setDownloadBehavior", { behavior: "default" });
await regie.getByRole("button", { name: "Exporter mes cantiques" }).click();
for (let i = 0; i < 40 && !existsSync(exporte); i += 1) await pause(250);
photographier("export.png");
console.log("    téléchargements :", readdirSync(dirname(exporte)));
assert.equal(JSON.parse(readFileSync(exporte, "utf8")).songs[0].title, "Chant d'essai");
etape("l'export écrit bien le fichier dans Téléchargements");

const second = spawn(exe, [], { stdio: "ignore" });
await new Promise((r) => second.on("exit", r));
etape("un second lancement s'efface devant le premier");

// Le vrai message de la croix, envoyé à la fenêtre : fermer la page par le
// port d'essai laisserait la fenêtre debout.
powershell(`Add-Type -Name F -Namespace E -MemberDefinition '
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowW(string c, string t);
    [DllImport("user32.dll")] public static extern bool PostMessageW(IntPtr f, uint m, IntPtr w, IntPtr l);'
  $f = [E.F]::FindWindowW([NullString]::Value, 'Projecteur')
  if (-not [E.F]::PostMessageW($f, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)) { exit 1 }`);
for (let i = 0; i < 40 && app.processus.exitCode === null; i += 1) await pause(250);
assert.equal(app.processus.exitCode, 0, "l'application ne s'est pas arrêtée");
etape("fermer la régie ferme l'application");

app = await lancer();
regie = await trouverPage(app.contexte, "/console");
await regie.getByRole("tab", { name: "Cantiques" }).click();
await regie.getByText("Chant d'essai").waitFor();
etape("le cantique saisi est retrouvé au lancement suivant");
photographier("3-regie.png");
app.processus.kill();
process.exit(0);
