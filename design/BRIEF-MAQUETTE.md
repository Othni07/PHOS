# Brief de design — Projecteur

> À envoyer à Claude Design. Joindre les trois captures de `design/captures/`.
> La section « Ce que je n'aime pas » est à compléter avant l'envoi.

---

Tu dessines la maquette d'une application existante et fonctionnelle. Le code
marche ; c'est l'apparence qui doit être reprise. Je te donne le contexte réel,
les contraintes qui ne se négocient pas, l'inventaire complet des écrans, et ce
que j'attends en retour. Lis tout avant de commencer : plusieurs contraintes
sont invisibles sur les captures et irrattrapables si on les rate.

## 1. Ce qu'est l'application

**Projecteur** est une régie de projection pour le culte dominical de
l'assemblée CMR, à l'Université Laval (Québec). Elle projette des **versets
bibliques** et des **cantiques**, et sert **deux publics en même temps** :

- **la salle**, par un vidéoprojecteur, en plein écran 16:9 ;
- **les spectateurs en ligne**, par une **incrustation transparente** envoyée à
  OBS Studio, superposée à l'image de la caméra.

L'interface est en **français**. Elle tourne en local, dans un navigateur
(Chrome), sans aucun accès réseau.

### Qui s'en sert

Un **bénévole**, pas un technicien. Il peut changer d'un dimanche à l'autre.
Il opère **en direct, dans une salle sombre**, parfois debout, souvent pendant
que le prédicateur annonce une référence à voix haute et attend qu'elle
apparaisse. Une erreur se voit immédiatement par trois cents personnes.

Trois conséquences pour le design :

1. **Rien ne doit demander à être lu deux fois.** L'état — ce qui sort, ce qui
   ne sort pas — doit se saisir d'un coup d'œil, de trois mètres.
2. **L'écran de régie ne doit pas éclairer la salle.** Thème sombre obligatoire,
   pas de grandes surfaces claires.
3. **Le clavier prime.** La souris est un recours, pas le mode principal.

## 2. Contraintes qui ne se négocient pas

| # | Contrainte | Pourquoi |
| - | ---------- | -------- |
| 1 | **L'incrustation OBS n'a jamais de fond** — ni couleur, ni image, ni voile | Un fond masquerait la caméra. C'est la règle la plus coûteuse à enfreindre |
| 2 | **Le rouge `#c8483c` est réservé à ce qui est réellement diffusé** | C'est un rouge de régie *(tally)*. L'utiliser pour une alerte ou une erreur ferait croire à une diffusion. Pour une alerte, il existe `--alerte: #e2685c` |
| 3 | **Thème sombre, pas de variante claire** | Salle obscure |
| 4 | **Aucune ressource réseau** : pas de CDN, pas de police Google, pas de pack d'icônes distant | L'application doit démarrer sans Internet. Toute police doit être embarquée dans le dépôt |
| 5 | **Pas de défilement horizontal, jamais** | Un bouton hors de l'écran, c'est une panne en direct. C'est déjà arrivé |
| 6 | **Contraste ≥ 4,5:1 pour tout texte**, et anneau de focus visible partout | La régie se pilote à la tabulation |
| 7 | **Trois pages séparées, pas de routeur** | `/console`, `/projection`, `/overlay` sont trois documents indépendants |
| 8 | **Pas de bibliothèque de composants** (ni Tailwind, ni shadcn, ni MUI) | CSS écrit à la main, React 19 + TypeScript + Vite. Donne du CSS, pas des classes utilitaires |

### Tailles de fenêtre à tenir

| Largeur | Situation |
| ------- | --------- |
| 1920 × 1080 | poste de régie fixe |
| 1440 × 900 | portable, cas le plus fréquent |
| **1280 × 800** | **plancher à tenir sans concession** |
| 960 × 640 | cas dégradé : doit rester utilisable, peut se réorganiser |

Une fenêtre **basse** (720 px de haut) est le vrai piège : c'est là que les
boutons sortaient du cadre.

## 3. Le système actuel

À reprendre, pas forcément à garder. Je donne les valeurs pour que tu saches
d'où l'on part.

```css
--ink:        #101219;  /* fond général */
--panel:      #181b24;  /* panneaux, boutons */
--hairline:   #262b38;  /* bordures */
--parchment:  #ede7da;  /* texte principal — 15,2:1 sur l'encre */
--slate-blue: #7a93a0;  /* texte secondaire — 5,8:1 */
--tally-red:  #c8483c;  /* diffusion uniquement */
--alerte:     #e2685c;  /* texte d'alerte — 5,67:1 */
--indice:     #727e8d;  /* texte indicatif des champs — 4,53:1 */

/* Quatre tailles seulement — il y en avait huit, c'est ce qui donnait
   à la régie un air désordonné. */
--t-micro: 11px;  --t-label: 12px;  --t-body: 13px;  --t-action: 15px;

/* Deux graisses : courant, et --w-fort: 600 */

/* Police : pile système (-apple-system, Segoe UI, Roboto, …) */
```

Si tu changes la typographie, **nomme une police libre que je peux embarquer**
dans le dépôt (fichier `.woff2`), et donne l'échelle complète.

## 4. Inventaire des écrans

### 4.1 `/console` — la régie (l'écran à redessiner en priorité)

C'est le seul écran que l'opérateur pilote. Structure actuelle, de haut en bas :

**Barre de tête**, pleine largeur
- une pastille d'état + le nom « Projecteur » + l'état en toutes lettres
  (« À l'antenne » / « Écran noir ») ;
- **le champ de recherche**, qui est le geste le plus fréquent de toute
  l'application : on y tape `jn 3:16`, `Ps 23`, `1 co 13:4-7` ou un titre de
  cantique, et `Entrée` projette aussitôt ;
- le sélecteur de version biblique (LSG, DBY, S21, NEG, BDS, NBS, BFC, NFC).

**Colonne de gauche — « Déroulé »** (~230 px)
La liste de ce qui a été préparé, en **deux sections distinctes** : *Versets*
et *Cantiques*. Les flèches du clavier ne franchissent jamais la frontière
entre les deux, et la liste doit faire voir cette séparation. Chaque ligne
porte son libellé, un compteur `3 / 7` quand elle est en cours, et une croix
pour la retirer. Un bandeau d'annulation apparaît sous la liste après un
retrait.

**Centre — deux aperçus**
- **« À l'antenne »** : miniature exacte de ce que voit la salle, bordée d'un
  rail rouge quand ça diffuse ;
- **« Suivant »** : la diapositive à venir, jamais diffusée, avec sa référence.

Ces deux aperçus sont des **miniatures fidèles** : même CSS que la projection,
à l'échelle. Leur proportion 16:9 est intouchable.

**Colonne de droite — commandes et état**
- deux boutons de sortie, **Salle** et **Incrustation**, chacun avec un voyant :
  éteint = coupé, ardoise = ouvert mais rien à montrer, **rouge avec halo =
  diffuse vraiment** ; l'action (« couper » / « rétablir ») en petit à droite,
  et le raccourci clavier dans un `<kbd>` ;
- « Tout couper » / « Tout rétablir » (`Maj+B`, la touche de panique) ;
- « Projeter sur… » (choix de l'écran physique) ;
- « Raccourcis » (la carte des touches, aussi sur `?`) ;
- un bloc d'état : **l'heure en gros**, la durée écoulée du culte (cliquable
  pour la redémarrer), et trois voyants — Salle branchée, Incrustation
  branchée, version active.

**Bas — trois onglets**, sur toute la largeur
- **Bible** : trois colonnes livre → chapitre → versets, sélection multiple ;
- **Cantiques** : à gauche le formulaire de saisie (titre, numéro, auteur,
  bouton « Coller un chant entier », puis les parties — strophe, refrain, pont,
  final — avec leur ordre) ; à droite la liste des **146 cantiques** du recueil
  avec un filtre et une étiquette par ligne (`modifié`, `ajouté`) ;
- **Paramètres** : réglages de l'incrustation OBS, avec un aperçu sur fond clair
  et sur fond sombre, l'URL à coller dans OBS, et quatre réglages (police,
  taille du texte, opacité du fond, douceur des fondus) ; plus loin, le choix
  de l'image de fond de la salle et le bandeau défilant.

### 4.2 `/projection` — la sortie vidéoprojecteur

Plein écran, fond noir. Le texte est **centré**, en blanc, avec sa référence en
petit dessous (« Jean 3.16 · LSG »). Une image de fond optionnelle, à opacité
réglable, passe sous le texte. En bas, un **bandeau défilant** optionnel
(annonces), avec un filet rouge sur son bord supérieur.

Le texte **se réduit automatiquement** pour tenir dans l'écran. Ta maquette doit
donc montrer deux cas extrêmes : un verset court, et un cantique de dix lignes.

### 4.3 `/overlay` — l'incrustation OBS

**Ne la redessine pas.** Propose seulement, dans une section à part, et
n'intègre rien d'office. Fond strictement transparent (contrainte n° 1), texte
blanc avec une ombre portée pour tenir sur n'importe quelle image de caméra.

## 5. Ce qui me déplaît aujourd'hui

*(À compléter par moi avant l'envoi — un ou deux points suffisent, ce sont les
plus importants du brief.)*

Ce que j'observe de mon côté, à vérifier avec toi :

- **Trois zones d'information se disputent l'attention** — le déroulé, les deux
  aperçus, la colonne de commandes — sans qu'aucune hiérarchie ne dise par où
  commencer.
- Les **onglets sont en bas**, donc le contenu le plus riche de l'application
  (la Bible, les 146 cantiques) occupe la moitié inférieure et semble secondaire.
- Les **aperçus sont petits** alors qu'ils sont la seule preuve de ce qui sort.
- Le panneau **Paramètres est un mur de curseurs** sans regroupement lisible.
- L'ensemble est **gris sur gris** : tout a le même poids visuel, donc rien
  n'en a.

## 6. Ce que j'attends de toi

### A. Deux directions, pas une

Je ne sais pas encore ce que je veux. Propose **deux partis pris distincts**,
chacun en une phrase et une vignette :

1. **La régie assumée** — pousser la logique actuelle d'instrument de
   broadcast : contraste, voyants, rails, précision, rien de décoratif.
2. **Le contrepoint calme** — une interface sobre et respirante, moins dense,
   qui s'efface derrière le texte projeté.

Je choisirai, puis tu développeras.

### B. Les maquettes de la direction retenue

- `/console` en **1440 × 900** et en **1280 × 800** ;
- les **trois onglets** (Bible, Cantiques, Paramètres) ;
- `/projection` en deux cas : verset court, cantique long ;
- les **états des boutons de sortie** : coupé, ouvert sans contenu, à l'antenne.

### C. Une planche de système

Couleurs avec leur **ratio de contraste calculé**, échelle typographique,
espacements, rayons, états des boutons et des champs, anneau de focus.
**Donne-la sous forme de variables CSS**, prêtes à remplacer le bloc du §3.

### D. Le logo

L'application s'appelle **Projecteur**. Le logo servira à :

- la **favicon**, en 32 px et en 16 px ;
- la **marque dans la barre de tête**, à côté de la pastille d'état, à ~18 px ;
- plus tard, l'**icône de l'application** de bureau (Windows et macOS), jusqu'à
  512 px.

Donc : **il doit tenir à 16 px**, fonctionner en **monochrome** (parchemin sur
encre) comme en couleur, et être livré en **SVG**.

Pistes, sans obligation :
- un **cône de lumière** — l'objet même qu'est un projecteur ;
- un **cadre 16:9 avec un point allumé**, écho direct au voyant de régie ;
- une **lettre P construite** comme un faisceau ou un rail.

À éviter : le bouton « lecture » générique, le projecteur à bobines de film,
et tout ce qui ferait de cet outil un objet dévotionnel — c'est un instrument
technique au service du culte, pas un emblème.

Propose **trois directions**, puis affine celle que je retiens.

## 7. Comment me livrer

Du **CSS et des valeurs**, pas des descriptions. Pour chaque écran :
la structure en grille, les dimensions, les variables utilisées. Je réintègre
ensuite dans le code à la main, donc plus c'est précis, moins je devine.

Et dis-moi franchement si une de mes contraintes t'empêche d'arriver à un bon
résultat : je préfère en discuter que recevoir une maquette qui ne s'applique
pas.
