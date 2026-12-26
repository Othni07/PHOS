// Numéros Strong : pour l'opérateur seul. Le texte d'une version numérotée
// reste celui des autres versions, sans rien d'intercalé, si bien que ni la
// salle ni l'incrustation n'ont à savoir qu'ils existent.

/** Début dans le verset, longueur, numéros séparés d'une espace. */
export type MotStrong = [debut: number, longueur: number, numeros: string];

export interface Morceau {
  texte: string;
  numeros: string[];
}

/** Le verset découpé, numéros en regard. Remis bout à bout, il est inchangé. */
export function morceler(verset: string, mots: readonly MotStrong[]): Morceau[] {
  const morceaux: Morceau[] = [];
  let ici = 0;
  for (const [debut, longueur, numeros] of mots) {
    if (debut > ici) morceaux.push({ texte: verset.slice(ici, debut), numeros: [] });
    // Longueur nulle : un mot de l'original que la traduction ne rend pas.
    morceaux.push({
      texte: verset.slice(debut, debut + longueur),
      numeros: numeros.split(" "),
    });
    ici = debut + longueur;
  }
  if (ici < verset.length) morceaux.push({ texte: verset.slice(ici), numeros: [] });
  return morceaux;
}
