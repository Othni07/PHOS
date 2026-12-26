import { tauriPlatform } from "./tauri.ts";
import type { Platform } from "./types.ts";
import { webPlatform } from "./web.ts";

// Sélection à la construction, jamais à l'exécution — voir §5 du document de
// contexte. VITE_PLATFORM est posée par vite.config.ts.
export const platform: Platform =
  import.meta.env.VITE_PLATFORM === "tauri" ? tauriPlatform : webPlatform;

export type { Platform, ScreenInfo } from "./types.ts";
