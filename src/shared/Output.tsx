import { useEffect, useState } from "react";
import type { ShowState } from "../types";
import { useAjustement } from "./ajustement.ts";
import { appearanceVars } from "./appearance.ts";
import { trouverImage } from "./backgrounds.ts";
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

function useBackgroundImage(imageId: string | null): string | null {
  const [url, setUrl] = useState<string | null>(() =>
    imageId ? (cache.get(imageId) ?? null) : null,
  );

  useEffect(() => {
    if (!imageId) {
      setUrl(null);
      return;
    }
    const known = cache.get(imageId);
    if (known) {
      setUrl(known);
      return;
    }
    let cancelled = false;
    // Une image introuvable n'est pas mise en cache : sur une salle distante,
    // la régie peut n'avoir pas encore répondu, et figer l'échec condamnerait
    // le fond jusqu'au prochain changement de réglage.
    void trouverImage(imageId).then((dataUrl) => {
      if (dataUrl) cache.set(imageId, dataUrl);
      if (!cancelled) setUrl(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [imageId]);

  return url;
}

// Composant de rendu partagé entre l'aperçu de la console et la fenêtre de
// projection (§4 — corollaire du principe "la console décide, tout le reste
// affiche"). L'aperçu est donc exact par construction, pas par ressemblance.
export function Output({ state }: OutputProps) {
  const { slide, salleVisible, background, ticker } = state;
  const onAir = salleVisible && slide !== null;
  const imageUrl = useBackgroundImage(background.imageId);
  const { cadre, contenu } = useAjustement<HTMLDivElement, HTMLDivElement>(
    slide ? slide.reference + slide.body : "",
  );

  return (
    <div
      className="output"
      style={{ ...appearanceVars(state.appearance), ...projectionVars(background, ticker) }}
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
          <div ref={contenu} className="output__slide" key={slide.reference + slide.body}>
            <p className="output__body">{slide.body}</p>
            {/* « Strophe 2 » n'apprend rien à l'assemblée, et mange une place
                dont un cantique bilingue manque. La référence d'un verset, au
                contraire, est indispensable. L'étiquette reste sous les yeux
                de l'opérateur : le déroulé et l'écran « Suivant » l'affichent. */}
            {slide.kind !== "cantique" && (
              <p className="output__reference">{slide.reference}</p>
            )}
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
