import { useEffect, useState } from "react";
import type { ShowState } from "../types";
import { useAjustement } from "./ajustement.ts";
import { appearanceVars } from "./appearance.ts";
import { estDiapositive } from "../images/lot.ts";
import { trouverImage } from "./backgrounds.ts";
import { salleDiffuse } from "./diffusion.ts";
import { projectionVars } from "./settings.ts";
import "./Output.css";

interface OutputProps {
  state: ShowState;
}

/**
 * Les images sont lues depuis le stockage, jamais transportées par le canal
 * d'état : envoyer une image entière à chaque changement de verset serait
 * absurde. Le cache évite de relire le stockage à chaque rendu.
 */
const cache = new Map<string, string>();

/** Une diapositive que le disque n'a pas gardée revient quand on la réimporte. */
const RELANCE_MS = 2000;

function useImage(id: string | null): string | null {
  const [recue, setRecue] = useState<{ id: string; url: string } | null>(null);

  useEffect(() => {
    if (!id || cache.has(id)) return;
    let cancelled = false;
    let relance: number | undefined;
    // Une image introuvable n'est pas mise en cache : sur une salle distante,
    // la régie peut n'avoir pas encore répondu, et figer l'échec condamnerait
    // le fond jusqu'au prochain changement de réglage.
    function chercher(id: string) {
      void trouverImage(id).then((url) => {
        if (url) cache.set(id, url);
        if (cancelled) return;
        if (url) setRecue({ id, url });
        else if (estDiapositive(id)) {
          relance = window.setTimeout(() => chercher(id), RELANCE_MS);
        }
      });
    }
    chercher(id);
    return () => {
      cancelled = true;
      window.clearTimeout(relance);
    };
  }, [id]);

  if (!id) return null;
  // L'image reçue doit être celle qu'on demande : sans ce contrôle, la
  // précédente resterait à l'écran sous le nom de la suivante.
  return cache.get(id) ?? (recue?.id === id ? recue.url : null);
}

// Composant de rendu partagé entre l'aperçu de la console et la fenêtre de
// projection (§4 — corollaire du principe "la console décide, tout le reste
// affiche"). L'aperçu est donc exact par construction, pas par ressemblance.
export function Output({ state }: OutputProps) {
  const { slide, imageSalle, background, ticker } = state;
  const onAir = salleDiffuse(state);
  const imageUrl = useImage(background.imageId);
  const diapoUrl = useImage(imageSalle);
  // Un texte sans traduction garde toute la largeur, réglage allumé ou non.
  const traduction = state.visAVis ? slide?.traduction : undefined;
  const cle = slide ? slide.reference + slide.body + (traduction ?? "") : "";
  const { cadre, contenu } = useAjustement<HTMLDivElement, HTMLDivElement>(
    cle,
    state.tailleSalle,
  );

  return (
    <div
      className="output"
      style={{ ...appearanceVars(state.appearance), ...projectionVars(background, ticker, state.tailleSalle) }}
    >
      {/* Le fond reste en place quand l'écran passe au noir : il n'appartient
          pas au contenu projeté, c'est le décor de la salle. */}
      {imageUrl && (
        <div className="output__fond" style={{ backgroundImage: `url(${imageUrl})` }} />
      )}

      {/* Deux niveaux, parce que les deux fondus ne sont pas de même nature :
          la scène porte l'entrée et la sortie d'antenne par une transition,
          tandis que chaque diapositive entre par une animation — une
          transition ne se jouerait pas sur un élément que React remonte. */}
      <div ref={cadre} className={`output__stage${onAir ? " output__stage--on" : ""}`}>
        {slide && (
          <div
            ref={contenu}
            className={`output__slide${traduction ? " output__slide--double" : ""}`}
            key={cle}
          >
            <p className="output__body">{slide.body}</p>
            {traduction && <p className="output__body">{traduction}</p>}
            {/* « Strophe 2 » n'apprend rien à l'assemblée, et mange une place
                dont un cantique bilingue manque. La référence d'un verset, au
                contraire, est indispensable. L'étiquette reste sous les yeux
                de l'opérateur : le déroulé et l'écran « Suivant » l'affichent. */}
            {slide.kind !== "cantique" && (
              <p className="output__reference">{slide.reference}</p>
            )}
          </div>
        )}
        {/* Le cadre noir ne porte pas la clé, l'image si : d'une diapositive à
            l'autre, le décor de la salle ne doit pas transparaître. */}
        {imageSalle && (
          <div className="output__diapo">
            {diapoUrl && <img key={imageSalle} src={diapoUrl} alt="" />}
          </div>
        )}
      </div>

      {ticker.enabled && (
        <div className="output__ticker">
          {/* Le texte est répété : le second exemplaire entre par la droite au
              moment où le premier sort, ce qui donne un défilement continu
              plutôt qu'un blanc entre deux passages. */}
          <div className="output__ticker-track">
            <span className="output__ticker-text">{ticker.text}</span>
            <span className="output__ticker-text" aria-hidden="true">
              {ticker.text}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
