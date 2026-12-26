import { join, resolve } from "node:path";
import { creerServeur, trouver } from "./serveur.ts";

/**
 * Le même port que le développement, et pas seulement pour l'adresse saisie
 * dans OBS : cantiques et images sont rangés par le navigateur sous
 * « localhost:5173 ». Sous un autre port, la régie s'ouvrirait vide.
 */
const PORT = 5173;

const projet = resolve(import.meta.dirname, "..");
const dist = join(projet, "dist");
if (!(await trouver([dist], "index.html"))) {
  console.error("\n  L'application n'est pas construite. Lancez : npm run build\n");
  process.exit(1);
}

// public/ d'abord : une version biblique qu'on vient d'y déposer s'offre
// aussitôt, sans reconstruire.
const serveur = creerServeur([join(projet, "public"), dist]);
serveur.on("error", (erreur: NodeJS.ErrnoException) => {
  console.error(
    erreur.code === "EADDRINUSE"
      ? `\n  Le port ${PORT} est déjà pris : Projecteur tourne sans doute dans une autre fenêtre.\n`
      : `\n  Le serveur n'a pas pu démarrer : ${erreur.message}\n`,
  );
  process.exit(1);
});

const reseau = process.argv.includes("--reseau");
serveur.listen(PORT, reseau ? undefined : "localhost", () => {
  console.log(`\n  Projecteur est prêt : http://localhost:${PORT}/console`);
  if (reseau) {
    console.log("  Ouvert au réseau local. L'adresse de la salle est dans Paramètres.");
  }
  console.log("");
});
