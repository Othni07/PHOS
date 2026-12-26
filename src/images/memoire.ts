import { decoderImage, LARGEUR_MAX, reencoder } from "../shared/decodage.ts";
import { platform } from "../platform/index.ts";
import { diapositive, identifiant, perimees } from "./lot.ts";
import type { Slide } from "../types.ts";

/**
 * Les images importées, doublées sur le disque. La copie en mémoire n'est pas
 * qu'un cache : elle sert les vignettes sans attendre, et porte seule le culte
 * si le disque a refusé l'image.
 */
const images = new Map<string, string>();

/** Date du dernier usage de chaque image, tenue à part pour ne pas les relire. */
const CLE_DATES = "images.dates";

/** Au-delà, une salle distante attendrait l'image sur le Wi-Fi. */
const POIDS_MAX = 1_500_000;
/** Plus haut que pour un fond : ici l'image porte du texte, que le JPEG salit. */
const QUALITE = 0.92;

export function imageEnMemoire(id: string): string | null {
  return images.get(id) ?? null;
}

/** L'image, y compris importée par un autre onglet ou avant un rechargement. */
export async function imageGardee(id: string): Promise<string | null> {
  return images.get(id) ?? (await platform.store.get<string>(id));
}

async function dater(ids: Iterable<string>): Promise<Record<string, number>> {
  const dates = (await platform.store.get<Record<string, number>>(CLE_DATES)) ?? {};
  const maintenant = Date.now();
  for (const id of ids) dates[id] = maintenant;
  await platform.store.set(CLE_DATES, dates);
  return dates;
}

/**
 * À l'ouverture de la régie : rend ses images au déroulé retrouvé, puis efface
 * celles qui ne servent plus.
 */
export async function reprendreImages(ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    const url = await imageGardee(id);
    if (url) images.set(id, url);
  }
  const utiles = new Set(ids.filter((id) => images.has(id)));
  const dates = await dater(utiles);
  const vieilles = perimees(dates, utiles, Date.now());
  if (vieilles.length === 0) return;
  await platform.store.remove(vieilles);
  for (const id of vieilles) delete dates[id];
  await platform.store.set(CLE_DATES, dates);
}

function lireTelQuel(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(lecteur.result as string);
    lecteur.onerror = () => reject(new Error("Fichier illisible."));
    lecteur.readAsDataURL(file);
  });
}

/**
 * Le fichier d'origine est gardé intact tant qu'il est raisonnable : c'est le
 * rendu de PowerPoint lui-même, et la fidélité est la raison d'être de cette
 * voie. On ne recompresse que ce qui dépasse l'écran ou pèse trop lourd.
 */
export async function importer(file: File): Promise<{ slide: Slide; gardee: boolean }> {
  const img = await decoderImage(file);
  const intact = img.naturalWidth <= LARGEUR_MAX && file.size <= POIDS_MAX;
  const id = identifiant(file);
  const url = intact ? await lireTelQuel(file) : reencoder(img, QUALITE);
  images.set(id, url);
  // Un disque plein ne doit pas empêcher de projeter : l'image tient en
  // mémoire, et l'opérateur est prévenu qu'elle ne survivra pas.
  let gardee = true;
  try {
    // La date d'abord : une image sans date ne serait jamais effacée.
    await dater([id]);
    await platform.store.set(id, url);
  } catch {
    gardee = false;
  }
  return { slide: diapositive(id, file.name), gardee };
}
