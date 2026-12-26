// Tri des cantiques venus d'un fichier : un export abîmé ou retouché à la main
// ferait échouer la liste au rendu, et comme il est enregistré, la régie
// resterait vide à chaque ouverture suivante.
//
// Aucune dépendance à la plateforme : testable seul, comme listing.ts.

import type { Song, SongPart, SongPartKind } from "./types.ts";

const NATURES: readonly SongPartKind[] = ["strophe", "refrain", "pont", "final"];

const estObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const estTexte = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Un champ facultatif mal formé se retire ; il ne condamne pas les paroles. */
function sansMalFormes(
  objet: Record<string, unknown>,
  formes: Record<string, (v: unknown) => boolean>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(objet).filter(([cle, v]) => !(cle in formes) || formes[cle](v)),
  );
}

const estChaine = (v: unknown) => typeof v === "string";
const estNombre = (v: unknown) => typeof v === "number" && Number.isFinite(v);

function partieValide(valeur: unknown): SongPart[] {
  if (!estObjet(valeur) || !estTexte(valeur.body)) return [];
  if (!NATURES.includes(valeur.kind as SongPartKind)) return [];
  return [
    sansMalFormes(valeur, {
      number: estNombre,
      traduction: estChaine,
    }) as unknown as SongPart,
  ];
}

function chantValide(valeur: unknown): Song | null {
  if (!estObjet(valeur) || !estTexte(valeur.id) || !estTexte(valeur.title)) return null;
  if (!Array.isArray(valeur.parts)) return null;
  const parts = valeur.parts.flatMap(partieValide);
  // Une strophe perdue en silence se découvrirait devant l'assemblée : mieux
  // vaut refuser le chant entier et le dire.
  if (parts.length === 0 || parts.length < valeur.parts.length) return null;
  const champs = sansMalFormes(valeur, {
    number: estNombre,
    author: estChaine,
    key: estChaine,
    ccli: estChaine,
    order: (v) => Array.isArray(v) && v.every(estChaine),
  });
  return { ...champs, parts } as unknown as Song;
}

/** Les chants utilisables d'une liste, et les entrées écartées, intactes. */
export function trierChants(valeurs: readonly unknown[]): {
  chants: Song[];
  ecartes: unknown[];
} {
  const parId = new Map<string, Song>();
  const ecartes: unknown[] = [];
  for (const valeur of valeurs) {
    const chant = chantValide(valeur);
    if (chant) parId.set(chant.id, chant);
    else ecartes.push(valeur);
  }
  return { chants: [...parId.values()], ecartes };
}
