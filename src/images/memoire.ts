import { decoderImage, LARGEUR_MAX, reencoder } from "../shared/decodage.ts";
import { diapositive, identifiant } from "./lot.ts";
import type { Slide } from "../types.ts";

/**
 * Les images importées, en mémoire le temps d'un culte. Vingt diapositives
 * pèsent de 5 à 20 Mo, et le stockage du navigateur plafonne vers 5, dont 3,5
 * déjà promis aux fonds de salle.
 */
const images = new Map<string, string>();

/** Au-delà, une salle distante attendrait l'image sur le Wi-Fi. */
const POIDS_MAX = 1_500_000;
/** Plus haut que pour un fond : ici l'image porte du texte, que le JPEG salit. */
const QUALITE = 0.92;

export function imageEnMemoire(id: string): string | null {
  return images.get(id) ?? null;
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
export async function importer(file: File): Promise<Slide> {
  const img = await decoderImage(file);
  const intact = img.naturalWidth <= LARGEUR_MAX && file.size <= POIDS_MAX;
  const id = identifiant(file);
  images.set(id, intact ? await lireTelQuel(file) : reencoder(img, QUALITE));
  return diapositive(id, file.name);
}
