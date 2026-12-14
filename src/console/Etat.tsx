import type { BibleVersion } from "../bible/bible.ts";
import "./Etat.css";

function deuxChiffres(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

interface HorlogeProps {
  /** Instant du premier passage à l'antenne, ou null si rien n'a été projeté. */
  debutCulte: number | null;
  /** Horloge fournie par la console : un seul minuteur pour toute la régie. */
  maintenant: number;
  /** Redémarre le décompte à l'instant présent. */
  onResetCulte: () => void;
}

/**
 * Heure et durée écoulée, en haut à droite.
 *
 * L'horaire compte : le culte est diffusé en direct, et la barre des tâches
 * disparaît dès que la régie passe en plein écran. L'heure est le seul chiffre
 * de la régie qu'on lit de loin, d'où les 34 px.
 */
export function Horloge({ debutCulte, maintenant, onResetCulte }: HorlogeProps) {
  const heure = new Date(maintenant);
  const ecoule =
    debutCulte === null ? null : Math.max(0, Math.floor((maintenant - debutCulte) / 60000));

  return (
    <div className="horloge">
      {/* Le décompte part au premier passage à l'antenne, ce qui arrive
          souvent pendant les essais, bien avant le culte. Un clic le
          redémarre à l'instant présent. */}
      {ecoule !== null && (
        <button
          type="button"
          className="horloge__ecoule"
          onClick={onResetCulte}
          title="Redémarrer le décompte du culte à maintenant"
        >
          culte · {ecoule} min
        </button>
      )}
      <span className="horloge__heure">
        {deuxChiffres(heure.getHours())}:{deuxChiffres(heure.getMinutes())}
      </span>
    </div>
  );
}

interface VoyantsProps {
  /** Une fenêtre de projection s'est manifestée récemment. */
  salleOuverte: boolean;
  /** Une incrustation est branchée au relais. */
  incrustationBranchee: boolean;
  version: BibleVersion;
}

/**
 * État réel des liaisons, en pied de la colonne de droite.
 *
 * Répond à la question qu'on se pose cinq minutes avant de commencer — est-ce
 * que ça sort vraiment ? — à laquelle il fallait jusqu'ici répondre en
 * projetant. Vert et non rouge : un voyant allumé dit « la liaison tient »,
 * pas « c'est à l'antenne ». Le rouge reste réservé à la diffusion.
 */
export function Voyants({ salleOuverte, incrustationBranchee, version }: VoyantsProps) {
  return (
    <div className="voyants" aria-label="État des liaisons">
      <span className={`liaison${salleOuverte ? " liaison--on" : ""}`}>
        <span className="liaison__point" />
        Salle {salleOuverte ? "branchée" : "absente"}
      </span>
      {/* Le relais sait qu'un client est branché, pas que c'est OBS : un
          onglet /overlay ouvert dans le navigateur allume le même voyant.
          L'étiquette reste donc « incrustation ». */}
      <span className={`liaison${incrustationBranchee ? " liaison--on" : ""}`}>
        <span className="liaison__point" />
        Incrustation {incrustationBranchee ? "branchée" : "absente"}
      </span>
      <span className="liaison liaison--info">{version.abbrev}</span>
    </div>
  );
}
