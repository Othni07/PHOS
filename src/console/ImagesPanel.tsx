import { useRef, useState } from "react";
import { lotConnu, trierParNom } from "../images/lot.ts";
import { imageEnMemoire, importer } from "../images/memoire.ts";
import type { Item, Slide } from "../types";
import "./ImagesPanel.css";

interface ImagesPanelProps {
  items: Item[];
  /** Position sélectionnée, ou null quand rien n'est chargé. */
  courante: { itemIndex: number; slideIndex: number } | null;
  /** La sélection sort-elle vraiment en salle ? */
  antenne: boolean;
  onImport: (slides: Slide[]) => void;
  onProjeter: (itemIndex: number, slideIndex: number) => void;
}

/**
 * Import d'images et de présentations. L'import remplit le déroulé sans rien
 * diffuser, contrairement à un verset trouvé : on prépare une présentation
 * d'avance, et sa première diapositive n'a pas à recouvrir la lecture en cours.
 */
export function ImagesPanel({
  items,
  courante,
  antenne,
  onImport,
  onProjeter,
}: ImagesPanelProps) {
  const fichiers = useRef<HTMLInputElement>(null);
  const [avance, setAvance] = useState<string | null>(null);
  const [bilan, setBilan] = useState<string | null>(null);
  const [refus, setRefus] = useState<string[]>([]);
  const [nonGardees, setNonGardees] = useState(0);

  async function importerLot(choisis: File[]) {
    setBilan(null);
    setRefus([]);
    setNonGardees(0);
    let perdables = 0;
    const slides: Slide[] = [];
    const refuses: string[] = [];
    // L'un après l'autre : décoder quarante images d'un coup figerait la
    // régie, et avec elle les flèches.
    for (const [i, file] of trierParNom(choisis).entries()) {
      setAvance(`Import ${i + 1} / ${choisis.length}…`);
      try {
        const { slide, gardee } = await importer(file);
        slides.push(slide);
        if (!gardee) perdables += 1;
      } catch {
        refuses.push(file.name);
      }
    }
    setAvance(null);
    setRefus(refuses);
    setNonGardees(perdables);
    if (slides.length === 0) return;

    const s = slides.length > 1 ? "s" : "";
    setBilan(
      lotConnu(items, slides)
        ? `${slides.length} image${s} déjà au déroulé, rechargée${s}.`
        : `${slides.length} image${s} ajoutée${s} au déroulé.`,
    );
    onImport(slides);
  }

  const lots = items
    .map((item, itemIndex) => ({ item, itemIndex }))
    .filter(({ item }) => item.kind === "image");

  return (
    <section className="images" aria-label="Images">
      <p className="images__aide">
        Dans PowerPoint : Fichier → Exporter → Modifier le type de fichier → PNG,
        puis « Toutes les diapositives ». Sélectionnez ensuite ici tous les
        fichiers du dossier créé. Les images ne sortent qu'en salle, jamais dans
        l'incrustation OBS. Elles survivent à un rechargement de la régie, mais
        le déroulé, lui, repart vide quand on ferme l'onglet.
      </p>

      <div className="images__barre">
        <button
          type="button"
          className="images__importer"
          disabled={avance !== null}
          onClick={() => fichiers.current?.click()}
        >
          Importer des images
        </button>
        <span className="images__etat" role="status">
          {avance ?? bilan}
        </span>
        <input
          ref={fichiers}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const choisis = [...(e.target.files ?? [])];
            e.target.value = "";
            if (choisis.length > 0) void importerLot(choisis);
          }}
        />
      </div>

      {refus.length > 0 && (
        <p className="images__alerte" role="alert">
          Illisible{refus.length > 1 ? "s" : ""}, non importé
          {refus.length > 1 ? "s" : ""} : {refus.join(", ")}
        </p>
      )}

      {nonGardees > 0 && (
        <p className="images__alerte" role="alert">
          {nonGardees} image{nonGardees > 1 ? "s" : ""} non enregistrée
          {nonGardees > 1 ? "s" : ""}, faute de place sur le disque : projetable
          {nonGardees > 1 ? "s" : ""} maintenant, mais à réimporter si la régie
          est rechargée.
        </p>
      )}

      {lots.map(({ item, itemIndex }) => (
        <div key={item.id}>
          <h3 className="images__titre">{item.label}</h3>
          <div className="images__grille">
            {item.slides.map((slide, slideIndex) => {
              const url = slide.image ? imageEnMemoire(slide.image) : null;
              const active =
                courante?.itemIndex === itemIndex && courante.slideIndex === slideIndex;
              return (
                <button
                  key={slideIndex}
                  type="button"
                  className={`images__vignette${active ? " images__vignette--active" : ""}${active && antenne ? " images__vignette--antenne" : ""}`}
                  aria-current={active}
                  title={`Projeter ${slide.reference} en salle`}
                  onClick={() => onProjeter(itemIndex, slideIndex)}
                >
                  <span className="images__vue">
                    {url ? (
                      <img src={url} alt="" loading="lazy" decoding="async" />
                    ) : (
                      "à réimporter"
                    )}
                  </span>
                  <span className="images__nom">{slide.reference}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
