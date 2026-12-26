// Fabrique public/data/lexique-strong.json depuis le lexique d'Open Scriptures.
//
//   node scripts/lexique.mjs <strongs-greek-dictionary.js> <strongs-hebrew-dictionary.js>
//
// Provenance et licence : public/data/SOURCES.md.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { traduireNom } from "./lexique-noms.mjs";

// Traductions françaises, une par ligne : « G25 aimer… ». Rangées par lots, du
// mot le plus fréquent au plus rare.
const DOSSIER = "scripts/lexique-fr";
const francais = new Map();
for (const lot of readdirSync(DOSSIER).sort()) {
  for (const ligne of readFileSync(`${DOSSIER}/${lot}`, "utf8").split("\n")) {
    const [, numero, texte] = /^([GH]\d+) (.+)$/.exec(ligne.trim()) ?? [];
    if (numero) francais.set(numero, texte);
  }
}

// Sans les deux sources, on remplacerait le lexique par un fichier vide.
if (process.argv.length !== 4) {
  console.error("Usage : node scripts/lexique.mjs <grec.js> <hébreu.js>");
  process.exit(1);
}

const mots = {};
let restants = 0;
for (const fichier of process.argv.slice(2)) {
  const source = readFileSync(fichier, "utf8");
  // Un script qui affecte un objet JSON : on ne lit que l'objet, sans exécuter.
  const entrees = JSON.parse(
    source.slice(source.indexOf("= {") + 2, source.lastIndexOf("}") + 1),
  );
  for (const [numero, e] of Object.entries(entrees)) {
    const definition = (e.strongs_def ?? e.kjv_def ?? "").replace(/[{}]/g, "").trim();
    const traduit = francais.get(numero) ?? traduireNom(definition);
    mots[numero] = [e.lemma, e.translit ?? e.xlit ?? "", traduit ?? definition];
    if (!traduit) {
      mots[numero].push("en");
      restants += 1;
    }
  }
}

const credit =
  "Lexique : James Strong (1890), numérisé par Open Scriptures, licence CC BY-SA. Traduction automatique, à relire avant de citer.";
writeFileSync(
  "public/data/lexique-strong.json",
  JSON.stringify({ credit, mots }),
);
console.log(`${Object.keys(mots).length} mots, dont ${restants} encore en anglais.`);
