import { useEffect, useRef, useState } from "react";
import {
  loadBackgrounds,
  prepareImage,
  saveBackgrounds,
  totalSize,
  type BackgroundImage,
} from "../shared/backgrounds.ts";
import {
  DURATION_MAX,
  DURATION_MIN,
  SCALE_MAX,
  SCALE_MIN,
  TICKER_MAX_LENGTH,
  TAILLE_SALLE_MAX,
  TAILLE_SALLE_MIN,
  type ProjectionBackground,
  type Ticker,
} from "../shared/settings.ts";
import { useAnnulation } from "./annulation.ts";
import { BandeauAnnulation } from "./Annulation.tsx";

interface ProjectionSettingsProps {
  background: ProjectionBackground;
  ticker: Ticker;
  onBackground: (background: ProjectionBackground) => void;
  onTicker: (ticker: Ticker) => void;
  tailleSalle: number;
  onTailleSalle: (taille: number) => void;
  visAVis: boolean;
  onVisAVis: (visAVis: boolean) => void;
}

/**
 * Réglages de la sortie en salle : fond d'image et bandeau défilant. Ils ne
 * touchent jamais l'incrustation OBS, qui doit rester transparente (§7).
 */
export function ProjectionSettings({
  background,
  ticker,
  onBackground,
  onTicker,
  tailleSalle,
  onTailleSalle,
  visAVis,
  onVisAVis,
}: ProjectionSettingsProps) {
  const [images, setImages] = useState<BackgroundImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadBackgrounds().then(setImages);
  }, []);

  // Enregistrer d'abord : la liste ne doit montrer que ce qui sera encore là
  // au prochain démarrage.
  async function persist(next: BackgroundImage[]): Promise<boolean> {
    try {
      await saveBackgrounds(next);
    } catch {
      setError(
        "Enregistrement refusé par le navigateur, sans doute faute de place sur le disque. Rien n'a été changé.",
      );
      return false;
    }
    setImages(next);
    return true;
  }

  async function importImage(file: File) {
    setError(null);
    try {
      const image = await prepareImage(file);
      if (!(await persist([...images, image]))) return;
      onBackground({ ...background, imageId: image.id });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Import impossible.");
    }
  }

  // Une image importée a été redimensionnée et réencodée : la supprimer par
  // erreur, c'est refaire l'import depuis le fichier d'origine, à supposer
  // qu'on l'ait encore.
  const { memoire, memoriser, oublier } = useAnnulation<{
    image: BackgroundImage;
    index: number;
    etaitChoisie: boolean;
  }>();

  async function remove(id: string) {
    const index = images.findIndex((image) => image.id === id);
    const image = images[index];
    if (!image) return;

    const etaitChoisie = background.imageId === id;
    if (!(await persist(images.filter((autre) => autre.id !== id)))) return;
    if (etaitChoisie) onBackground({ ...background, imageId: null });
    memoriser({ image, index, etaitChoisie }, `« ${image.name} » supprimée.`);
  }

  async function annulerSuppression() {
    if (!memoire) return;
    const { image, index, etaitChoisie } = memoire.valeur;

    const next = [...images];
    next.splice(Math.min(index, next.length), 0, image);
    if (!(await persist(next))) return;
    // Le fond revient aussi à l'écran s'il y était : ici l'image est l'objet
    // même du réglage, la remettre sans la réafficher ne serait qu'une demi-
    // annulation.
    if (etaitChoisie) onBackground({ ...background, imageId: image.id });
    setError(null);
    oublier();
  }

  const poids = (totalSize(images) / 1_000_000).toLocaleString("fr", {
    maximumFractionDigits: 1,
  });

  return (
    <>
      <h3 className="appearance__heading">Texte en salle</h3>

      <div className="appearance__section">
        <label className="appearance__field">
          <span className="appearance__label">
            Taille du texte
            <span className="appearance__value">{Math.round(tailleSalle * 100)} %</span>
          </span>
          <input
            type="range"
            min={TAILLE_SALLE_MIN}
            max={TAILLE_SALLE_MAX}
            step={0.05}
            value={tailleSalle}
            onChange={(e) => onTailleSalle(Number(e.target.value))}
          />
        </label>
        <p className="appearance__help">
          Un texte trop long pour l'écran est réduit de lui-même, juste assez pour
          tenir. L'incrustation OBS a son propre réglage, plus haut.
        </p>
      </div>

      <h3 className="appearance__heading">Fond de la projection en salle</h3>

      <div className="appearance__section">
        <p className="appearance__help">
          Ce fond n'apparaît que sur le vidéoprojecteur. L'incrustation OBS
          reste transparente, pour ne pas masquer la caméra.
        </p>

        <div className="fonds">
          <button
            type="button"
            className={`fond fond--none${background.imageId === null ? " fond--on" : ""}`}
            onClick={() => onBackground({ ...background, imageId: null })}
          >
            Fond noir
          </button>
          {images.map((image) => (
            <div key={image.id} className="fond-wrap">
              <button
                type="button"
                className={`fond${background.imageId === image.id ? " fond--on" : ""}`}
                style={{ backgroundImage: `url(${image.dataUrl})` }}
                onClick={() => onBackground({ ...background, imageId: image.id })}
                title={image.name}
              >
                <span className="fond__name">{image.name}</span>
              </button>
              <button
                type="button"
                className="fond__remove"
                onClick={() => void remove(image.id)}
                title="Supprimer cette image"
                aria-label={`Supprimer ${image.name}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {memoire && (
          <BandeauAnnulation
            libelle={memoire.libelle}
            onAnnuler={() => void annulerSuppression()}
            onMasquer={oublier}
            collant={false}
          />
        )}

        <div className="appearance__row">
          <button
            type="button"
            className="appearance__reset"
            onClick={() => fileRef.current?.click()}
          >
            Importer une image
          </button>
          <span className="appearance__legend">
            {images.length} image{images.length > 1 ? "s" : ""} · {poids} Mo
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importImage(file);
              e.target.value = "";
            }}
          />
        </div>

        {error && <p className="appearance__error">{error}</p>}

        <label className="appearance__field">
          <span className="appearance__label">
            Opacité de l'image
            <span className="appearance__value">
              {Math.round(background.opacity * 100)} %
            </span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={background.opacity}
            disabled={background.imageId === null}
            onChange={(e) =>
              onBackground({ ...background, opacity: Number(e.target.value) })
            }
          />
        </label>

        <label className="appearance__field">
          <span className="appearance__label">
            Taille de l'image
            <span className="appearance__value">
              {Math.round(background.scale * 100)} %
            </span>
          </span>
          <input
            type="range"
            min={SCALE_MIN}
            max={SCALE_MAX}
            step={0.05}
            value={background.scale}
            disabled={background.imageId === null}
            onChange={(e) =>
              onBackground({ ...background, scale: Number(e.target.value) })
            }
          />
        </label>
      </div>

      <h3 className="appearance__heading">Deux langues en salle</h3>

      <div className="appearance__section">
        <label className="appearance__row">
          <input
            type="checkbox"
            checked={visAVis}
            onChange={(e) => onVisAVis(e.target.checked)}
          />
          <span className="appearance__legend">
            Afficher la traduction à côté du texte
          </span>
        </label>
        <p className="appearance__help">
          Seulement pour les cantiques qui portent une traduction, saisie dans
          l'onglet Cantiques. L'incrustation OBS ne montre que le texte.
        </p>
      </div>

      <h3 className="appearance__heading">Bandeau défilant</h3>

      <div className="appearance__section">
        <label className="appearance__field">
          <span className="appearance__label">
            Texte
            <span className="appearance__value">
              {ticker.text.length} / {TICKER_MAX_LENGTH}
            </span>
          </span>
          <textarea
            className="appearance__textarea"
            rows={2}
            maxLength={TICKER_MAX_LENGTH}
            value={ticker.text}
            placeholder="Réunion de prière mercredi à 19 h · Bienvenue aux visiteurs"
            onChange={(e) => onTicker({ ...ticker, text: e.target.value })}
          />
        </label>

        <label className="appearance__row">
          <input
            type="checkbox"
            checked={ticker.enabled}
            onChange={(e) => onTicker({ ...ticker, enabled: e.target.checked })}
          />
          <span className="appearance__legend">Afficher le bandeau en salle</span>
        </label>

        <label className="appearance__field">
          <span className="appearance__label">
            Vitesse
            <span className="appearance__value">{ticker.durationSec} s par passage</span>
          </span>
          <input
            type="range"
            min={DURATION_MIN}
            max={DURATION_MAX}
            step={1}
            value={ticker.durationSec}
            onChange={(e) =>
              onTicker({ ...ticker, durationSec: Number(e.target.value) })
            }
          />
        </label>
      </div>
    </>
  );
}
