import type { Item, Slide } from "../types.ts";

/**
 * Import d'un lot d'images — en pratique, une présentation exportée depuis
 * PowerPoint, une diapositive par fichier. Rien ici ne dépend du navigateur :
 * le tri et le raccord au déroulé se mettent donc sous test.
 */

const PREFIXE = "diapo-";

/**
 * L'identifiant se déduit du fichier au lieu d'être tiré au hasard : réimporter
 * une présentation ne double ni le déroulé ni la place prise sur le disque, et
 * rend ses images à un déroulé qui les aurait perdues.
 *
 * Le nom seul ne suffirait pas, PowerPoint appelant « Diapositive1 » la
 * première diapositive de toutes les présentations.
 */
export function identifiant(file: { name: string; size: number; lastModified: number }): string {
  return `${PREFIXE}${file.size}-${file.lastModified}-${file.name}`;
}

export function estDiapositive(id: string): boolean {
  return id.startsWith(PREFIXE);
}

const JOUR = 86_400_000;
/** Assez pour resservir au culte suivant, trop peu pour encombrer le disque. */
export const JOURS_GARDEES = 30;

/**
 * Les images à effacer. Celles du déroulé restent quel que soit leur âge. Pour
 * les autres on se fie à la date plutôt qu'à l'absence du déroulé : une seconde
 * régie ouverte, ou un retrait qu'on va annuler, peut encore s'en servir.
 */
export function perimees(
  dates: Readonly<Record<string, number>>,
  utiles: ReadonlySet<string>,
  maintenant: number,
): string[] {
  return Object.keys(dates).filter(
    (id) => !utiles.has(id) && maintenant - dates[id] > JOURS_GARDEES * JOUR,
  );
}

/**
 * « Diapositive10 » se range après « Diapositive2 ». Les fichiers arrivent
 * dans l'ordre du sélecteur, qui dépend du système et du geste de sélection.
 */
export function trierParNom<T extends { name: string }>(fichiers: readonly T[]): T[] {
  return [...fichiers].sort((a, b) =>
    a.name.localeCompare(b.name, "fr", { numeric: true, sensitivity: "base" }),
  );
}

export function diapositive(id: string, nomDeFichier: string): Slide {
  return {
    kind: "image",
    reference: nomDeFichier.replace(/\.[^.]+$/, "") || "Image",
    body: "",
    image: id,
  };
}

/** Vrai si le déroulé contient déjà toutes ces images : c'est un réimport. */
export function lotConnu(items: readonly Item[], slides: readonly Slide[]): boolean {
  const connues = new Set(items.flatMap((item) => item.slides.map((s) => s.image)));
  return slides.every((slide) => connues.has(slide.image));
}

/**
 * Range le lot en fin de déroulé. En fin, et jamais ailleurs : l'index de la
 * diapositive à l'antenne ne doit pas bouger sous l'opérateur.
 */
export function ajouterLot(items: Item[], slides: Slide[], id: string): Item[] {
  if (slides.length === 0 || lotConnu(items, slides)) return items;
  return [...items, { id, kind: "image", label: libelle(items, slides), slides }];
}

function libelle(items: readonly Item[], slides: readonly Slide[]): string {
  if (slides.length === 1) return slides[0].reference;
  const pris = new Set(items.map((item) => item.label));
  let nom = "Présentation";
  for (let n = 2; pris.has(nom); n += 1) nom = `Présentation ${n}`;
  return nom;
}
