import type { Platform } from "./types.ts";

/**
 * Stockage clé/valeur sur IndexedDB. `localStorage` plafonnait vers 5 Mo, soit
 * moins qu'une seule présentation ; ici la limite est une part du disque.
 *
 * Cela reste le profil du navigateur : vider les données de navigation efface
 * tout, et l'export des cantiques demeure la seule vraie sauvegarde.
 */
const BASE = "projecteur";
const TABLE = "valeurs";

let base: Promise<IDBDatabase> | null = null;

function ouvrir(): Promise<IDBDatabase> {
  // Un échec d'ouverture est retenu comme une réussite : réessayer pourrait
  // réussir à écrire une liste vide là où la lecture venait d'échouer.
  base ??= new Promise((resolve, reject) => {
    const demande = window.indexedDB.open(BASE, 1);
    demande.onupgradeneeded = () => demande.result.createObjectStore(TABLE);
    demande.onerror = () => reject(demande.error);
    demande.onsuccess = () => {
      const db = demande.result;
      // Sans quoi un onglet resté ouvert bloquerait une future version.
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
  return base;
}

/**
 * Attend la fin de la transaction, pas celle de la requête : un dépassement de
 * quota ne se déclare qu'à la validation.
 */
async function transaction<T>(
  mode: IDBTransactionMode,
  agir: (table: IDBObjectStore, rendre: (valeur: T) => void) => void,
): Promise<T | undefined> {
  const db = await ouvrir();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TABLE, mode);
    let resultat: T | undefined;
    tx.oncomplete = () => resolve(resultat);
    tx.onabort = () => reject(tx.error ?? new Error("Écriture interrompue."));
    agir(tx.objectStore(TABLE), (valeur) => {
      resultat = valeur;
    });
  });
}

function lireAncien(cle: string): unknown {
  try {
    const brut = window.localStorage.getItem(cle);
    return brut === null ? undefined : JSON.parse(brut);
  } catch {
    return undefined;
  }
}

/**
 * Reprend ce qu'une version antérieure avait rangé dans `localStorage`.
 *
 * Lecture et écriture dans la même transaction : la régie et la salle peuvent
 * faire cette reprise ensemble, et la seconde ne doit pas recouvrir un cantique
 * saisi entre-temps. L'original n'est pas effacé : des chants tapés à la main
 * valent bien quelques mégaoctets de copie de secours.
 */
function reprendre<T>(cle: string, ancien: T): Promise<T | undefined> {
  return transaction<T>("readwrite", (table, rendre) => {
    const lecture = table.get(cle);
    lecture.onsuccess = () => {
      if (lecture.result === undefined) table.put(ancien, cle);
      rendre(lecture.result === undefined ? ancien : (lecture.result as T));
    };
  });
}

let protectionDemandee = false;

/** Prie le navigateur de ne pas faire de place à nos dépens, disque plein. */
function demanderProtection(): void {
  if (protectionDemandee) return;
  protectionDemandee = true;
  void navigator.storage?.persist?.().catch(() => {});
}

export const stockage: Platform["store"] = {
  async get<T>(cle: string): Promise<T | null> {
    const valeur = await transaction<T>("readonly", (table, rendre) => {
      const lecture = table.get(cle);
      lecture.onsuccess = () => rendre(lecture.result as T);
    });
    if (valeur !== undefined) return valeur;
    const ancien = lireAncien(cle);
    if (ancien === undefined || ancien === null) return null;
    return (await reprendre(cle, ancien as T)) ?? null;
  },

  async set<T>(cle: string, valeur: T): Promise<void> {
    demanderProtection();
    await transaction("readwrite", (table) => table.put(valeur, cle));
  },

  async remove(cles: string[]): Promise<void> {
    await transaction("readwrite", (table) => {
      for (const cle of cles) table.delete(cle);
    });
  },
};
