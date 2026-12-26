# Projecteur

Application de projection de versets bibliques et de cantiques pour le culte,
avec incrustation native dans OBS Studio.

Elle sert **deux publics à la fois** : la salle, par un vidéoprojecteur, et les
spectateurs en ligne, par une incrustation transparente dans OBS.

## Démarrer

Double-cliquez sur **`Demarrer.cmd`** (Windows) ou **`Demarrer.command`**
(macOS), ou en ligne de commande :

```
npm ci
npm run build
npm start
```

Il faut Node 22.18 ou plus récent.

`npm ci` plutôt que `npm install` : il repart d'un dossier vide et installe
exactement ce que décrit `package-lock.json`, binaires de la plateforme
compris. `npm install` réutilise l'état existant et peut sauter une dépendance
optionnelle — c'est ainsi qu'un Mac s'est retrouvé sans son binaire natif alors
que le verrou le mentionnait bien. Les lanceurs s'en chargent eux-mêmes au
premier démarrage.

Laissez la fenêtre du serveur ouverte pendant tout le culte : la fermer coupe
la projection et l'incrustation.

### Sur macOS

Rien à adapter dans le code, mais quatre points diffèrent :

- Au premier usage, si le double-clic ne fait rien : `chmod +x Demarrer.command`.
- Si le serveur s'arrête en parlant de _native binding_ ou de module
  introuvable : `npm run reinstall`. Fermez d'abord la fenêtre du serveur —
  tant qu'il tourne, le binaire natif est verrouillé et la réinstallation
  échoue.
- **Chrome, pas Safari.** Safari n'implémente pas l'API _Window Management_ :
  le bouton « Projeter sur… » ne trouverait aucun écran. Le lanceur ouvre Chrome
  quand il est là.
- Le plein écran est **Ctrl + Cmd + F**, pas `F11`.
- Les six versions sous droits ne sont pas dans le dépôt : un clone frais n'en
  propose que deux. Voir `public/data/SOURCES.md`.

| Page       | Adresse                            | Rôle                    |
| ---------- | ---------------------------------- | ----------------------- |
| Régie      | <http://localhost:5173/console>    | La seule à piloter      |
| Projection | <http://localhost:5173/projection> | Sortie vidéoprojecteur  |
| Overlay    | <http://localhost:5173/overlay>    | Source Navigateur d'OBS |

Le port est figé : l'URL saisie dans OBS ne doit jamais changer.

## L'application installée

La même régie existe en application Windows, sans navigateur ni fenêtre noire.
L'adresse à donner à OBS ne change pas.

- **Vos cantiques ne suivent pas d'eux-mêmes** : l'application a son propre
  stockage. Dans Chrome, « Exporter mes cantiques » ; dans l'application,
  « Importer ». Les fonds de salle et les réglages sont à refaire une fois.
- **Vos autres versions bibliques** (`bible-*.json`) et `cantiques-ajouts.json`
  se déposent dans `%APPDATA%\app.projecteur.regie\data`, puis on relance.
- **Une seule des deux à la fois.** Elles occupent la même adresse ;
  l'application le dit si la version navigateur tourne encore.
- **Mise à jour** : lancez le nouvel installateur par-dessus l'ancien, vos
  cantiques et réglages restent.
- L'installateur n'est pas signé : Windows affiche un avertissement au premier
  lancement.

Pour le construire : `npm run tauri build` (Rust et les Build Tools C++
requis). GitHub le construit et l'éprouve aussi, voir l'onglet Actions.

## En régie

Tapez une référence ou un titre, `Entrée` projette.

| Saisie                              | Résultat                                     |
| ----------------------------------- | -------------------------------------------- |
| `jn 3:16` · `jean 3.16` · `43 3:16` | Jean 3.16                                    |
| `Ps 23`                             | le psaume entier, une diapositive par verset |
| `1 co 13:4-7`                       | la plage demandée                            |
| `marchons`                          | le cantique par son titre                    |

Accents, casse et séparateurs sont indifférents.

| Touche                  | Effet                            |
| ----------------------- | -------------------------------- |
| `→` `Espace` `PageDown` | diapositive suivante             |
| `←` `PageUp`            | précédente                       |
| `B`                     | écran noir de la salle           |
| `N`                     | écran noir de l'incrustation OBS |
| `Maj+B`                 | tout couper, ou tout rétablir    |
| `/`                     | retour à la recherche            |
| `?`                     | la carte des raccourcis          |

Les deux écrans noirs sont **indépendants** : couper la salle n'éteint pas
l'incrustation, et inversement. `Maj+B` agit sur les deux à la fois, pour le
cas où quelque chose ne doit pas être vu : la première frappe éteint toujours,
la seconde rallume toujours — il n'y a pas à se rappeler l'état avant
d'appuyer. On coupe le bandeau pendant que le prédicateur
est à l'image sans toucher à l'écran de la salle. Dans les deux cas la
diapositive reste chargée — couper n'est pas désélectionner — et la pastille
rouge « à l'antenne » reste allumée tant qu'une des deux sorties diffuse.

Les flèches ne franchissent pas la frontière entre versets, cantiques et images. Sur un
verset, elles poursuivent la lecture dans le texte au-delà du passage choisi,
en franchissant les chapitres.

**« Parcourir la Bible »** ouvre un choix livre → chapitre → versets, avec
sélection multiple (`Maj+clic` pour étendre).
**« Cantiques »** ouvre le formulaire de saisie et la liste complète.

Pour un chant qui manque au répertoire, **« Coller un chant entier »** évite de
créer les parties une par une. Vous collez le texte trouvé, et le découpage se
fait sur les lignes vides : une ligne seule portant « Refrain », « Pont » ou
« 2. » donne sa nature à la partie qui suit et disparaît du texte projeté. Le
résultat s'affiche dans le formulaire pour correction avant l'enregistrement.

**Taille du texte en salle** : dans Paramètres, de 60 à 250 %. Un texte trop
long pour l'écran est réduit de lui-même.

**Numéros Strong** : avec la version « LSG Strong », l'onglet Bible montre sous
les colonnes les numéros des versets choisis, ou du verset chargé. Un clic sur un numéro donne le mot
d'origine et sa définition. Rien n'en
paraît en salle ni dans OBS. Le fichier s'installe à part, voir
`public/data/SOURCES.md`.

**Deux langues côte à côte.** Chaque partie peut porter une traduction :
« + Traduction » pour la taper, ou « Traduit la partie au-dessus » quand le
recueil l'avait rangée comme une strophe de plus. Elle s'affiche en salle, à
droite du texte, si « Deux langues en salle » est allumé dans Paramètres —
éteint par défaut. L'incrustation OBS ne montre jamais que le texte.

Un chant saisi ne vit que dans le navigateur d'une machine. Pour qu'il devienne
acquis sur tous les postes, exportez-le et déposez le fichier sous
`public/data/cantiques-ajouts.json` : l'application le charge comme second
recueil. Procédure et réserve sur les droits dans `public/data/CANTIQUES.md`.

Deux règles à connaître : le **titre n'est pas deviné** — le deviner avalait
toute première strophe tenant sur une ligne — et **aucune convention n'est
appliquée à l'ordre**. Si le refrain figure trois fois dans le texte collé, il
sortira trois fois.

### Projeter une présentation ou une image

PowerPoint n'est pas lu directement : on lui fait exporter ses diapositives en
images, et c'est ce rendu-là qui est projeté, au pixel près.

1. Dans PowerPoint : Fichier → Exporter → Modifier le type de fichier → PNG,
   puis « Toutes les diapositives ». Il crée un dossier.
2. Dans la régie, onglet **Images**, « Importer des images », et sélectionnez
   tous les fichiers du dossier. Ils se rangent d'eux-mêmes dans l'ordre.

L'import remplit le déroulé **sans rien diffuser**. Un clic sur une vignette
projette ; les flèches enchaînent. Les animations et les vidéos sont perdues.

**Les images ne sortent qu'en salle.** Pendant ce temps, le bandeau OBS
s'efface : une image pleine masquerait la caméra.

**Elles survivent à un rechargement de la régie**, comme le déroulé. Mais le
déroulé repart vide quand on ferme l'onglet : une présentation préparée la
veille se retrouve si l'onglet est resté ouvert, sinon elle se réimporte. Une
image qui ne sert plus s'efface d'elle-même au bout de trente jours.

Si le disque est plein, la régie le dit à l'import ; l'image se projette quand
même. Et si le déroulé signale « Images perdues », réimporter les mêmes
fichiers suffit, il les reconnaît.

### La liste des cantiques

L'onglet Cantiques présente **tous** les cantiques de l'application — le recueil
livré et ceux saisis en régie — avec leur nombre et un filtre par titre ou par
numéro. Chaque ligne porte un crayon qui la charge dans le formulaire.

| Étiquette  | Ce que c'est                                           | Ce qu'on peut faire                       |
| ---------- | ------------------------------------------------------ | ----------------------------------------- |
| _(aucune)_ | cantique du recueil livré, intact                      | le modifier                               |
| `modifié`  | cantique du recueil dont les paroles ont été corrigées | le remodifier, ou `↺` rétablir l'original |
| `ajouté`   | cantique saisi en régie                                | le modifier, ou `×` le supprimer          |

Modifier un cantique du recueil n'écrase pas le fichier livré : la version
corrigée est enregistrée à côté et prend sa place. Rétablir efface cette copie,
et l'original reparaît.

**Toute suppression se défait.** Retirer un passage du déroulé, supprimer un
cantique saisi, rétablir le recueil par-dessus une correction, supprimer une
image de fond : un bandeau
« Annuler » apparaît au bas de la liste concernée et y reste jusqu'à ce qu'on
s'en serve ou qu'on le masque. Il n'y a donc aucune confirmation à cliquer sur
le geste courant. Annuler le retrait d'un passage le remet à sa place dans le
déroulé **sans rien renvoyer à l'antenne**. Annuler la suppression d'une image
la remet en revanche à l'écran si elle y était : ici l'image est l'objet même du
réglage, la rendre sans la réafficher ne serait qu'une demi-annulation. Les corrections vivent dans le navigateur. **« Exporter mes cantiques »** est
la seule sauvegarde en phase 1, et une ligne sous les boutons dit où vous en
êtes : _jamais exporté_, _exporté le …_, ou _modifications non exportées
depuis …_. La comparaison porte sur une empreinte du contenu, pas sur un
décompte : une correction de paroles la déclenche aussi.

Ce qui apparaît sous le texte projeté : la référence d'un verset, toujours ;
l'étiquette d'un cantique, jamais. « Strophe 2 » n'apprend rien à l'assemblée.
L'opérateur la garde sous les yeux dans le déroulé et sur l'écran « Suivant ».

**Un texte trop haut est réduit automatiquement** pour tenir dans l'écran — le
cas d'un cantique bilingue, qui double le nombre de lignes. Le bandeau défilant,
quand il est actif, voit sa hauteur retirée du calcul. La réduction s'arrête à
40 % : en deçà, coupez la strophe en deux parties.

Cet ajustement ne concerne **que la projection en salle**. L'incrustation OBS
n'est pas touchée : un cantique bilingue y débordera, et la parade est la même,
couper la strophe en deux.

Dans un cantique saisi en régie, **l'ordre des parties à l'écran est celui qui
sera projeté** : les flèches ↑↓ décident. Un refrain n'est donc pas repris
automatiquement après chaque strophe — ajoutez-le où vous le voulez. Les 146
cantiques du recueil livré, eux, suivent la convention « strophe puis refrain ».
**« Apparence OBS »** règle police, taille et opacité de l'incrustation.
**« Projeter sur… »** liste les écrans et ouvre la projection sur le bon.
Le décompte **« culte · N min »** du bloc d'état démarre au premier passage à
l'antenne — souvent pendant les essais, bien avant le culte. Un clic dessus le
redémarre à l'instant présent.

**« Raccourcis »**, ou la touche `?`, affiche la carte du clavier — y compris
`/`, les flèches et le `Maj+clic` du volet des versets, qui ne portent aucune
étiquette ailleurs.

## OBS

Source **Navigateur**, URL <http://localhost:5173/overlay>, largeur 1920,
hauteur 1080, et **décochez « Fermer la source quand elle n'est pas visible »**.
Placez-la au-dessus de la caméra.

La console diffuse par `BroadcastChannel` — qui ne relie que des onglets d'un
même navigateur — et par un relais WebSocket, seul capable d'atteindre le
Chromium embarqué d'OBS. Le dernier état est rejoué à chaque connexion : une
source recréée en plein culte retrouve l'affichage seule.

## La salle sur un autre poste

Le vidéoprojecteur peut être relié à un autre ordinateur que celui de la
régie. Trois choses à savoir.

**Le serveur doit être lancé autrement.** `npm start` n'écoute que la
machine ; `npm run start:reseau` l'ouvre au réseau local. Le défaut est
volontaire : un serveur ouvert sur le Wi-Fi d'une église n'a pas à être la
norme.

**L'adresse se lit dans la régie**, onglet Paramètres, sous « Salle sur un
autre poste ». Elle porte un jeton tiré au démarrage du serveur, sans lequel
le relais refuse toute connexion venue d'ailleurs que de cette machine. Sans
ce garde-fou, n'importe qui sur le même réseau pourrait envoyer ce qu'il veut
sur l'écran de l'assemblée. Le jeton change à chaque démarrage : il n'y a rien
à retenir, et une adresse notée la semaine dernière cesse de fonctionner
d'elle-même.

**Le fond d'image suit.** Les images vivent dans le navigateur qui les a
importées ; une salle distante les réclame à la régie au premier besoin. Un
fond noir persistant signifie que la régie ne trouve pas l'image, pas que la
liaison est coupée — le voyant « salle branchée » dit l'état de la liaison.

Ce n'est pas un chiffrement : le jeton circule en clair sur le réseau local.
Il écarte le curieux, pas un attaquant décidé.

## Données

| Fichier                        | Contenu                    | Statut          |
| ------------------------------ | -------------------------- | --------------- |
| `public/data/bible-lsg.json`   | Louis Segond 1910          | Domaine public  |
| `public/data/bible-darby.json` | Darby                      | Domaine public  |
| `public/data/cantiques.json`   | Recueil CMR, 146 cantiques | Voir SOURCES.md |

Voir `public/data/SOURCES.md` pour la provenance et les versions écartées, et
`public/data/CANTIQUES.md` pour ajouter des cantiques.

## Documents du projet

| Fichier                    | Rôle                                                                 |
| -------------------------- | -------------------------------------------------------------------- |
| `ReadMe.pdf`               | Document de passation d'origine, §1 à §15. Archive, jamais modifié.  |
| `DECISIONS.md`             | Décisions prises depuis, et pistes en cours. C'est la suite vivante. |
| `public/data/SOURCES.md`   | Provenance des textes bibliques, versions écartées.                  |
| `public/data/CANTIQUES.md` | Format du recueil et ajout de cantiques.                             |

## Architecture

Trois pages distinctes plutôt qu'un routeur client : `/projection` a besoin de
son propre `<head>` pour appliquer un fond noir **avant** que React ne démarre.
Si le front plante, la salle voit du noir, jamais du blanc.

**La console décide, tout le reste affiche.** La projection et l'overlay ne
calculent jamais leur propre état — ce qui évite la classe de bugs la plus
pénible en direct, deux écrans qui divergent. Le composant de rendu est
partagé entre l'aperçu de la régie et la sortie réelle : l'aperçu est donc
exact par construction, pas par ressemblance.

`src/platform/` isole les API du navigateur derrière une interface unique. Une
seconde implémentation suffira pour l'enveloppe Tauri prévue en phase 2 ; le
reste du code ne bouge pas.

Le déroulé vit dans `sessionStorage` : il survit à un rechargement accidentel
et disparaît à la fermeture. Les cantiques saisis, les fonds de salle et les
images importées vivent dans IndexedDB (`src/platform/stockage.ts`) ; les
réglages d'apparence restent dans `localStorage`, où chaque page les lit avant
son premier affichage.

**Tout cela reste dans le navigateur.** Vider les données de navigation efface
tout : l'export des cantiques est la seule vraie sauvegarde.

## Développement

```
npm start            # serveur du culte, d'après la dernière construction
npm run start:reseau # le même, ouvert au réseau local
npm run dev          # serveur de développement, cette machine seulement
npm run dev:reseau   # serveur de développement ouvert au réseau local
npm test             # 116 tests
npm run lint
npm run build
```

Convertisseurs de données :

```
npm run bible -- <source.xml> <id> "<nom>" "<abrév>" public/data/bible-<id>.json
python scripts/convert-cantiques.py <recueil.docx> public/data/cantiques.json
```

## Limites connues

- Le relais OBS vit dans `npm start` et `npm run dev`. Déposée chez un
  hébergeur de fichiers statiques, l'application n'atteindrait plus OBS.
- Le choix d'écran exige Chrome, Edge ou Brave, et la permission « Gérer les
  fenêtres ». À défaut, la fenêtre s'ouvre à glisser puis `F11`.
- Le recueil ne distingue pas les refrains : le document source ne les
  marquait pas. Voir `CANTIQUES.md`.
