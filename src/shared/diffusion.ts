import type { ShowState } from "../types.ts";

/**
 * L'état tel qu'il part vers les sorties.
 *
 * Une image importée est réservée à la salle : pleine, elle masquerait la
 * caméra dans OBS (§7). Elle quitte donc `slide` — le seul champ que lit
 * l'incrustation — pour `imageSalle`, qu'elle ignore. Le bandeau s'efface
 * alors de lui-même, y compris sur une source OBS restée ouverte depuis une
 * version antérieure, et sans rien toucher à son code.
 */
export function pourDiffusion(state: ShowState): ShowState {
  if (state.slide?.kind !== "image") return { ...state, imageSalle: null };
  return { ...state, slide: null, imageSalle: state.slide.image ?? null };
}

/** Ce qui sort vraiment, sortie par sortie : la condition du rouge tally. */
export function salleDiffuse(diffuse: ShowState): boolean {
  return diffuse.salleVisible && (diffuse.slide !== null || diffuse.imageSalle !== null);
}

export function incrustationDiffuse(diffuse: ShowState): boolean {
  return diffuse.incrustationVisible && diffuse.slide !== null;
}
