import { invoke } from "@tauri-apps/api/core";
import type { Platform, ScreenInfo } from "./types.ts";
import { webPlatform } from "./web.ts";

/**
 * L'application installée. Seules les fenêtres diffèrent du navigateur : les
 * pages sont servies par le serveur embarqué à la même adresse, si bien que
 * données, relais et stockage se lisent de la même façon. Le stockage vit alors
 * dans le dossier de l'application, à l'abri d'un nettoyage de Chrome.
 */
export const tauriPlatform: Platform = {
  ...webPlatform,
  commandeReseau: "Projecteur.exe --reseau",
  listScreens: () => invoke<ScreenInfo[]>("lister_ecrans"),
  openProjection: (screenId) =>
    invoke("ouvrir_projection", {
      ecran: screenId === undefined ? null : Number(screenId),
    }),
  closeProjection: () => invoke("fermer_projection"),
};
