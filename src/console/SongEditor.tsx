import { useEffect, useMemo, useRef, useState } from "react";
import { normalize } from "../bible/books.ts";
import { useAnnulation } from "./annulation.ts";
import { BandeauAnnulation } from "./Annulation.tsx";
import {
  joindreTraduction,
  partLabel,
  separerTraduction,
  withExplicitOrder,
} from "../songs/search.ts";
import { trierChants } from "../songs/valides.ts";
import type { Song, SongBook, SongPart, SongPartKind } from "../songs/types";
import { decouperChant } from "../songs/collage.ts";
import { empreinteCantiques, listSongs } from "../songs/listing.ts";
import {
  loadMarqueExport,
  saveMarqueExport,
  songId,
  type MarqueExport,
} from "../songs/userSongs.ts";
import "./SongEditor.css";

const JOUR = 86_400_000;

/** Date lisible, relative tant qu'elle reste proche. */
function dateLisible(horodatage: number): string {
  const jours = Math.floor((Date.now() - horodatage) / JOUR);
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return "hier";
  return `le ${new Date(horodatage).toLocaleDateString("fr-CA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })}`;
}

interface SongEditorProps {
  /** Cantiques saisis en régie — les seuls modifiables en écriture. */
  songs: Song[];
  /** Recueil livré, présenté en lecture et modifiable par recouvrement. */
  bundled: SongBook | null;
  onSave: (songs: Song[]) => void;
}

const KINDS: Array<{ kind: SongPartKind; label: string }> = [
  { kind: "strophe", label: "Strophe" },
  { kind: "refrain", label: "Refrain" },
  { kind: "pont", label: "Pont" },
  { kind: "final", label: "Final" },
];

interface Draft {
  id: string | null;
  title: string;
  number: string;
  author: string;
  parts: SongPart[];
}

const EMPTY: Draft = {
  id: null,
  title: "",
  number: "",
  author: "",
  parts: [{ kind: "strophe", number: 1, body: "" }],
};

function toDraft(song: Song): Draft {
  return {
    id: song.id,
    title: song.title,
    number: song.number === undefined ? "" : String(song.number),
    author: song.author ?? "",
    parts: song.parts.map((p) => ({ ...p })),
  };
}

/**
 * Saisie d'un cantique sans passer par le fichier JSON. Le §15 rappelle que le
 * concurrent réel est la confiance du technicien : demander d'éditer des
 * accolades à la main un dimanche matin ne l'inspire pas.
 */
export function SongEditor({ songs, bundled, onSave }: SongEditorProps) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [filtre, setFiltre] = useState("");
  const [colle, setColle] = useState("");
  const [collageOuvert, setCollageOuvert] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const liste = useMemo(() => listSongs(bundled, songs), [bundled, songs]);

  // L'export est la seule sauvegarde qui existe en phase 1 : encore faut-il
  // savoir qu'on ne l'a pas fait. On compare l'empreinte de ce qui est saisi à
  // celle de ce qui a été exporté — un décompte raterait une correction.
  const [marque, setMarque] = useState<MarqueExport | null>(null);
  useEffect(() => {
    void loadMarqueExport().then(setMarque);
  }, []);

  const empreinte = useMemo(() => empreinteCantiques(songs), [songs]);
  const aJour = marque !== null && marque.empreinte === empreinte;

  // Supprimer un cantique saisi, ou rétablir le recueil par-dessus une
  // correction, efface un travail de frappe qu'aucun fichier ne garde ailleurs.
  // Un import qui remplace des chants aussi. On garde le geste inverse plutôt
  // que la liste d'avant : ce qui a été saisi entre-temps doit rester.
  const { memoire, memoriser, oublier } =
    useAnnulation<(actuels: Song[]) => Song[]>();

  function retirer(song: Song, libelle: string) {
    onSave(songs.filter((s) => s.id !== song.id));
    memoriser((s) => [...s.filter((c) => c.id !== song.id), song], libelle);
  }

  function annulerRetrait() {
    if (!memoire) return;
    onSave(memoire.valeur(songs));
    oublier();
  }

  // Au-delà de cent cantiques, une liste sans filtre ne se parcourt plus :
  // on cherche par titre ou par numéro, comme dans la barre de recherche.
  const visibles = useMemo(() => {
    const cle = normalize(filtre.trim());
    if (!cle) return liste;
    return liste.filter(
      ({ song }) =>
        normalize(song.title).includes(cle) || String(song.number ?? "").startsWith(cle),
    );
  }, [liste, filtre]);

  const compte = {
    recueil: liste.filter((e) => e.origin === "recueil").length,
    modifie: liste.filter((e) => e.origin === "modifie").length,
    ajoute: liste.filter((e) => e.origin === "ajoute").length,
  };

  function setPart(index: number, patch: Partial<SongPart>) {
    setDraft((d) => ({
      ...d,
      parts: d.parts.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));
  }

  // Un chant trouvé sur une page web se colle d'un bloc plutôt que de se saisir
  // partie par partie : douze gestes devenaient un.
  function decouper() {
    const parts = decouperChant(colle);
    if (parts.length === 0) {
      setError("Rien à découper : collez le texte du chant.");
      return;
    }
    setDraft((d) => ({ ...d, parts }));
    setColle("");
    setCollageOuvert(false);
    setError(null);
  }

  function addPart(kind: SongPartKind) {
    setDraft((d) => {
      // Les parties de même nature se numérotent d'elles-mêmes : l'opérateur
      // n'a pas à tenir le compte des strophes.
      const sameKind = d.parts.filter((p) => p.kind === kind).length;
      const part: SongPart = {
        kind,
        body: "",
        ...(kind === "strophe" || sameKind > 0 ? { number: sameKind + 1 } : {}),
      };
      return { ...d, parts: [...d.parts, part] };
    });
  }

  function removePart(index: number) {
    setDraft((d) => ({ ...d, parts: d.parts.filter((_, i) => i !== index) }));
  }

  function movePart(index: number, delta: -1 | 1) {
    setDraft((d) => {
      const target = index + delta;
      if (target < 0 || target >= d.parts.length) return d;
      const parts = [...d.parts];
      [parts[index], parts[target]] = [parts[target], parts[index]];
      return { ...d, parts };
    });
  }

  function setParts(changer: (parts: SongPart[]) => SongPart[]) {
    setDraft((d) => ({ ...d, parts: changer(d.parts) }));
  }

  function save() {
    const title = draft.title.trim();
    if (!title) {
      setError("Le titre est obligatoire.");
      return;
    }
    const parts = draft.parts
      .map(({ traduction, ...p }) => {
        const body = p.body.trim();
        const autre = traduction?.trim() ?? "";
        // Seule la traduction est remplie : c'est elle, le texte.
        if (body === "") return { ...p, body: autre };
        return autre === "" ? { ...p, body } : { ...p, body, traduction: autre };
      })
      .filter((p) => p.body !== "");
    if (parts.length === 0) {
      setError("Ajoutez au moins une strophe avec du texte.");
      return;
    }

    const number = draft.number.trim() === "" ? undefined : Number(draft.number);
    if (number !== undefined && (!Number.isInteger(number) || number <= 0)) {
      setError("Le numéro doit être un nombre entier positif.");
      return;
    }

    // L'ordre des parties à l'écran est celui qui sera projeté : les flèches
    // de réordonnancement doivent tenir leur promesse.
    const song: Song = withExplicitOrder({
      id: draft.id ?? songId(title),
      title,
      ...(number === undefined ? {} : { number }),
      ...(draft.author.trim() === "" ? {} : { author: draft.author.trim() }),
      parts,
    });

    const others = songs.filter((s) => s.id !== song.id);
    onSave([...others, song].sort((a, b) => (a.number ?? 9999) - (b.number ?? 9999)));
    setDraft(EMPTY);
    setError(null);
  }

  function exportSongs() {
    const trace: MarqueExport = { date: Date.now(), empreinte };
    void saveMarqueExport(trace);
    setMarque(trace);
    const blob = new Blob([JSON.stringify({ songs }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mes-cantiques.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importSongs(file: File) {
    try {
      const parsed = JSON.parse(await file.text()) as { songs?: unknown } | null;
      const lus = Array.isArray(parsed) ? parsed : parsed?.songs;
      const { chants, ecartes } = trierChants(Array.isArray(lus) ? lus : []);
      if (chants.length === 0) {
        setError("Ce fichier ne contient aucun cantique utilisable.");
        return;
      }
      const ids = new Set(chants.map((s) => s.id));
      const remplaces = songs.filter((s) => ids.has(s.id));
      onSave([...songs.filter((s) => !ids.has(s.id)), ...chants]);
      memoriser(
        (actuels) => [...actuels.filter((s) => !ids.has(s.id)), ...remplaces],
        `Import : ${chants.length} cantique${chants.length > 1 ? "s" : ""}` +
          (remplaces.length > 0 ? `, dont ${remplaces.length} déjà saisi ici.` : "."),
      );
      setError(
        ecartes.length === 0
          ? null
          : `${ecartes.length} cantique${ecartes.length > 1 ? "s" : ""} illisible${ecartes.length > 1 ? "s" : ""} dans ce fichier, laissé${ecartes.length > 1 ? "s" : ""} de côté.`,
      );
    } catch {
      setError("Fichier illisible : ce n'est pas un export de cantiques.");
    }
  }

  return (
    <section className="editor" aria-label="Cantiques">
      <div className="editor__body">
        <h3 className="editor__subtitle">
          {draft.id === null ? "Nouveau cantique" : "Modifier le cantique"}
        </h3>
        <div className="editor__grid">
          <label className="editor__field editor__field--wide">
            <span className="editor__label">Titre</span>
            <input
              className="editor__input"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="À toi la gloire"
            />
          </label>
          <label className="editor__field">
            <span className="editor__label">Numéro</span>
            <input
              className="editor__input"
              value={draft.number}
              onChange={(e) => setDraft({ ...draft, number: e.target.value })}
              placeholder="12"
              inputMode="numeric"
            />
          </label>
        </div>

        <label className="editor__field">
          <span className="editor__label">Auteur (jamais projeté)</span>
          <input
            className="editor__input"
            value={draft.author}
            onChange={(e) => setDraft({ ...draft, author: e.target.value })}
            placeholder="Edmond Louis Budry, 1884"
          />
        </label>

        <div className="editor__collage">
          <button
            type="button"
            className={`editor__coller${collageOuvert ? " editor__coller--ouvert" : ""}`}
            onClick={() => setCollageOuvert((o) => !o)}
            aria-expanded={collageOuvert}
          >
            {collageOuvert ? "Fermer le collage" : "Coller un chant entier"}
          </button>

          {collageOuvert && (
            <>
              <textarea
                className="editor__textarea"
                value={colle}
                rows={8}
                placeholder="Collez ici le chant entier"
                onChange={(e) => setColle(e.target.value)}
              />
              <p className="editor__hint">
                Le découpage s'affiche ci-dessous pour correction avant
                l'enregistrement. Le titre n'est pas deviné, et les parties en
                cours sont remplacées.
              </p>
              <button type="button" className="editor__add" onClick={decouper}>
                Découper en parties
              </button>
            </>
          )}
        </div>

        {draft.parts.map((part, index) => (
          <div key={index} className="editor__part">
            <div className="editor__part-head">
              <select
                className="editor__kind"
                value={part.kind}
                onChange={(e) => setPart(index, { kind: e.target.value as SongPartKind })}
              >
                {KINDS.map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {k.label}
                  </option>
                ))}
              </select>
              <span className="editor__part-label">{partLabel(part)}</span>
              <button
                type="button"
                className="editor__icon"
                onClick={() => movePart(index, -1)}
                disabled={index === 0}
                title="Monter"
              >
                ↑
              </button>
              <button
                type="button"
                className="editor__icon"
                onClick={() => movePart(index, 1)}
                disabled={index === draft.parts.length - 1}
                title="Descendre"
              >
                ↓
              </button>
              <button
                type="button"
                className="editor__icon editor__icon--danger"
                onClick={() => removePart(index)}
                title="Supprimer cette partie"
              >
                ×
              </button>
            </div>
            <textarea
              className="editor__textarea"
              value={part.body}
              rows={4}
              placeholder="Tapez le texte, une ligne par ligne comme il sera projeté."
              onChange={(e) => setPart(index, { body: e.target.value })}
            />
            {part.traduction === undefined ? (
              <div className="editor__adders">
                <button
                  type="button"
                  className="editor__add"
                  onClick={() => setPart(index, { traduction: "" })}
                >
                  + Traduction
                </button>
                {index > 0 && draft.parts[index - 1].traduction === undefined && (
                  <button
                    type="button"
                    className="editor__add"
                    onClick={() => setParts((parts) => joindreTraduction(parts, index))}
                  >
                    Traduit la partie au-dessus
                  </button>
                )}
              </div>
            ) : (
              <>
                <label className="editor__field">
                  <span className="editor__label">
                    Traduction (en salle, si le réglage est allumé)
                  </span>
                  <textarea
                    className="editor__textarea"
                    value={part.traduction}
                    rows={4}
                    onChange={(e) => setPart(index, { traduction: e.target.value })}
                  />
                </label>
                <div className="editor__adders">
                  <button
                    type="button"
                    className="editor__add"
                    onClick={() => setParts((parts) => separerTraduction(parts, index))}
                  >
                    Séparer en deux parties
                  </button>
                </div>
              </>
            )}
          </div>
        ))}

        <div className="editor__adders">
          {KINDS.map((k) => (
            <button
              key={k.kind}
              type="button"
              className="editor__add"
              onClick={() => addPart(k.kind)}
            >
              + {k.label}
            </button>
          ))}
        </div>

        {error && <p className="editor__error">{error}</p>}

        <div className="editor__actions">
          <button type="button" className="editor__save" onClick={save}>
            Enregistrer
          </button>
          {draft.id !== null && (
            <button
              type="button"
              className="editor__cancel"
              onClick={() => {
                setDraft(EMPTY);
                setError(null);
              }}
            >
              Annuler la modification
            </button>
          )}
        </div>

        <div className="editor__list">
          <h3 className="editor__subtitle">Cantiques ({liste.length})</h3>
          <p className="editor__tally">
            {compte.recueil} du recueil
            {compte.modifie > 0 && ` · ${compte.modifie} modifié${compte.modifie > 1 ? "s" : ""}`}
            {compte.ajoute > 0 && ` · ${compte.ajoute} ajouté${compte.ajoute > 1 ? "s" : ""}`}
          </p>

          <input
            className="editor__input editor__filtre"
            value={filtre}
            onChange={(e) => setFiltre(e.target.value)}
            placeholder="Filtrer par titre ou numéro"
            spellCheck={false}
            autoComplete="off"
          />

          {visibles.length === 0 && (
            <p className="editor__hint">Aucun cantique ne correspond.</p>
          )}

          {visibles.map(({ song, origin }) => (
            <div key={song.id} className="editor__row">
              <span className="editor__row-title">
                {song.number !== undefined && `${song.number} · `}
                {song.title}
              </span>

              {/* Le recueil livré est l'état de référence : il ne porte pas
                  d'étiquette, seules les retouches en portent une. */}
              {origin !== "recueil" && (
                <span className={`editor__tag editor__tag--${origin}`}>
                  {origin === "modifie" ? "modifié" : "ajouté"}
                </span>
              )}

              <button
                type="button"
                className="editor__icon"
                onClick={() => setDraft(toDraft(song))}
                title="Modifier"
              >
                ✎
              </button>

              {/* Un cantique du recueil non retouché n'a rien à supprimer :
                  il n'existe pas dans le stockage. Retoucher puis rétablir
                  revient à effacer la copie, et l'original réapparaît. */}
              {origin === "modifie" && (
                <button
                  type="button"
                  className="editor__icon"
                  onClick={() =>
                    retirer(song, `Correction de « ${song.title} » annulée.`)
                  }
                  title="Rétablir la version du recueil"
                >
                  ↺
                </button>
              )}
              {origin === "ajoute" && (
                <button
                  type="button"
                  className="editor__icon editor__icon--danger"
                  onClick={() => retirer(song, `« ${song.title} » supprimé.`)}
                  title="Supprimer ce cantique"
                >
                  ×
                </button>
              )}
            </div>
          ))}

          {memoire && (
            <BandeauAnnulation
              libelle={memoire.libelle}
              onAnnuler={annulerRetrait}
              onMasquer={oublier}
            />
          )}
        </div>

        {/* Le stockage navigateur est la seule mémoire en phase 1 : l'export
            est la seule sauvegarde possible, et la reprise pour la phase 2. */}
        <div className="editor__actions">
          <button
            type="button"
            className="editor__secondary"
            onClick={exportSongs}
            disabled={songs.length === 0}
          >
            Exporter mes cantiques
          </button>
          <button
            type="button"
            className="editor__secondary"
            onClick={() => fileRef.current?.click()}
          >
            Importer
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Importer un export de cantiques"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importSongs(file);
              e.target.value = "";
            }}
          />
        </div>

        {/* Pas de rouge ici : le §7 le réserve à ce qui est réellement diffusé.
            L'alerte se marque par le contraste et la graisse. */}
        {songs.length > 0 && (
          <p className={`editor__sauvegarde${aJour ? "" : " editor__sauvegarde--alerte"}`}>
            {marque === null
              ? "Jamais exporté. Vos cantiques ne vivent que sur ce poste."
              : aJour
                ? `Exporté ${dateLisible(marque.date)}.`
                : `Modifications non exportées depuis ${dateLisible(marque.date)}.`}
          </p>
        )}
      </div>
    </section>
  );
}
