export interface ScreenInfo {
  id: string;
  label: string;
  width: number;
  height: number;
  isPrimary: boolean;
}

export interface Platform {
  /** Liste les écrans. Peut renvoyer [] en web sans permission accordée. */
  listScreens(): Promise<ScreenInfo[]>;

  /** Ouvre ou déplace la sortie de projection sur l'écran donné. */
  openProjection(screenId?: string): Promise<void>;

  /** Ferme la sortie de projection. */
  closeProjection(): Promise<void>;

  /** Ce qu'il faut lancer pour ouvrir la salle à un autre poste. */
  commandeReseau: string;

  /** URL à donner à OBS pour l'overlay. */
  overlayUrl(): string;

  /**
   * Charge un fichier de données embarqué (Bible, recueil de cantiques).
   * En phase 2 ce sera une lecture disque ou SQLite : les appelants ne doivent
   * pas savoir lequel, d'où le passage par cette interface plutôt que fetch.
   */
  loadData<T>(name: string): Promise<T>;

  /**
   * Le fichier de données est-il présent ? Sert à n'offrir que les versions
   * bibliques réellement installées : certaines ne sont pas versionnées avec
   * le code, faute de pouvoir être rediffusées (§13).
   */
  hasData(name: string): Promise<boolean>;

  /**
   * Stockage persistant, clé/valeur. Un échec est rejeté, jamais avalé : à
   * l'appelant de dire à l'opérateur que son travail n'est pas gardé.
   */
  store: {
    get<T>(key: string): Promise<T | null>;
    set<T>(key: string, value: T): Promise<void>;
    remove(keys: string[]): Promise<void>;
  };
}
