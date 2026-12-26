import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  labelForSlides,
  neighbourVerse,
  slideFromSource,
  versions,
  type BibleData,
} from "../bible/bible.ts";
import { loadBible, versionsDisponibles } from "../bible/load.ts";
import { Output } from "../shared/Output";
import "../shared/Output.css";
import type { OverlayAppearance } from "../shared/appearance.ts";
import type { ProjectionBackground, Ticker } from "../shared/settings.ts";
import { imageLocale } from "../shared/backgrounds.ts";
import { connectRelay, type Relay } from "../shared/relay.ts";
import { ALIVE_MS, createShowBus, loadPersistedState } from "../shared/showBus";
import {
  incrustationDiffuse,
  pourDiffusion,
  salleDiffuse,
} from "../shared/diffusion.ts";
import { ajouterLot } from "../images/lot.ts";
import { imageEnMemoire, reprendreImages } from "../images/memoire.ts";
import type { Item, ShowState, Slide, SlideKind } from "../types";
import { AppearancePanel } from "./AppearancePanel.tsx";
import { BibleBrowser } from "./BibleBrowser.tsx";
import { ImagesPanel } from "./ImagesPanel.tsx";
import { Raccourcis } from "./Raccourcis.tsx";
import { ScreenPicker } from "./ScreenPicker.tsx";
import { SearchBar } from "./SearchBar.tsx";
import { Horloge, Voyants } from "./Etat.tsx";
import { useAnnulation } from "./annulation.ts";
import { BandeauAnnulation } from "./Annulation.tsx";
import { SongEditor } from "./SongEditor.tsx";
import { loadSession, saveSession } from "./session.ts";
import { loadSongBook } from "../songs/songs.ts";
import type { Song, SongBook } from "../songs/types";
import { mergeSongBook } from "../songs/listing.ts";
import { loadUserSongs, saveUserSongs } from "../songs/userSongs.ts";
import "./ConsolePage.css";

interface FlatSlide {
  itemIndex: number;
  slideIndex: number;
  kind: SlideKind;
}

type TabId = "bible" | "cantiques" | "images" | "parametres";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "bible", label: "Bible" },
  { id: "cantiques", label: "Cantiques" },
  { id: "images", label: "Images" },
  { id: "parametres", label: "Paramètres" },
];

const GROUPES: Array<{ kind: SlideKind; titre: string }> = [
  { kind: "verset", titre: "Versets" },
  { kind: "cantique", titre: "Cantiques" },
  { kind: "image", titre: "Images" },
];

/**
 * La diapositive voisine dans le couloir. Rien de chargé — un lot vient d'être
 * importé sans être projeté — la flèche mène à la première, pas à la deuxième.
 */
function voisine(lane: FlatSlide[], state: ShowState, delta: 1 | -1) {
  if (state.slide === null) return delta === 1 ? lane[0] : undefined;
  const current = lane.findIndex(
    (f) => f.itemIndex === state.itemIndex && f.slideIndex === state.slideIndex,
  );
  return lane[(current === -1 ? 0 : current) + delta];
}

function flatten(items: Item[]): FlatSlide[] {
  const flat: FlatSlide[] = [];
  items.forEach((item, itemIndex) => {
    item.slides.forEach((_, slideIndex) => {
      flat.push({ itemIndex, slideIndex, kind: item.kind });
    });
  });
  return flat;
}

export function ConsolePage() {
  const busRef = useRef<ReturnType<typeof createShowBus> | null>(null);
  const relayRef = useRef<Relay | null>(null);
  // Le déroulé part vide à chaque nouvelle session, mais se retrouve intact
  // après un rechargement accidentel de la console (voir session.ts).
  const restored = useRef(loadSession()).current;
  const [items, setItems] = useState<Item[]>(restored?.items ?? []);
  const [state, setState] = useState<ShowState>(() => ({
    ...loadPersistedState(),
    slide: restored?.slide ?? null,
    salleVisible: restored?.salleVisible ?? false,
    incrustationVisible: restored?.incrustationVisible ?? false,
    itemIndex: restored?.itemIndex ?? 0,
    slideIndex: restored?.slideIndex ?? 0,
  }));
  // Tant que le disque n'a pas été relu, une image absente n'est pas perdue.
  const [imagesRelues, setImagesRelues] = useState(false);
  useEffect(() => {
    const ids = (restored?.items ?? []).flatMap((item) =>
      item.slides.flatMap((slide) => slide.image ?? []),
    );
    void reprendreImages(ids)
      .catch(() => {
        // Disque illisible : le déroulé signalera lui-même les images perdues.
      })
      .then(() => setImagesRelues(true));
  }, [restored]);

  // Trois onglets plutôt que des panneaux qui s'ouvrent et se ferment : les
  // outils occupent une place fixe, et l'opérateur sait toujours où regarder.
  const [tab, setTab] = useState<TabId>("bible");

  // Derniers battements reçus des deux sorties. Chacune s'annonce elle-même :
  // c'est le seul signal qui s'éteint vraiment quand la page disparaît.
  const [salleVueA, setSalleVueA] = useState<number | null>(null);
  const [overlayVuA, setOverlayVuA] = useState<number | null>(null);
  // Conservé avec le déroulé : un rechargement accidentel en plein culte ne
  // doit pas faire repartir le décompte à zéro. Il disparaît à la fermeture de
  // l'onglet, comme le reste de la session.
  const [debutCulte, setDebutCulte] = useState<number | null>(
    () => restored?.debutCulte ?? null,
  );
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Deux battements manqués valent pour une fenêtre fermée : un seul serait
  // trop nerveux, trois laisseraient le voyant allumé six secondes de trop.
  const recent = (vuA: number | null) =>
    vuA !== null && maintenant - vuA < ALIVE_MS * 2.5;
  const salleOuverte = recent(salleVueA);
  const incrustationBranchee = recent(overlayVuA);

  const [bundledSongs, setBundledSongs] = useState<SongBook | null>(null);
  const [songError, setSongError] = useState<string | null>(null);
  const [userSongs, setUserSongs] = useState<Song[]>([]);
  const [erreurChants, setErreurChants] = useState<string | null>(null);
  const chantsLus = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadSongBook().then(
      (loaded) => {
        if (!cancelled) setBundledSongs(loaded);
      },
      (error: unknown) => {
        if (cancelled) return;
        setSongError(
          error instanceof Error
            ? error.message
            : "Chargement du recueil impossible",
        );
      },
    );
    loadUserSongs().then(
      ({ songs, ecartes }) => {
        if (cancelled) return;
        chantsLus.current = true;
        setUserSongs(songs);
        if (ecartes > 0) {
          setErreurChants(
            ecartes === 1
              ? "Un cantique saisi est abîmé et n'est plus dans la liste. Une copie est mise de côté."
              : `${ecartes} cantiques saisis sont abîmés et ne sont plus dans la liste. Une copie est mise de côté.`,
          );
        }
      },
      () => {
        if (!cancelled) {
          setErreurChants(
            "Vos cantiques saisis n'ont pas pu être relus. Ils ne sont pas effacés : rechargez la régie.",
          );
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const songBook = useMemo(
    () => mergeSongBook(bundledSongs, userSongs),
    [bundledSongs, userSongs],
  );

  const updateUserSongs = useCallback((songs: Song[]) => {
    setUserSongs(songs);
    // Une liste qu'on n'a pas pu lire paraît vide : l'enregistrer avec le seul
    // chant qu'on vient de saisir effacerait tous les autres.
    const enregistrement = chantsLus.current
      ? saveUserSongs(songs)
      : Promise.reject(new Error("Cantiques non relus."));
    enregistrement.then(
      () => setErreurChants(null),
      () =>
        setErreurChants(
          "Cantiques non enregistrés : exportez-les avant de fermer la régie.",
        ),
    );
  }, []);

  // La version courante et le texte chargé appartiennent à la console : la
  // recherche et le navigateur de livres doivent désigner le même texte.
  const [versionId, setVersionId] = useState(versions[0].id);
  // Les versions sous droits ne sont pas livrées avec le code : seules celles
  // réellement installées sur cette machine sont proposées.
  const [versionsOffertes, setVersionsOffertes] = useState(versions);

  useEffect(() => {
    let cancelled = false;
    void versionsDisponibles().then((trouvees) => {
      if (!cancelled) setVersionsOffertes(trouvees);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [bible, setBible] = useState<BibleData | null>(null);
  const [bibleError, setBibleError] = useState<string | null>(null);
  const version =
    versionsOffertes.find((v) => v.id === versionId) ?? versions[0];

  useEffect(() => {
    let cancelled = false;
    setBible(null);
    setBibleError(null);
    loadBible(versionId).then(
      (loaded) => {
        if (!cancelled) setBible(loaded);
      },
      (error: unknown) => {
        if (cancelled) return;
        setBibleError(
          error instanceof Error
            ? error.message
            : "Chargement de la Bible impossible",
        );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [versionId]);

  const flatSlides = useMemo(() => flatten(items), [items]);

  /**
   * Les flèches ne franchissent pas la frontière entre versets et cantiques :
   * enchaîner sur la strophe 1 d'un chant parce qu'on lisait la fin d'un
   * passage serait une mauvaise surprise en direct. Chaque nature forme son
   * propre couloir de défilement.
   */
  const currentKind = items[state.itemIndex]?.kind;
  const lane = useMemo(
    () =>
      currentKind
        ? flatSlides.filter((f) => f.kind === currentKind)
        : flatSlides,
    [flatSlides, currentKind],
  );

  // Créé et fermé dans le même effet pour rester cohérent sous StrictMode
  // (mount → cleanup → remount en dev fermerait un canal encore référencé
  // par les effets ci-dessous si la création se faisait ailleurs).
  useEffect(() => {
    const bus = createShowBus();
    busRef.current = bus;
    return () => {
      bus.close();
      busRef.current = null;
    };
  }, []);

  // Second canal, vers la source Navigateur d'OBS : elle tourne dans un
  // Chromium distinct et ne reçoit pas le BroadcastChannel.
  useEffect(() => {
    const relay = connectRelay(null, (service) => {
      if (service.quoi === "battement") {
        const vuA = Date.now();
        if (service.sortie === "salle") setSalleVueA(vuA);
        else setOverlayVuA(vuA);
        return;
      }
      // Une salle distante réclame une image de fond : elle vit dans le
      // stockage de la régie qui l'a importée.
      //
      // On ne répond QUE si on l'a. Une première version répondait aussi par
      // la négative, pour que la salle cesse d'attendre — mais rien n'interdit
      // deux régies ouvertes en même temps, et mesuré en conditions réelles,
      // celle qui n'avait pas l'image répondait la première : son « je ne l'ai
      // pas » était pris pour la réponse, et l'image qui suivait d'une
      // milliseconde était jetée. La salle restait au noir sans rien dire.
      // Le silence est la bonne réponse : la salle se lasse d'elle-même.
      if (service.quoi === "image-demande") {
        void imageLocale(service.id).then((dataUrl) => {
          if (!dataUrl) return;
          relayRef.current?.sendService({
            quoi: "image-reponse",
            id: service.id,
            dataUrl,
          });
        });
      }
    });
    relayRef.current = relay;
    return () => {
      relay.close();
      relayRef.current = null;
    };
  }, []);

  // La console est la seule à écrire dans le canal (§4) — diffuse à chaque changement.
  const diffuse = useMemo(() => pourDiffusion(state), [state]);
  useEffect(() => {
    busRef.current?.postState(diffuse);
    relayRef.current?.send(diffuse);
  }, [diffuse]);

  // Le déroulé est sauvegardé avec la position : après un rechargement, la
  // régie doit revenir exactement où elle en était, pas seulement afficher la
  // bonne diapositive au-dessus d'une liste vide.
  useEffect(() => {
    saveSession({
      items,
      slide: state.slide,
      salleVisible: state.salleVisible,
      incrustationVisible: state.incrustationVisible,
      itemIndex: state.itemIndex,
      slideIndex: state.slideIndex,
      debutCulte,
    });
  }, [
    items,
    state.slide,
    state.salleVisible,
    state.incrustationVisible,
    state.itemIndex,
    state.slideIndex,
    debutCulte,
  ]);

  // Rejeu à l'ouverture : une fenêtre qui vient de s'ouvrir n'a rien reçu.
  useEffect(() => {
    const bus = busRef.current;
    if (!bus) return;
    return bus.onMessage((msg) => {
      if (msg.type === "hello") bus.postState(diffuse);
      if (msg.type === "alive") setSalleVueA(Date.now());
      if (msg.type === "image-demande") {
        // Même silence que sur le relais quand l'image n'est pas ici.
        void imageLocale(msg.id).then((dataUrl) => {
          if (dataUrl) busRef.current?.envoyerImage(msg.id, dataUrl);
        });
      }
    });
  }, [diffuse]);

  const goTo = useCallback(
    (itemIndex: number, slideIndex: number) => {
      const slide = items[itemIndex]?.slides[slideIndex];
      if (!slide) return;
      setState((s) => ({ ...s, slide, itemIndex, slideIndex }));
    },
    [items],
  );

  const step = useCallback(
    (delta: 1 | -1) => {
      const next = voisine(lane, state, delta);
      if (next) {
        goTo(next.itemIndex, next.slideIndex);
        return;
      }

      // Rien de préparé au-delà : si l'on est sur un verset, la lecture se
      // poursuit dans le texte. Projeter Jean 1.1 puis lire la suite à la
      // flèche est le geste attendu, sans repasser par la recherche.
      const source = state.slide?.source;
      if (!bible || !source) return;
      const target = neighbourVerse(bible, source, delta);
      if (!target) return;
      const slide = slideFromSource(bible, target, version);
      if (!slide) return;

      // La diapositive rejoint le passage courant, qui s'étend : le déroulé
      // garde ainsi la trace de ce qui a réellement été lu.
      setItems((previous) =>
        previous.map((item, i) => {
          if (i !== state.itemIndex) return item;
          const slides =
            delta === 1 ? [...item.slides, slide] : [slide, ...item.slides];
          return { ...item, slides, label: labelForSlides(slides, item.label) };
        }),
      );
      setState((s) => ({
        ...s,
        slide,
        slideIndex: delta === 1 ? s.slideIndex + 1 : 0,
      }));
    },
    [
      lane,
      state,
      goTo,
      bible,
      version,
    ],
  );

  // Deux écrans noirs plutôt qu'un : la salle et l'incrustation ne servent pas
  // le même public. On coupe le bandeau pendant que le prédicateur est à
  // l'image sans éteindre l'écran de la salle, et inversement.
  const toggleSalle = useCallback(() => {
    setState((s) => ({ ...s, salleVisible: !s.salleVisible }));
  }, []);

  const toggleIncrustation = useCallback(() => {
    setState((s) => ({ ...s, incrustationVisible: !s.incrustationVisible }));
  }, []);

  /**
   * Touche de panique : une mauvaise diapositive est partie, un nom s'affiche
   * par erreur. À cet instant on ne compose pas deux raccourcis.
   *
   * Ce n'est pas une inversion des deux drapeaux, qui donnerait n'importe quoi
   * quand les sorties sont dans des états différents : la première frappe
   * éteint toujours, la seconde rallume toujours. On ne doit pas avoir à se
   * rappeler l'état avant d'appuyer.
   */
  const toggleTout = useCallback(() => {
    setState((s) => {
      const quelqueChoseDiffuse = s.salleVisible || s.incrustationVisible;
      return {
        ...s,
        salleVisible: !quelqueChoseDiffuse,
        incrustationVisible: !quelqueChoseDiffuse,
      };
    });
  }, []);

  const setAppearance = useCallback((appearance: OverlayAppearance) => {
    setState((s) => ({ ...s, appearance }));
  }, []);

  const setBackground = useCallback((background: ProjectionBackground) => {
    setState((s) => ({ ...s, background }));
  }, []);

  const setTicker = useCallback((ticker: Ticker) => {
    setState((s) => ({ ...s, ticker }));
  }, []);

  const setTailleSalle = useCallback((tailleSalle: number) => {
    setState((s) => ({ ...s, tailleSalle }));
  }, []);

  const setVisAVis = useCallback((visAVis: boolean) => {
    setState((s) => ({ ...s, visAVis }));
  }, []);

  // Un passage trouvé part directement à l'antenne : c'est le geste attendu
  // quand le prédicateur annonce une référence en pleine prédication.
  const addItem = useCallback((item: Item) => {
    setItems((previous) => {
      const itemIndex = previous.length;
      setState((s) => ({
        ...s,
        slide: item.slides[0],
        salleVisible: true,
        incrustationVisible: true,
        itemIndex,
        slideIndex: 0,
      }));
      return [...previous, item];
    });
  }, []);

  const importerImages = useCallback((slides: Slide[]) => {
    const id = `images-${Date.now()}`;
    setItems((previous) => ajouterLot(previous, slides, id));
  }, []);

  // Rallume la salle seule : l'incrustation n'a rien à montrer d'une image, et
  // la rétablir ferait surgir le bandeau au verset suivant alors que
  // l'opérateur l'avait peut-être coupé.
  const projeterImage = useCallback(
    (itemIndex: number, slideIndex: number) => {
      goTo(itemIndex, slideIndex);
      setState((s) => ({ ...s, salleVisible: true }));
    },
    [goTo],
  );

  // Retirer un passage du déroulé est le seul geste de la régie qui défait un
  // ajout sans rien demander : on garde de quoi le remettre.
  const {
    memoire: passageRetire,
    memoriser: memoriserRetrait,
    oublier: oublierRetrait,
  } = useAnnulation<{ item: Item; index: number }>();

  const removeItem = useCallback(
    (itemIndex: number) => {
      setItems((previous) => {
        const retire = previous[itemIndex];
        if (retire) {
          memoriserRetrait(
            { item: retire, index: itemIndex },
            `« ${retire.label} » retiré du déroulé.`,
          );
        }
        return previous.filter((_, i) => i !== itemIndex);
      });
      setState((s) =>
        s.itemIndex === itemIndex
          ? {
              ...s,
              slide: null,
              salleVisible: false,
              incrustationVisible: false,
              itemIndex: 0,
              slideIndex: 0,
            }
          : s.itemIndex > itemIndex
            ? { ...s, itemIndex: s.itemIndex - 1 }
            : s,
      );
    },
    [memoriserRetrait],
  );

  /**
   * Remet le passage à sa place, sans toucher à ce qui est diffusé : annuler
   * un retrait ne doit pas renvoyer quelque chose à l'antenne. L'index courant
   * est décalé pour continuer à désigner la même diapositive, et seulement
   * quand une diapositive est effectivement chargée.
   */
  const annulerRetrait = useCallback(() => {
    if (!passageRetire) return;
    const { item, index } = passageRetire.valeur;
    setItems((previous) => {
      const copie = [...previous];
      copie.splice(Math.min(index, copie.length), 0, item);
      return copie;
    });
    setState((s) =>
      s.slide !== null && index <= s.itemIndex
        ? { ...s, itemIndex: s.itemIndex + 1 }
        : s,
    );
    oublierRetrait();
  }, [passageRetire, oublierRetrait]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // La cible d'un événement clavier n'est pas toujours un élément : une
      // exception ici tuerait le défilement pour le reste du culte.
      const target = e.target instanceof Element ? e.target : null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
        return;

      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        step(1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        step(-1);
      } else if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        // Le test porte sur la touche Maj, pas sur la casse : un verrouillage
        // majuscule donne « B » sans que l'opérateur ait voulu tout couper.
        if (e.shiftKey) toggleTout();
        else toggleSalle();
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        toggleIncrustation();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step, toggleSalle, toggleIncrustation, toggleTout]);

  const diffuseQuelquePart = state.salleVisible || state.incrustationVisible;

  // « À l'antenne » dès qu'une sortie diffuse : couper la salle seule ne met
  // pas le culte à l'arrêt, le direct continue.
  // Une sortie allumée ne diffuse que si une diapositive l'habite : c'est la
  // condition du rouge tally, réservé par le §7 à ce qui sort vraiment.
  const salleAntenne = salleDiffuse(diffuse);
  const incrustationAntenne = incrustationDiffuse(diffuse);
  const isLive = salleAntenne || incrustationAntenne;

  // Le culte commence au premier verset réellement projeté, pas à l'ouverture
  // de la régie : on la lance souvent bien avant.
  useEffect(() => {
    if (isLive) setDebutCulte((debut) => debut ?? Date.now());
  }, [isLive]);

  // Ce qui viendra à la prochaine flèche — jamais diffusé, la console seule
  // l'affiche. Calculé comme le fait step() : d'abord le déroulé, puis la
  // suite du texte, sinon rien.
  const nextSlide = useMemo(() => {
    const following = voisine(lane, state, 1);
    if (following) {
      return items[following.itemIndex]?.slides[following.slideIndex] ?? null;
    }
    const source = state.slide?.source;
    if (!bible || !source) return null;
    const target = neighbourVerse(bible, source, 1);
    return target ? slideFromSource(bible, target, version) : null;
  }, [
    lane,
    items,
    state,
    bible,
    version,
  ]);

  return (
    /*
      Trois colonnes qui remplissent la fenêtre, et rien qui flotte : le
      déroulé, la bibliothèque, et la colonne de sortie. Les onglets étaient
      relégués sous les aperçus, si bien que le contenu le plus riche de
      l'application — la Bible et les 146 cantiques — occupait la moitié
      basse et semblait secondaire.
    */
    <div className="console">
      {/*
        Un élément ne peut pas répondre à sa propre requête de conteneur : la
        grille vit donc dans un enfant, et .console ne sert qu'à mesurer.
      */}
      <div className="console__app">
        {/* Barre de tête : la recherche reste le geste le plus fréquent (§11),
          elle occupe donc la colonne centrale sur toute sa largeur. */}
        <header className="console__top">
          <div className="brand">
            {/* Inline, et non en background-image : une SVG chargée comme image
              ne voit pas le currentColor de la page, et le cadre resterait
              noir. Le point garde l'ambre de la marque — le rouge ferait
              croire que quelque chose part à l'antenne. */}
            <svg
              className="brand__logo"
              viewBox="0 0 32 32"
              aria-hidden="true"
              focusable="false"
            >
              <rect
                x="3.5"
                y="7.5"
                width="25"
                height="17"
                rx="1.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <circle cx="21.5" cy="18" r="3.5" fill="var(--beam)" />
            </svg>
            <span
              className={`brand__dot${isLive ? " brand__dot--live" : ""}`}
              title={isLive ? "À l'antenne" : "Écran noir"}
            />
            <span className="brand__name">Projecteur</span>
            {/* La colonne fait 208 px : logo, pastille, nom et mention n'y
              tiennent pas. La pastille porte l'information, et l'étiquette
              « À l'antenne » de l'aperçu la répète en clair. Le texte reste
              pour les lecteurs d'écran, qui ne voient pas la couleur. */}
            <span className="brand__state">
              {isLive ? "À l'antenne" : "Écran noir"}
            </span>
          </div>

          <SearchBar
            onSubmit={addItem}
            versionId={versionId}
            onVersionChange={setVersionId}
            versionsOffertes={versionsOffertes}
            bible={bible}
            bibleError={bibleError}
            songBook={songBook}
            songError={erreurChants ?? songError}
          />

          <div className="meta">
            <Horloge
              debutCulte={debutCulte}
              maintenant={maintenant}
              onResetCulte={() => setDebutCulte(Date.now())}
            />
          </div>
        </header>

        <aside className="rundown">
          <h2 className="rundown__title">Déroulé</h2>
          {items.length === 0 && (
            <p className="rundown__empty">
              Tapez une référence ou un titre de cantique ci-dessus.
            </p>
          )}

          {/* Deux sections distinctes : les flèches restant dans une seule
            nature, la liste doit montrer où passe le défilement. */}
          {GROUPES.map(({ kind, titre }) => {
            const group = items
              .map((item, itemIndex) => ({ item, itemIndex }))
              .filter(({ item }) => item.kind === kind);
            if (group.length === 0) return null;

            return (
              <section
                key={kind}
                className={`rundown-group rundown-group--${kind}`}
              >
                <h3 className="rundown-group__title">
                  {titre}
                </h3>
                {group.map(({ item, itemIndex }) => (
                  <div key={item.id} className="rundown-item">
                    <div className="rundown-item__header">
                      <span className="rundown-item__label">{item.label}</span>
                      {/* Position dans le passage : compter les lignes du
                        regard pendant un culte est une charge inutile. */}
                      {state.slide !== null &&
                        itemIndex === state.itemIndex &&
                        item.slides.length > 1 && (
                          <span className="rundown-item__count">
                            {state.slideIndex + 1} / {item.slides.length}
                          </span>
                        )}
                      <button
                        type="button"
                        className="rundown-item__remove"
                        onClick={() => removeItem(itemIndex)}
                        title="Retirer du déroulé"
                        aria-label={`Retirer ${item.label}`}
                      >
                        ×
                      </button>
                    </div>
                    {/* Le disque a pu refuser une image, ou l'avoir perdue : le
                      dire avant que l'opérateur ne projette du noir. */}
                    {imagesRelues && item.slides.some(
                      ({ image }) => image && !imageEnMemoire(image),
                    ) && (
                      <p className="rundown-item__perdu">
                        Images perdues : réimportez les mêmes fichiers.
                      </p>
                    )}
                    {state.slide !== null &&
                      itemIndex === state.itemIndex &&
                      item.slides.length > 1 && (
                        <div
                          className="rundown-item__progress"
                          role="progressbar"
                          aria-valuenow={state.slideIndex + 1}
                          aria-valuemin={1}
                          aria-valuemax={item.slides.length}
                        >
                          <div
                            className="rundown-item__progress-fill"
                            style={{
                              width: `${((state.slideIndex + 1) / item.slides.length) * 100}%`,
                            }}
                          />
                        </div>
                      )}
                    <ul className="rundown-item__slides">
                      {item.slides.map((slide, slideIndex) => {
                        const active =
                          state.slide !== null &&
                          itemIndex === state.itemIndex &&
                          slideIndex === state.slideIndex;
                        // Sélectionnée et réellement diffusée sont deux choses
                        // distinctes : à l'écran noir, la diapositive reste
                        // sélectionnée mais plus rien ne part.
                        const live = active && isLive;
                        return (
                          <li key={slideIndex}>
                            <button
                              type="button"
                              className={`slide-button${active ? " slide-button--active" : ""}${live ? " slide-button--live" : ""}`}
                              onClick={() => goTo(itemIndex, slideIndex)}
                            >
                              {slide.reference}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </section>
            );
          })}

          {passageRetire && (
            <BandeauAnnulation
              libelle={passageRetire.libelle}
              onAnnuler={annulerRetrait}
              onMasquer={oublierRetrait}
            />
          )}
        </aside>

        {/* La bibliothèque occupe le centre et toute la hauteur : c'est le
          contenu dans lequel on cherche, pas un tiroir. */}
        <section className="lib">
          <div className="lib__bar" role="tablist">
            {TABS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={tab === entry.id}
                className={`tab${tab === entry.id ? " tab--on" : ""}`}
                onClick={() => setTab(entry.id)}
              >
                {entry.label}
              </button>
            ))}
          </div>

          <div className="lib__panel" role="tabpanel">
            {tab === "bible" && (
              <BibleBrowser
                data={bible}
                version={version}
                courant={state.slide?.source}
                onSubmit={addItem}
              />
            )}
            {tab === "cantiques" && (
              <SongEditor
                songs={userSongs}
                bundled={bundledSongs}
                onSave={updateUserSongs}
              />
            )}
            {tab === "images" && (
              <ImagesPanel
                items={items}
                courante={state.slide ? state : null}
                antenne={salleAntenne}
                onImport={importerImages}
                onProjeter={projeterImage}
              />
            )}
            {tab === "parametres" && (
              <AppearancePanel
                state={diffuse}
                onChange={setAppearance}
                onBackground={setBackground}
                onTicker={setTicker}
                onTailleSalle={setTailleSalle}
                onVisAVis={setVisAVis}
              />
            )}
          </div>
        </section>

        {/* Colonne de sortie : ce qui part, ce qui vient, et de quoi couper. */}
        <div className="stage">
          <div className="stage__air">
            <div className="screen__label">
              <span
                className={`screen__dot${isLive ? " screen__dot--live" : ""}`}
              />
              À l'antenne
              {state.slide && (
                <span className="screen__ref">{state.slide.reference}</span>
              )}
            </div>
            {/* Le cadre rouge suit l'antenne : il reste gris quand rien ne part,
              sans quoi le rouge cesserait de vouloir dire « ça diffuse ». */}
            <div className={`air${isLive ? " air--live" : ""}`}>
              <div className="glass">
                <Output state={diffuse} />
              </div>
            </div>
          </div>

          {/* Écran de contrôle : montre la diapositive suivante sans jamais
            la diffuser. Aucun message n'est posté depuis ici. */}
          <div className="duo">
            <div className="duo__next">
              <div className="screen__label">
                Suivant
                {nextSlide && (
                  <span className="screen__ref">{nextSlide.reference}</span>
                )}
              </div>
              <div className="next">
                <div className="glass">
                  {nextSlide ? (
                    <Output
                      state={pourDiffusion({
                        ...state,
                        slide: nextSlide,
                        salleVisible: true,
                      })}
                    />
                  ) : (
                    <p className="screen__empty">Fin du déroulé</p>
                  )}
                </div>
              </div>
            </div>

            <div className="commands">
              {/* Voyant d'abord, nom ensuite, action en petit : c'est l'état
                qu'on cherche en plein culte, pas la commande. Le libellé
                basculait d'« Écran noir » à « Rétablir » sans rien allumer,
                si bien qu'il fallait lire le bouton pour savoir ce qui
                sortait. */}
              <button
                type="button"
                className={`command command--sortie${
                  state.salleVisible ? " command--on" : ""
                }`}
                onClick={toggleSalle}
                aria-pressed={state.salleVisible}
                title={
                  state.salleVisible
                    ? "Couper l'écran de la salle"
                    : "Rétablir l'écran de la salle"
                }
              >
                <span
                  className={`command__lampe${
                    salleAntenne ? " command__lampe--antenne" : ""
                  }`}
                />
                <span className="command__nom">
                  Salle
                  <small>
                    {salleAntenne
                      ? "À l'antenne · couper"
                      : state.salleVisible
                        ? "Prêt, rien à montrer · couper"
                        : "Coupé · rétablir"}
                  </small>
                </span>
                <kbd>B</kbd>
              </button>
              <button
                type="button"
                className={`command command--sortie${
                  state.incrustationVisible ? " command--on" : ""
                }`}
                onClick={toggleIncrustation}
                aria-pressed={state.incrustationVisible}
                title={
                  state.incrustationVisible
                    ? "Couper l'incrustation OBS"
                    : "Rétablir l'incrustation OBS"
                }
              >
                <span
                  className={`command__lampe${
                    incrustationAntenne ? " command__lampe--antenne" : ""
                  }`}
                />
                <span className="command__nom">
                  Incrustation
                  <small>
                    {incrustationAntenne
                      ? "À l'antenne · couper"
                      : state.incrustationVisible
                        ? "Prêt, rien à montrer · couper"
                        : "Coupé · rétablir"}
                  </small>
                </span>
                <kbd>N</kbd>
              </button>
            </div>
          </div>

          <div className="stage__bas">
            <button
              type="button"
              className={`command command--tout${diffuseQuelquePart ? "" : " command--armed"}`}
              onClick={toggleTout}
            >
              {diffuseQuelquePart ? "Tout couper" : "Tout rétablir"}
              <kbd>Maj+B</kbd>
            </button>

            <div className="foot">
              <Voyants
                salleOuverte={salleOuverte}
                incrustationBranchee={incrustationBranchee}
                version={version}
              />
              <ScreenPicker />
              <Raccourcis />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
