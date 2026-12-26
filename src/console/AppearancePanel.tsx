import { useState } from "react";
import { platform } from "../platform";
import {
  defaultAppearance,
  fontChoices,
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  TRANSITION_MAX,
  TRANSITION_MIN,
  type OverlayAppearance,
} from "../shared/appearance.ts";
import { OverlayBand } from "../shared/OverlayBand.tsx";
import type { ProjectionBackground, Ticker } from "../shared/settings.ts";
import type { ShowState } from "../types";
import { ProjectionSettings } from "./ProjectionSettings.tsx";
import { SalleDistante } from "./SalleDistante.tsx";
import "./AppearancePanel.css";

interface AppearancePanelProps {
  state: ShowState;
  onChange: (appearance: OverlayAppearance) => void;
  onBackground: (background: ProjectionBackground) => void;
  onTicker: (ticker: Ticker) => void;
  onTailleSalle: (taille: number) => void;
  onVisAVis: (visAVis: boolean) => void;
}

const SAMPLE = {
  kind: "verset" as const,
  reference: "Jean 3.16 · LSG",
  body: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu'il ait la vie éternelle.",
};

export function AppearancePanel({
  state,
  onChange,
  onBackground,
  onTicker,
  onTailleSalle,
  onVisAVis,
}: AppearancePanelProps) {
  // Le fond clair est proposé en premier : c'est la situation où le réglage
  // se joue, un texte blanc sur une image blanche restant invisible.
  const [backdrop, setBackdrop] = useState<"clair" | "sombre">("clair");
  const { appearance } = state;

  // Toujours allumé et toujours pourvu d'un texte : on règle l'apparence même
  // quand l'écran est noir ou qu'aucun passage n'est encore à l'antenne.
  const preview: ShowState = {
    ...state,
    slide: state.slide ?? SAMPLE,
    salleVisible: true,
    incrustationVisible: true,
  };

  function set(patch: Partial<OverlayAppearance>) {
    onChange({ ...appearance, ...patch });
  }

  return (
    <section className="appearance" aria-label="Paramètres">
      <h3 className="appearance__heading">Incrustation OBS</h3>

      {/*
        Deux colonnes en flex, et non en grille. Une grille sise sur des
        colonnes en « fr » ne sait pas tirer la hauteur d'un rapport d'image :
        la rangée de l'aperçu se calculait à 2 px et le bloc débordait par
        dessus les boutons « image claire / image sombre ». En flex, la
        largeur est arrêtée avant la hauteur, et le 16:9 se résout.
      */}
      <div className="appearance__obs">
        <div className="appearance__cote">
          <div
            className={`appearance__preview appearance__preview--${backdrop}`}
          >
            <OverlayBand state={preview} />
          </div>

          <div className="appearance__row">
            <span className="appearance__legend">Aperçu sur</span>
            {(["clair", "sombre"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={`appearance__chip${backdrop === option ? " appearance__chip--on" : ""}`}
                onClick={() => setBackdrop(option)}
              >
                {option === "clair" ? "image claire" : "image sombre"}
              </button>
            ))}
          </div>
        </div>

        <div className="appearance__reglages">
          <label className="appearance__field">
            <span className="appearance__label">Police</span>
            <select
              className="appearance__select"
              value={appearance.fontId}
              onChange={(e) => set({ fontId: e.target.value })}
            >
              {fontChoices.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.label}
                </option>
              ))}
            </select>
          </label>

          <label className="appearance__field">
            <span className="appearance__label">
              Taille du texte
              <span className="appearance__value">
                {Math.round(appearance.fontScale * 100)} %
              </span>
            </span>
            <input
              type="range"
              min={FONT_SCALE_MIN}
              max={FONT_SCALE_MAX}
              step={0.05}
              value={appearance.fontScale}
              onChange={(e) => set({ fontScale: Number(e.target.value) })}
            />
          </label>

          <label className="appearance__field">
            <span className="appearance__label">
              Opacité du fond
              <span className="appearance__value">
                {Math.round(appearance.bandOpacity * 100)} %
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={appearance.bandOpacity}
              onChange={(e) => set({ bandOpacity: Number(e.target.value) })}
            />
          </label>

          <label className="appearance__field">
            <span className="appearance__label">
              Douceur des fondus
              <span className="appearance__value">
                {appearance.transitionMs === 0
                  ? "coupe franche"
                  : `${(appearance.transitionMs / 1000).toFixed(2)} s`}
              </span>
            </span>
            <input
              type="range"
              min={TRANSITION_MIN}
              max={TRANSITION_MAX}
              step={50}
              value={appearance.transitionMs}
              onChange={(e) => set({ transitionMs: Number(e.target.value) })}
            />
          </label>

          <button
            type="button"
            className="appearance__reset"
            onClick={() => onChange(defaultAppearance)}
          >
            Réglages par défaut
          </button>
        </div>
      </div>

      {/* L'adresse de l'incrustation est une donnée de configuration : elle se
          saisit une fois dans OBS, elle n'a rien à faire dans les commandes
          de culte. */}
      <div className="appearance__section">
        <h4 className="appearance__subheading">Source Navigateur d'OBS</h4>
        <code className="appearance__url">{platform.overlayUrl()}</code>
        <p className="appearance__help">
          Largeur 1920, hauteur 1080, et décochez « Fermer la source quand elle
          n'est pas visible ».
        </p>
      </div>

      <SalleDistante />

      <ProjectionSettings
        background={state.background}
        ticker={state.ticker}
        onBackground={onBackground}
        onTicker={onTicker}
        tailleSalle={state.tailleSalle}
        onTailleSalle={onTailleSalle}
        visAVis={state.visAVis}
        onVisAVis={onVisAVis}
      />
    </section>
  );
}
