# Projecteur — dossier de reprise

À coller tel quel dans une session neuve. Il contient tout ce qu'il faut pour
travailler sur le projet sans rien demander.

---

## 1. Ce qu'est l'application

**Projecteur** est la régie de projection du culte dominical de l'assemblée
CMR, à l'Université Laval (Québec). Un opérateur, seul derrière un ordinateur
portable, envoie des versets bibliques et des cantiques :

- sur le **vidéoprojecteur de la salle**, en plein écran ;
- dans **OBS Studio**, sous forme d'un bandeau incrusté sur l'image de la
  caméra, pour la diffusion en ligne.

Le cahier des charges fondateur est `ReadMe.pdf`, à la racine du dépôt,
découpé en paragraphes §1 à §15. **Il n'est jamais modifié** ; on s'y réfère
par son numéro de paragraphe.

Deux contraintes d'usage commandent tout le reste :

- **C'est du direct.** Une erreur est vue par l'assemblée et par les
  spectateurs en ligne. Pas de boîte de dialogue, pas de confirmation sur le
  geste courant, mais tout doit se défaire.
- **La salle est sombre et l'opérateur est debout.** Les textes de la régie se
  lisent de loin, et rien d'important ne se signale par la couleur seule.

## 2. Où vit le code

```
C:\dev\projecteur
```

**Jamais ailleurs.** Ni dans un dossier OneDrive, ni dans iCloud : la
synchronisation en arrière-plan corrompt `node_modules` et le cache de Vite.
Une session peut s'ouvrir sur `C:\Users\othni\OneDrive\Bureau\Projets\
Projecteur` — ce n'est pas le projet. Toujours des chemins absolus vers
`C:/dev/projecteur`.

Dépôt : `https://github.com/Othni07/PHOS.git`, branche `main`, **public**.

```powershell
cd C:\dev\projecteur; npm ci; npm run dev
```

`npm ci` et non `npm install` : les binaires de plateforme de Vite se
désalignent autrement. Un raccourci `npm run reinstall` fait la même chose.

| Commande         | Effet                                       |
| ---------------- | ------------------------------------------- |
| `npm run dev`    | serveur Vite sur `5173`, avec le relais OBS |
| `npm test`       | `node --test`, 78 tests                     |
| `npx tsc -b`     | vérification des types                      |
| `npx oxlint src` | analyse statique                            |
| `npm run build`  | `tsc -b` puis `vite build`                  |

Les trois contrôles — types, lint, tests — doivent passer avant tout commit.

## 3. Architecture

Vite 8, React 19, TypeScript. **Build multi-pages, sans routeur client** :
trois fichiers HTML à la racine, trois points d'entrée.

| Page         | Fichier HTML      | Entrée                    | Rôle                       |
| ------------ | ----------------- | ------------------------- | -------------------------- |
| Régie        | `index.html`      | `src/console/main.tsx`    | le poste de l'opérateur    |
| Salle        | `projection.html` | `src/projection/main.tsx` | le vidéoprojecteur         |
| Incrustation | `overlay.html`    | `src/overlay/main.tsx`    | la source Navigateur d'OBS |

Deux canaux de synchronisation :

- `createShowBus()` — `BroadcastChannel("projecteur")`, entre onglets d'un
  même navigateur. Voir `src/shared/showBus.ts`.
- `connectRelay()` — WebSocket sur `/obs`, servi par un greffon Vite,
  `scripts/obs-relay.ts`. Permet à l'incrustation de tourner sur une autre
  machine qu'OBS.

Les trois pages empruntent les deux canaux. La salle et l'incrustation
peuvent donc tourner sur une autre machine que la régie, et chacune signale sa
présence par un battement portant sa `sortie` — voir `src/shared/battement.ts`
et la note sur le marqueur légataire, qui ne peut pas être renommé.

### Le point le plus inhabituel : les unités de conteneur

Toute la mise en page projetée est exprimée en `cqw` / `cqh` — pourcentages de
la boîte englobante, et non pixels. Conséquence : **la vignette d'aperçu de la
régie est une miniature exacte de ce que voit l'assemblée**, au pixel de
proportion près. `Output` pose son propre `container-type: size`.

C'est aussi ce qui rend fiable l'ajustement automatique de la taille
(`src/shared/ajustement.ts`) : la réduction porte sur un multiplicateur
appliqué à des unités de conteneur, pas sur des pixels. Mesuré sur le même
texte, le facteur vaut 0,866 dans la fenêtre de projection et 0,862 dans la
vignette — moins d'un demi-pour-cent d'écart.

### Modèle de données

`src/types.ts` et `src/songs/types.ts`. L'essentiel :

```ts
ShowState {
  slide: Slide | null;
  salleVisible: boolean;          // écran noir de la salle
  incrustationVisible: boolean;   // écran noir de l'incrustation, indépendant
  itemIndex, slideIndex: number;
  appearance: OverlayAppearance;  // porté par l'état, pour être rejoué
  background: ProjectionBackground; // salle uniquement
  ticker: Ticker;
}
```

Un cantique est **toujours** une suite de parties structurées
(`strophe | refrain | pont | final`), jamais un bloc de texte : c'est ce qui
permet de projeter partie par partie et de réordonner à la volée.

Persistance : le déroulé en `sessionStorage` (survit au rechargement, meurt à
la fermeture) ; les réglages en `localStorage`.

## 4. Les règles qu'on n'enfreint pas

Elles ont chacune coûté un incident ou une décision explicite du responsable.

1. **L'incrustation OBS ne reçoit jamais de couleur ni d'image de fond.** Cela
   masquerait la caméra (§7). Un fond de salle, un `color-scheme`, un
   `background` hérité : tout ce qui touche `overlay.html`, `OverlayPage` ou
   `OverlayBand` se vérifie en composant la page au-dessus d'un vert vif.
2. **On ne modifie pas l'incrustation sans l'accord explicite du
   responsable.** Instruction donnée après deux modifications de ma propre
   initiative. Cela vaut aussi pour les feuilles partagées : `theme.css` est
   lue par les trois pages.
3. **Le rouge tally (`--tally`, `#c8483c`) est réservé à ce qui est réellement
   diffusé** (§7). Jamais pour une alerte, une erreur ou un onglet actif. Les
   alertes sont en ambre (`--alerte`).
4. **Seules les versions bibliques du domaine public sont versionnées** :
   Segond 1910 et Darby. Les six autres (S21, NEG79, Semeur, NBS, BFC, NFC)
   vivent sur la machine, écartées par `.gitignore`. **Ne jamais les pousser.**
5. **Les 146 cantiques du CMR sont diffusables** — autorisation du responsable.
   Cette autorisation ne s'étend **ni** aux traductions bibliques **ni** à un
   chant trouvé ailleurs. Le second recueil `cantiques-ajouts.json` est hors
   du dépôt pour cette raison.
6. **Aucune ressource réseau.** L'application doit démarrer hors ligne : pas
   de CDN, pas de police distante. La police Atkinson Hyperlegible Next est
   dans `public/fonts/`, avec sa licence OFL.
7. **Pas de confirmation sur le geste courant, mais tout se défait.**
   « Êtes-vous sûr ? » met du frottement sur le cas fréquent pour protéger le
   cas rare. On garde donc un bandeau d'annulation, qui n'expire pas.

## 5. Conventions du dépôt

**Tout est en français** : interface, noms de classes CSS, noms de
composants (`Etat`, `Horloge`, `Voyants`), commentaires, messages de commit.

**Les commentaires disent pourquoi, jamais quoi.** Le dépôt n'a pas un seul
`// incrémente le compteur`. Il a, en revanche :

```css
/* Chiffres tabulaires sur la régie SEULE, pas sur body : l'overlay partage
   cette feuille et on ne le modifie pas. */
```

Un commentaire qui explique une contrainte ou un échec passé a sa place ; un
commentaire qui paraphrase la ligne suivante est du bruit à supprimer.

**Les messages de commit** suivent la même règle : une ligne de sujet à
l'impératif, puis le raisonnement — ce qui n'allait pas, pourquoi cette
solution-là, ce qui a été mesuré. Exemple du dépôt :

> Passe la régie à la grille de la direction B
>
> Les onglets Bible, Cantiques et Paramètres étaient relégués sous les deux
> aperçus : le contenu dans lequel on cherche occupait la moitié basse et
> semblait accessoire. […]
>
> À 960 × 640, la barre d'onglets tombait 54 px sous le bord de la fenêtre.
> Elle est maintenant en tête de la bibliothèque, et plus rien ne sort du
> cadre à aucune des cinq tailles éprouvées.

Terminer par :

```
Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

**Les décisions se consignent** dans `DECISIONS.md`, y compris celles qui ont
été écartées et pourquoi. C'est ce fichier qui évite de refaire trois fois le
même débat.

## 6. Le système visuel

Jetons dans `src/shared/theme.css`. Ne pas écrire de couleur en dur.

| Jeton            | Valeur    | Emploi                           |
| ---------------- | --------- | -------------------------------- |
| `--ink`          | `#14161c` | fond général                     |
| `--panel`        | `#191c23` | panneaux                         |
| `--raised`       | `#232731` | champs, surfaces actives         |
| `--hairline`     | `#2a2e39` | séparateurs                      |
| `--control-line` | `#6a7282` | bordures de contrôles            |
| `--parchment`    | `#e6e1d6` | texte principal, bouton primaire |
| `--slate`        | `#9ba3b0` | texte secondaire                 |
| `--indice`       | `#8a92a1` | indices                          |
| `--tally`        | `#c8483c` | **à l'antenne, et rien d'autre** |
| `--alerte`       | `#e8a33d` | alertes, actions destructrices   |
| `--beam`         | `#f2c265` | le point du logo                 |
| `--screen`       | `#000000` | l'écran lui-même                 |

Échelle de texte : `--t-label` 12, `--t-body` 14, `--t-action` 16,
`--t-titre` 20, `--t-horloge` 34. Rien en dessous de 12 px : à 11, les
étiquettes en capitales espacées n'étaient plus lisibles de loin.

Rayons : `--radius` 10 px sur les grandes surfaces, `--radius-lg` 14, 6 px sur
les petits contrôles.

Empilement : quatre paliers nommés, `--z-contenu`, `--z-collant`,
`--z-flottant`, `--z-recherche`. Un menu qui passe derrière un panneau un
dimanche matin est une panne, pas un détail.

Un seul ancien nom subsiste : `--tally-red`, parce que ses deux derniers
appels sont dans `OverlayBand.css`, qu'on ne touche pas sans accord (règle 2).

### Deux conteneurs de requêtes

La régie n'utilise **pas** de `@media` : la fenêtre ne dit rien d'utile sur la
place dont dispose un panneau.

```css
.console {
  container: console / size;
} /* la régie entière */
.lib__panel {
  container: panneau / inline-size;
} /* un volet */
```

**Piège coûteux, rencontré deux fois** : un élément ne répond pas à sa propre
requête de conteneur. La grille doit vivre dans un **enfant** du conteneur —
d'où `.console` (conteneur) et `.console__app` (grille).

Ruptures en place :

| Requête                       | Effet                                        |
| ----------------------------- | -------------------------------------------- |
| `console (max-width: 1366px)` | colonnes 200 / 1fr / 456                     |
| `console (max-height: 760px)` | l'aperçu d'antenne se borne à la hauteur     |
| `console (max-width: 1100px)` | colonnes 150 / 1fr / 340, « Suivant » masqué |
| `panneau (max-width: 620px)`  | Bible à 160/140/1fr, éditeur sur une colonne |
| `panneau (max-width: 600px)`  | Paramètres sur une colonne                   |
| `panneau (max-width: 480px)`  | Bible à 150/104/1fr                          |

## 7. Pièges déjà payés — ne pas les repayer

**Le cache de Vite après un renommage de fichier.** Un `git mv` d'un composant
laisse Vite servir l'ancienne feuille, ou aucune. Symptôme : la page s'affiche
sans styles, et `getComputedStyle('.console').display` vaut `block`. Un simple
rechargement ne suffit pas.

```powershell
# arrêter le serveur, puis :
Remove-Item -Recurse -Force node_modules\.vite; npm run dev
```

**Les transitions figées dans un volet masqué.** Quand le volet d'aperçu du
navigateur n'est pas affiché, la page ne peint pas, et une propriété en
transition reste à sa valeur de départ. On lit alors un rouge là où le calcul
donne du gris. Avant toute mesure de couleur, neutraliser :

```js
const st = document.createElement("style");
st.textContent =
  ".air, .command__lampe, .brand__dot { transition: none !important }";
document.head.appendChild(st);
```

**`aspect-ratio` dans une grille à colonnes en `fr`.** La rangée se calcule
avant que la colonne ne soit arrêtée : elle vaut 2 px pour un bloc de 175, qui
déborde alors par-dessus ce qui suit. Passer le bloc en flex, où la largeur
est arrêtée avant la hauteur.

**Une SVG chargée en `background-image` ne voit pas `currentColor`.** Le logo
doit être en ligne dans le JSX.

**`font-variant-numeric` sur `body`** atteint l'incrustation, qui partage
`theme.css`. Le poser sur `.console`.

**Les règles `@media` héritées.** L'éditeur de cantiques avait un repli sur
`max-width: 900px` qui ne s'est jamais déclenché au moment utile : à 960 px de
fenêtre, la colonne centrale n'en faisait déjà plus que 447. Toute règle
d'adaptation d'un panneau se pose sur `panneau`.

## 8. Comment vérifier son travail

Le dépôt n'a pas de tests de rendu. La vérification se fait au navigateur, et
**elle se mesure** — une capture d'écran ne prouve pas qu'un élément tient
dans son cadre.

Le contrôle qui a trouvé les quatre derniers défauts :

```js
// vrai défilement latéral, en écartant les troncatures voulues
[...panneau.querySelectorAll("*")].filter((e) => {
  if (e.scrollWidth <= e.clientWidth + 1) return false;
  const ox = getComputedStyle(e).overflowX;
  if (ox === "auto" || ox === "scroll") return true;
  return ox === "hidden" && getComputedStyle(e).textOverflow !== "ellipsis";
});
```

Tailles à éprouver, sur les trois onglets : **1440 × 900, 1280 × 720,
1100 × 700, 960 × 640**. La dernière est la plus dure et c'est celle qui a
révélé les trois défauts de panneaux.

Pour l'incrustation, composer `/overlay` dans un cadre au-dessus d'un vert vif
et vérifier que le vert passe entièrement au travers.

## 9. État au 15 décembre 2026

Fonctionne et sert en production : recherche par référence ou par titre,
parcours livre → chapitre → versets, déroulé réordonnable, 146 cantiques,
collage d'un chant entier, deux écrans noirs indépendants, ajustement
automatique de la taille, bandeau défilant, fond de salle, choix de l'écran de
projection (vérifié sur un vrai second écran le 26 octobre 2026), incrustation
OBS avec apparence réglable.

La refonte visuelle de la régie a été menée en trois étapes, les 13 et 15
décembre 2026, d'après une direction livrée par Claude Design
(`design/CSS-CONSOLE.md`, maquettes dans `design/maquettes/`) :

| Commit    | Étape                                  |
| --------- | -------------------------------------- |
| `d372c49` | jetons, police, logo, favicon          |
| `b8bd8e3` | la grille à trois colonnes de la régie |
| `5b79d58` | l'intérieur des trois panneaux         |

## 10. Reste à faire

Estimations pour un agent travaillant de bout en bout : conception, écriture,
vérification au navigateur, commit.

### Décidé, prêt à engager

|                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Durée |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| **Relais pour la page de projection.** `ProjectionPage` n'écoute que le `BroadcastChannel`. Lui ajouter `connectRelay()` comme `OverlayPage` le fait déjà, pour que la salle puisse tourner sur une autre machine.                                                                                                                                                                                                                                                      | 1 h   |
| **Import PowerPoint, voie A.** Export en images depuis PowerPoint, import du lot, une diapositive par fichier. En mémoire le temps d'un culte, pas en `localStorage` (plafond 5 Mo, dont 3,5 déjà pris par les fonds de salle). Le rendu natif du `.pptx` a été écarté : restituer fidèlement polices, dispositions et graphiques revient à réimplémenter PowerPoint. À trancher en chemin : réserver ces diapositives à la salle, une image pleine masquant la caméra. | 6 h   |

### Décidé mais parqué

|                                                                                                                                                                                                                                                                                                                                                                             | Durée |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| **Vis-à-vis bilingue.** Deux colonnes en salle, champ `traduction` optionnel sur `SongPart` et `Slide`, réglage éteint par défaut, activé seulement quand la diapositive porte réellement une traduction. L'overlay n'est pas concerné. Un essai à coût nul — les deux textes dans la même partie, séparés par une ligne vide — a montré que l'empilé tient une conférence. | 11 h  |

### Phase 2 — l'application installable

|                                                                                                                                     | Durée   |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------- |
| **Enveloppe Tauri**, exécutable Windows et macOS                                                                                    | 12 h    |
| **Serveur overlay embarqué**, en remplacement du relais qui vit dans le serveur de développement et disparaît en fichiers statiques | 8 h     |
| **SQLite** à la place de `localStorage`                                                                                             | 10 h    |
| **Bug §8, fenêtre blanche** — durée la plus incertaine, elle ne se saura qu'en ouvrant                                              | 2 à 8 h |

### Bloqué sur l'accord du responsable

|                                                               | Durée |
| ------------------------------------------------------------- | ----- |
| **`OverlayBand` et le dernier alias `--tally-red`.** Règle 2. | 1 h   |

### Ce qu'un agent ne peut pas finir seul

- **Les refrains des 146 cantiques** (4 h). Le document Word source ne les
  marquait pas. Une détection automatique — un bloc qui revient à l'identique
  dans un même chant — couvre la majorité des cas, mais rate un refrain qui ne
  revient qu'une fois ou qui varie. La validation demande une oreille qui
  connaît le recueil.
- **Tenir un culte complet.** La seule épreuve qui compte.
- **L'essai du collage sur de vraies pages web.**
- **La promotion de chants vers `cantiques-ajouts.json`**, décision de contenu
  sur un fichier hors dépôt.

## 11. Documents à lire dans le dépôt

| Fichier                    | Contenu                                                        |
| -------------------------- | -------------------------------------------------------------- |
| `ReadMe.pdf`               | le cahier des charges fondateur, §1 à §15, jamais modifié      |
| `README.md`                | démarrage, usage en régie, raccourcis, limites connues         |
| `DECISIONS.md`             | toutes les décisions et leur raison, y compris celles écartées |
| `design/CSS-CONSOLE.md`    | la direction visuelle livrée par Claude Design                 |
| `design/BRIEF-MAQUETTE.md` | le brief qui l'a produite                                      |
| `public/data/SOURCES.md`   | provenance et droits des versions bibliques                    |
| `public/data/CANTIQUES.md` | provenance du recueil et procédure d'ajout                     |

## 12. Comment travailler

Le responsable attend un travail livré, pas un travail proposé : on écrit, on
vérifie au navigateur, on mesure, on commit, on pousse, et **on rapporte ce
qui a été mesuré, y compris ses propres erreurs**. Un défaut découvert en
chemin se corrige et se cite dans le compte rendu.

Il demande en revanche d'être consulté avant tout ce qui touche
l'incrustation OBS, et avant d'engager une des lignes parquées du §10.
