// Fabrique public/data/lexique-strong.json depuis le lexique d'Open Scriptures.
//
//   node scripts/lexique.mjs <strongs-greek-dictionary.js> <strongs-hebrew-dictionary.js>
//
// Provenance et licence : public/data/SOURCES.md.

import { readFileSync, writeFileSync } from "node:fs";

const mots = {};
for (const fichier of process.argv.slice(2)) {
  const source = readFileSync(fichier, "utf8");
  // Un script qui affecte un objet JSON : on ne lit que l'objet, sans exécuter.
  const entrees = JSON.parse(
    source.slice(source.indexOf("= {") + 2, source.lastIndexOf("}") + 1),
  );
  for (const [numero, e] of Object.entries(entrees)) {
    const definition = (e.strongs_def ?? e.kjv_def ?? "").replace(/[{}]/g, "").trim();
    mots[numero] = [e.lemma, e.translit ?? e.xlit ?? "", definition];
  }
}

const credit =
  "Lexique : James Strong (1890), numérisé par Open Scriptures, licence CC BY-SA.";
writeFileSync(
  "public/data/lexique-strong.json",
  JSON.stringify({ langue: "en", credit, mots }),
);
console.log(`${Object.keys(mots).length} mots.`);
