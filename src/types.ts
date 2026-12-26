import type { OverlayAppearance } from "./shared/appearance.ts";
import type { ProjectionBackground, Ticker } from "./shared/settings.ts";

export type SlideKind = "verset" | "cantique" | "image";

/**
 * Position d'un verset dans le texte, conservée sur la diapositive pour que la
 * lecture puisse se poursuivre au-delà du passage choisi : projeter Jean 1.1
 * puis continuer à la flèche suppose de savoir où l'on se trouve.
 */
export interface VerseSource {
  versionId: string;
  bookId: string;
  chapter: number;
  verse: number;
}

export interface Slide {
  kind: SlideKind;
  reference: string; // « Jean 3.16 · LSG » ou « Strophe 2 »
  body: string; // texte projeté, \n conservés
  /** Même texte dans l'autre langue. En salle seulement, si le réglage le veut. */
  traduction?: string;
  source?: VerseSource; // versets seulement
  image?: string; // identifiant d'une image importée, jamais ses octets
}

export interface Item {
  id: string;
  kind: SlideKind;
  label: string; // titre dans le déroulé, JAMAIS projeté
  slides: Slide[];
}

export interface ShowState {
  slide: Slide | null;
  /**
   * Écran noir de la salle. Le contenu reste chargé : couper n'est pas
   * désélectionner.
   */
  salleVisible: boolean;
  /**
   * Écran noir de l'incrustation OBS, indépendant de celui de la salle. Les
   * deux sorties ne servent pas le même public : on coupe le bandeau pendant
   * que le prédicateur est à l'image sans pour autant éteindre l'écran de la
   * salle, et inversement.
   */
  incrustationVisible: boolean;
  /**
   * Image importée à montrer en salle, à la place d'un texte. Remplie par
   * `pourDiffusion` au moment d'envoyer, jamais par la régie dans son propre
   * état : à part de `slide`, que lit l'incrustation OBS.
   */
  imageSalle: string | null;
  itemIndex: number;
  slideIndex: number;
  /**
   * Apparence de l'overlay OBS. Portée par l'état plutôt que par un message
   * séparé : elle emprunte ainsi les mêmes canaux, la même persistance et le
   * même rejeu à la connexion, sans quoi une source OBS recréée en plein
   * culte reviendrait aux réglages d'usine.
   */
  appearance: OverlayAppearance;
  /** Fond de la projection en salle. L'overlay OBS n'en tient jamais compte. */
  background: ProjectionBackground;
  /** Bandeau défilant en bas de la projection. */
  ticker: Ticker;
  /** Taille du texte en salle, distincte de celle de l'incrustation. */
  tailleSalle: number;
  /** Montrer texte et traduction côte à côte en salle. */
  visAVis: boolean;
}
