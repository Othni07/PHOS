/**
 * Messages de service du relais : tout ce qui n'est pas un état de culte.
 *
 * Deux usages aujourd'hui. Le **battement**, par lequel une sortie — la salle
 * ou l'incrustation — signale sa présence à la régie : compter les connexions
 * du serveur s'était révélé trompeur, il en annonçait trois pour une seule
 * page ouverte, une connexion pouvant survivre à la page qui l'a créée. Un
 * battement, lui, s'arrête avec elle. Et la **demande d'image de fond**, par
 * laquelle une salle distante réclame une image qu'elle n'a pas : les images
 * vivent dans le stockage du navigateur qui les a importées, et seul leur
 * identifiant voyage dans l'état.
 *
 * À part du relais, qui parle au navigateur : ici rien ne dépend du DOM, et
 * la lecture d'un message se met donc sous test.
 */

/** Les deux sorties que la régie peut voir vivre au bout du relais. */
export type Sortie = "salle" | "incrustation";

export type Service =
  | { quoi: "battement"; sortie: Sortie }
  | { quoi: "image-demande"; id: string }
  | { quoi: "image-reponse"; id: string; dataUrl: string | null };

/**
 * Le marqueur garde la valeur « overlay-alive » alors qu'il ne désigne plus
 * le seul battement de l'incrustation. Ce n'est pas un oubli : une source OBS
 * garde sa page en mémoire pendant des semaines, et une version antérieure ne
 * reconnaît que cette valeur-là. Sous tout autre nom, elle prendrait un
 * message de service pour un état et se viderait en plein culte.
 *
 * Tout ce qui s'ajoute ici doit donc porter le même marqueur, et se
 * distinguer par le champ « quoi ». Son absence vaut battement, et l'absence
 * de « sortie » vaut incrustation : c'est ce qu'envoyaient les pages d'avant.
 */
const MARQUEUR = "overlay-alive";

interface SurLeFil {
  __projecteur: typeof MARQUEUR;
  quoi?: string;
  sortie?: string;
  id?: string;
  dataUrl?: string | null;
}

export function encoderService(service: Service): SurLeFil {
  return { __projecteur: MARQUEUR, ...service };
}

/**
 * Reconnaît un message de service. Rend `null` pour tout le reste, c'est-à-
 * dire pour un état : confondre les deux viderait l'écran de la salle.
 */
export function lireService(recu: unknown): Service | null {
  if (typeof recu !== "object" || recu === null) return null;
  const brut = recu as SurLeFil;
  if (brut.__projecteur !== MARQUEUR) return null;

  switch (brut.quoi) {
    case undefined:
    case "battement":
      return {
        quoi: "battement",
        sortie: brut.sortie === "salle" ? "salle" : "incrustation",
      };
    case "image-demande":
      return typeof brut.id === "string" ? { quoi: "image-demande", id: brut.id } : null;
    case "image-reponse":
      if (typeof brut.id !== "string") return null;
      return {
        quoi: "image-reponse",
        id: brut.id,
        dataUrl: typeof brut.dataUrl === "string" ? brut.dataUrl : null,
      };
    default:
      // Un message d'une version plus récente : on l'ignore sans le prendre
      // pour un état. C'est la garantie que ce format doit offrir.
      return null;
  }
}

export function battement(sortie: Sortie): Service {
  return { quoi: "battement", sortie };
}
