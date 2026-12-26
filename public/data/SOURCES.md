# Provenance des données bibliques

Les fichiers `bible-*.json` sont **générés**, jamais édités à la main.
Ils proviennent de fichiers OSIS convertis par `scripts/convert-bible.mjs`.

| Fichier             | Version           | Source OSIS  | Statut          |
| ------------------- | ----------------- | ------------ | --------------- |
| `bible-lsg.json`    | Louis Segond 1910 | `fren.xml`   | Domaine public  |
| `bible-darby.json`  | Darby             | `frdarb.xml` | Domaine public  |

Les deux fichiers OSIS sont issus de la distribution *FREE BIBLE SOFTWARE
GROUP* (dépôt Biola/unbound) et portent la mention
« We believe that this Bible ist found in the Public Domain ».

## Régénérer ou ajouter une version

```
npm run bible -- <source.xml> <id> "<nom>" "<abrév>" public/data/bible-<id>.json
```

Exemple :

```
npm run bible -- ~/Downloads/fren.xml lsg "Louis Segond 1910" "LSG" public/data/bible-lsg.json
```

Deux formats XML sont reconnus, détectés automatiquement :

| Format      | Repère                          | Origine typique      |
| ----------- | ------------------------------- | -------------------- |
| OSIS        | `<verse osisID='Gen.1.1'>`      | Biola / unbound      |
| OSIS jalonné | `<verse sID="Gen.1.1"/>`       | concordance.bible, avec numéros Strong |
| « numéroté »| `<book number="1">` + `<verse number="1">` | exports bible.com |

Le script affiche la **mention de droits portée par le fichier source** à
chaque conversion. Lisez-la : c'est elle qui détermine si la version peut être
embarquée.

Rien à déclarer après conversion : la régie sonde les fichiers présents au
démarrage et propose ce qu'elle trouve. Pour une version absente du catalogue
de `src/bible/bible.ts`, il faut en revanche y ajouter une ligne.

## Versions non versionnées avec le code

Le dépôt est public. Publier une traduction sous droits, ce n'est pas la
« montrer à quelques personnes » : c'est la rediffuser, quel que soit le nombre
de visiteurs. La recherche de code de GitHub indexe le contenu des fichiers,
des robots copient les dépôts publics en continu, et ce qui est publié ne se
reprend pas.

Ces versions vivent donc sur la machine sans entrer dans le dépôt. Le
`.gitignore` écarte `public/data/bible-*.json` sauf la Segond 1910 et la
Darby. La régie ne propose que les versions dont le fichier est réellement
présent : une installation neuve n'en verra que deux, cette machine en voit
huit, sans aucun réglage.

Pour les installer sur une autre machine, reconvertir depuis les fichiers XML
d'origine :

```
npm run bible -- <source.xml> <id> "<nom>" "<abrév>" public/data/bible-<id>.json
```

Les identifiants attendus par le catalogue de `src/bible/bible.ts` sont `s21`,
`neg79`, `semeur`, `nbs`, `bfc` et `nfc`.

## La Segond 1910 avec numéros Strong

`bible-strong.json` vient du fichier OSIS « versification originale » de
[concordance.bible](https://concordance.bible/Sg1910/download/). Le texte est du
domaine public ; les numéros sont sous **CC BY-NC-ND 4.0** : usage non
commercial, source citée, aucune version modifiée diffusée. Le fichier reste
donc hors du dépôt, et la régie affiche la mention exigée sous les numéros.

```
npm run bible -- Sg1910.osis.xml strong "Louis Segond 1910, numéros Strong" "LSG" public/data/bible-strong.json
```

Elle suit la numérotation de la Segond imprimée, comme la NEG 1979. La
`bible-lsg.json` livrée suit la numérotation anglaise : 104 chapitres
diffèrent, surtout des Psaumes, dont le titre compte ici pour un verset.

## Le lexique Strong

`lexique-strong.json` est fabriqué par `scripts/lexique.mjs` depuis
[openscriptures/strongs](https://github.com/openscriptures/strongs) : le lexique
de James Strong (1890, 1894), du domaine public, dans l'édition numérique
d'Open Scriptures sous **CC BY-SA**. Il se diffuse donc avec le code, à
condition de citer la source et de garder la même licence pour ce fichier.

La traduction française est faite par Claude, par lots, dans
`scripts/lexique-fr/`. Quelques entrées grecques de la source ont perdu le début
de leur définition (θεός, λαμβάνω…) : elles y sont rétablies. Pour corriger une
définition, changer sa ligne puis relancer :

```
node scripts/lexique.mjs strongs-greek-dictionary.js strongs-hebrew-dictionary.js
```

## Versions sous droits

Le §13 du document de contexte limite l'embarquement aux versions du domaine
public. Les traductions suivantes sont **sous droits** et ne doivent pas être
ajoutées sans licence écrite, même si un fichier est disponible localement :

- Segond 21 (© Société Biblique de Genève)
- Nouvelle Édition de Genève 1979 (© Société Biblique de Genève)
- Bible du Semeur (© Biblica)
- Nouvelle Bible Segond (© Société biblique française — Bibli'O)
- Bible en français courant / Nouvelle français courant (© Bibli'O)

## Traitement appliqué à la conversion

- Les marqueurs de versification hébraïque insérés dans le texte
  (`(39:1)`, `(3:2)`…) sont retirés : informatifs dans un logiciel d'étude,
  illisibles sur un vidéoprojecteur. 1 474 occurrences dans la LSG, 289 dans
  la Darby.
- Les retours à la ligne poétiques de la source sont normalisés en espaces :
  la mise en page est décidée par le CSS de projection.
- Les entités XML sont décodées.
