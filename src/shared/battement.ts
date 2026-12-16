/**
 * Battement par lequel une sortie — la salle ou l'incrustation — signale sa
 * présence à la régie, à travers le relais.
 *
 * Compter les connexions du serveur s'était révélé trompeur : il en annonçait
 * trois pour une seule page ouverte, une connexion pouvant survivre à la page
 * qui l'a créée. Un battement, lui, s'arrête avec elle.
 *
 * À part du relais, qui parle au navigateur : ici rien ne dépend du DOM, et la
 * discrimination d'un battement se met donc sous test.
 */

/** Les deux sorties que la régie peut voir vivre au bout du relais. */
export type Sortie = "salle" | "incrustation";

/**
 * Le marqueur garde la valeur « overlay-alive » alors qu'il ne désigne plus la
 * seule incrustation. Ce n'est pas un oubli : une source OBS garde sa page en
 * mémoire pendant des semaines, et une version antérieure ne reconnaît que
 * cette valeur-là. Sous tout autre nom, elle prendrait le battement de la
 * salle pour un état et se viderait en plein culte. Le champ « sortie » est
 * additif, et son absence vaut « incrustation » — c'est ce qu'envoyaient les
 * pages d'avant.
 */
export interface Battement {
  __projecteur: "overlay-alive";
  sortie?: Sortie;
}

export function battement(sortie: Sortie): Battement {
  return { __projecteur: "overlay-alive", sortie };
}

/**
 * Reconnaît un battement et dit de quelle sortie il vient. Rend `null` pour
 * tout le reste, c'est-à-dire pour un état : confondre les deux viderait
 * l'écran de la salle.
 */
export function lireBattement(recu: unknown): Sortie | null {
  if (typeof recu !== "object" || recu === null) return null;
  const service = recu as Partial<Battement>;
  if (service.__projecteur !== "overlay-alive") return null;
  return service.sortie === "salle" ? "salle" : "incrustation";
}
