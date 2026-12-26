# Décisions et pistes

Le document de passation d'origine est `ReadMe.pdf`, à la racine du dépôt. Il
pose les §1 à §15 auxquels renvoient les décisions ci-dessous, et il ne bouge
plus : c'est un PDF vectoriel, sans couche de texte, donc ni modifiable ni
extractible. Il vaut comme archive de l'intention de départ.

Ce fichier-ci est sa suite vivante. Toute décision prise après la passation
s'écrit ici, pas dans le PDF.

Il a failli être perdu : introuvable sur la machine pendant un temps, il a été
retrouvé puis versé au dépôt. C'est aussi ce qui a motivé ce document.

## Principes qui n'ont pas bougé

- **La console décide, tout le reste affiche** (§4). La projection et l'overlay
  ne calculent jamais leur propre état. C'est ce qui évite deux écrans qui
  divergent en direct.
- **L'aperçu est exact par construction** (§4). Le composant de rendu est
  partagé entre la régie et la sortie réelle ; il n'y a pas de « à peu près ».
- **Filet de sécurité noir** (§7). `/projection` pose son fond noir dans son
  `<head>`, avant React. Si le front plante, la salle voit du noir.
- **L'overlay reste transparent** (§7). Aucun fond, aucune couleur : une
  couleur de fond masquerait la caméra dans OBS.
- **Polices système uniquement** (§7). L'application doit démarrer hors ligne.
- **Un projet, un seul emplacement** (§14) : `C:\dev\projecteur`, jamais dans
  un dossier synchronisé par OneDrive.

## Décisions prises depuis

| Sujet | Décision |
| ----- | -------- |
| Versions bibliques | Huit versions utilisables sur la machine, deux seulement versionnées avec le code. Les traductions sous droits sont écartées du dépôt public par `.gitignore` et la régie ne propose que ce qui est présent — voir `public/data/SOURCES.md`. |
| Cantiques | 146 chants du CMR convertis du document Word. Diffusion publique autorisée par le responsable — voir `public/data/CANTIQUES.md`. |
| Déroulé | `sessionStorage` : survit à un rechargement, disparaît à la fermeture. Les réglages, eux, vivent dans `localStorage`. |
| Défilement | Versets et cantiques forment deux couloirs distincts ; les flèches ne franchissent pas la frontière. |
| Fond d'image | Salle uniquement. Jamais dans l'overlay OBS. |
| Écran noir | Un par sortie, indépendants : `B` pour la salle, `N` pour l'incrustation. Les deux publics ne sont pas servis par le même geste — couper le bandeau pendant que le prédicateur est à l'image ne doit pas éteindre l'écran de la salle. L'état porte donc deux drapeaux ; les états enregistrés sous l'ancien champ unique sont repris sur les deux. `Maj+B` agit sur les deux — touche de panique, quand une diapositive ne doit pas être vue et qu'on ne compose pas deux raccourcis. Ce n'est pas une inversion, qui donnerait n'importe quoi depuis un état mixte : la première frappe éteint toujours, la seconde rallume toujours. Le test porte sur la touche Maj et non sur la casse, un verrouillage majuscule ne devant pas tout couper. La barre d'espace a été écartée : elle fait avancer d'une diapositive, et la détourner créerait l'accident qu'on cherche à éviter. |
| Collage d'un chant | Le goulot n'était pas la recherche — une page web se trouve en une minute — mais la saisie : l'éditeur obligeait à créer chaque partie une par une. Le découpage se fait sur les lignes vides, une ligne d'étiquette seule donnant sa nature au bloc suivant. Le titre n'est délibérément pas deviné : une première version reprenait la première ligne isolée, et avalait trois cas sur dix du jeu d'essai, toute première strophe d'une ligne y passant. |
| Ordre conventionnel | **Écarté.** Une case « reprendre le refrain après chaque strophe » avait été proposée pour rendre l'automatisme au choix ; le responsable n'en veut pas — l'ordre varie d'un chant à l'autre, et aucune convention ne le couvre. L'ordre projeté reste donc exactement celui des parties rangées dans l'éditeur. Conséquence à connaître : un refrain qui doit revenir après chaque strophe s'ajoute autant de fois qu'il revient. |
| Rouge de texte | `--tally-red` ne porte plus que des pastilles, des rails et des bordures : à 3,96:1 sur l'encre il ne tenait pas pour du texte de 12 px. Les erreurs et les boutons destructeurs passent sur `--alerte` (#e2685c, 5,67:1 sur l'encre, 5,22:1 sur le panneau). Le §7 garde ainsi le tally pour la seule antenne, et la lisibilité cesse d'en dépendre. |
| Focus et appui | Une règle `:focus-visible` globale plutôt qu'une par composant — il n'y en avait que sur deux boutons de toute l'application, alors que la régie se pilote au clavier. Et `button:active` décale d'un pixel : dans une salle sombre, rien ne confirmait qu'un clic avait porté. |
| Empilement | Quatre paliers nommés dans le thème — contenu, collant, flottant, recherche — au lieu de valeurs posées au cas par cas. Un menu passant derrière un panneau un dimanche matin est une panne, pas un détail. |
| État de la sauvegarde | Une ligne sous les boutons d'export compare l'empreinte de ce qui est saisi à celle de ce qui a été exporté. Un décompte raterait une correction de paroles, qui est justement le travail qu'on ne veut pas perdre. Sans rouge : le §7 le réserve à ce qui est diffusé, l'alerte se marque par le contraste et la graisse. L'empreinte dépend de l'ordre des clés JSON, donc l'erreur penche du bon côté — « non exporté » à tort, jamais « à jour » à tort. |
| Suppressions | Aucune confirmation, mais tout se défait. Demander « êtes-vous sûr ? » met du frottement sur le geste courant pour protéger le cas rare ; on garde donc de quoi revenir en arrière. Le bandeau n'expire pas : une disparition au bout de quelques secondes ne sert à rien à qui relève les yeux de son clavier une demi-minute plus tard. Annuler un retrait du déroulé ne renvoie rien à l'antenne. |
| Modification du recueil | Le fichier livré n'est jamais réécrit. Un cantique corrigé est enregistré à part sous le même identifiant et recouvre l'original, mécanisme que `mergeSongBook` prévoyait déjà ; l'éditeur se contente de le rendre visible et réversible. Une correction se défait donc en supprimant la copie. |
| Dépôt | GitHub, public, `Othni07/PHOS`. |
| Sélecteur d'écran | **Vérifié sur un vrai second écran**, le 26 octobre 2026. L'ouverture directe sur le vidéoprojecteur fonctionne ; le repli « glisser la fenêtre puis plein écran » reste là pour les navigateurs sans l'API *Window Management*, Safari en particulier. C'était la dernière inconnue du direct. |
| Étiquette de cantique | Jamais projetée, ni en salle ni dans l'overlay. « Strophe 2 » n'apprend rien à l'assemblée et prend la place dont un cantique bilingue manque. Elle reste sous les yeux de l'opérateur, dans le déroulé et sur l'écran « Suivant ». La référence d'un verset, elle, est toujours projetée. |
| Ordre des cantiques saisis | Celui des parties dans l'éditeur : les flèches ↑↓ décident de ce qui sort. Le recueil livré ne déclare pas d'ordre et garde la convention « chaque strophe suivie du refrain », qui lui convient. Un cantique saisi avec refrain ne le répète donc plus automatiquement : on l'ajoute où on le veut. |
| Relais de la salle | `/projection` écoute aussi le relais WebSocket, en réception seule, comme l'overlay. Vérifié le 15 décembre 2026 avec la régie et la salle dans deux navigateurs distincts : envoi, flèches, écran noir, rejeu à une ouverture tardive. Dans un même navigateur, les deux canaux livrent le même état et la diapositive n'est montée qu'une fois. Trois obstacles restent avant une salle sur **une autre machine**. Le serveur n'écoute que `localhost`, et l'ouvrir au réseau exposerait un relais sans authentification que n'importe qui sur le même Wi-Fi pourrait piloter. Les images de fond vivent dans le stockage du navigateur de la régie et ne voyagent pas : la salle distante resterait sur fond noir. **Les trois sont levés** au 18 décembre 2026. Le battement porte sa `sortie` et la régie l'aiguille. Le relais exige un jeton de toute connexion non locale, et `npm run dev:reseau` ouvre le serveur au réseau — le défaut reste local. La salle réclame à la régie l'image de fond qui lui manque. |

| Battement des sorties | Un seul marqueur pour les deux sorties, `"overlay-alive"`, avec un champ `sortie` ajouté à côté. Le marqueur ne peut pas être renommé pour ce qu'il désigne : une source OBS garde sa page en mémoire des semaines, et une version antérieure ne reconnaît que cette valeur-là — sous tout autre nom elle prendrait le battement de la salle pour un état et se viderait en plein culte. L'absence du champ vaut « incrustation », ce qu'envoyaient les pages d'avant. La discrimination est sortie du relais dans `src/shared/battement.ts`, sans dépendance au navigateur, et mise sous test. |

| Jeton du relais | Tiré au démarrage, servi au seul `127.0.0.1`, exigé de toute connexion venue d'ailleurs. Un jeton fixe dans un fichier de configuration aurait traîné dans le dépôt et survécu à sa raison d'être ; celui-ci meurt avec le serveur. Ce n'est pas un chiffrement — il circule en clair — mais il écarte le curieux sur le même Wi-Fi, qui est la menace réelle d'une salle de culte. L'ouverture au réseau reste un choix explicite : `npm run dev` n'écoute que la machine. |
| Transport du fond d'image | À la demande, et non dans l'état. Une image pèse de quoi faire trois cents versets : la joindre à chaque changement de diapositive serait absurde. La salle réclame l'identifiant qui lui manque, et la demande se relance quatre fois — au démarrage, la page s'affiche avant que le relais ne soit établi. |
| Réponse négative | **Écartée.** Une première version faisait répondre la régie même sans l'image, pour que la salle cesse d'attendre. Rien n'interdit deux régies ouvertes en même temps, et mesuré en conditions réelles le 18 décembre 2026, celle qui n'avait pas l'image répondait la première : son refus était pris pour la réponse et l'image qui suivait d'une milliseconde était jetée. La salle restait au noir sans rien dire. Une régie qui n'a pas l'image se tait donc, et l'absence est tranchée par le délai. La salle écarte en outre toute réponse vide, pour rester immunisée contre une régie d'une version antérieure qui en émettrait encore. |

## Pistes d'amélioration de la régie

Retenues avec le responsable, classées de la plus simple à la plus lourde.
**Les cinq sont faites.**

1. **Le rouge réservé à l'antenne.** Le rouge tally signale aussi l'onglet
   actif, la diapositive sélectionnée et le fond choisi. Le §7 le réserve à ce
   qui est réellement diffusé ; à force de tout signaler, il ne signale plus
   rien.
2. **La progression du déroulé.** Afficher « 2 / 6 » et une barre de
   progression sur le passage courant.
3. **L'échelle typographique.** Huit tailles distinctes se sont accumulées au
   fil des demandes. Trois suffisent : étiquette, corps, titre.
4. **La hiérarchie des actions.** « Projeter » est vu par l'assemblée,
   « Effacer » ne l'est pas : ils ne peuvent pas se ressembler.
5. **Le bloc d'état.** Dans l'espace libre à droite de l'écran « Suivant » :
   heure, temps écoulé depuis le début du culte, et voyants indiquant si la
   salle et l'incrustation reçoivent. C'est la seule piste qui apporte une
   information absente aujourd'hui.

Limite connue du point 5 : le voyant dit qu'une incrustation est branchée, pas
que c'est OBS. Un onglet `/overlay` ouvert dans le navigateur l'allume aussi.
L'étiquette dit donc « incrustation ».

Compter les connexions du relais avait été la première approche du point 5 :
elle annonçait trois clients pour une seule page ouverte, une connexion pouvant
survivre à la page qui l'a créée. Chaque sortie s'annonce désormais par un
battement, qui s'arrête avec elle.

## Projection bilingue

Besoin ponctuel, né d'une conférence bilingue : afficher un chant en français
et en anglais **en même temps**, sur la projection en salle uniquement.
L'overlay OBS n'est pas concerné — une incrustation à deux colonnes masquerait
la caméra.

Un essai à coût nul a été fait avant d'écrire du code : les deux textes dans la
même partie, séparés par une ligne vide. Verdict en salle : lisible du fond,
et les strophes trop longues se coupent en deux parties, ce que le modèle
permet déjà. L'essai est fidèle, parce qu'empilé et côte à côte occupent la
même hauteur à taille de police égale — la demi-largeur double le nombre de
lignes de chaque colonne.

Deux conséquences pour la suite :

- Le vis-à-vis en deux colonnes reste souhaitable (le 16/9 est fait pour ça),
  mais il n'est pas urgent : l'empilé tient une conférence.
- L'ajustement automatique de la taille, d'abord écarté, a été **fait** : le
  premier essai en conditions réelles a montré du texte coupé en haut et en bas,
  et rien en régie ne permettait d'y remédier. Un curseur manuel n'aurait pas
  suffi : une diapositive tient là où la suivante déborde, et personne ne règle
  un curseur entre deux strophes en plein culte.

  La crainte d'un rendu instable entre l'aperçu et la projection ne s'est pas
  vérifiée, parce que la réduction porte sur un multiplicateur appliqué à des
  unités de conteneur, et non sur des pixels : mesuré sur le même texte, le
  facteur vaut 0,866 dans la fenêtre de projection et 0,862 dans la vignette de
  la console — moins d'un demi-pour-cent d'écart. L'aperçu reste donc une
  miniature fidèle. Voir `src/shared/ajustement.ts`.

  Plancher à 0,4 : en deçà le texte serait illisible, et c'est le signe qu'il
  faut couper la strophe en deux parties.

  **L'ajustement ne concerne que la projection en salle.** Une première version
  bornait aussi le bandeau d'incrustation, qui couvrait 96 % de l'image avec un
  cantique bilingue ; le responsable a demandé que l'overlay reste inchangé, et
  il l'est. Le débordement en incrustation reste donc entier : la parade est de
  couper la strophe en deux parties.

  Le bandeau défilant est passé dans le flux au lieu d'être posé par-dessus la
  scène : la hauteur disponible lui est désormais retirée, et l'ajustement en
  tient compte sans rien savoir de lui. Un texte haut ne peut plus passer
  dessous.

**Vis-à-vis fait le 25 décembre 2026**, selon la conception ci-dessous. S'y
ajoutent le corps ramené de 4 à 2,9 % de la largeur, sans quoi chaque vers se
coupait en deux et les deux langues ne se suivaient plus, et un bouton qui fait
d'une partie la traduction de la précédente, réversible : le recueil range
souvent l'anglais comme une strophe de plus.

Conception retenue avant de le faire : un champ `traduction` optionnel sur
`SongPart` et sur `Slide`, un réglage de salle **éteint par défaut** (le besoin
est événementiel), et activation seulement quand la diapositive porte
réellement une traduction — un verset ne peut donc pas se retrouver en deux
colonnes par accident.

## Ce qui reste hors de ces pistes

- Relire les refrains des cantiques : le document source ne les marquait pas.
  En cours, depuis la liste complète de l'onglet Cantiques.

## Serveur du culte, sans Vite — fait

Écrit le 25 décembre 2026. Le relais vers OBS vivait dans l'outil de
développement : l'application construite n'atteignait plus l'incrustation.

- **Un seul relais, deux serveurs.** `scripts/relais.ts` se branche sur Vite et
  sur `scripts/serveur.ts`. Deux copies auraient fini par diverger, et l'on
  aurait éprouvé l'une pour diffuser avec l'autre.
- **Le port reste 5173.** L'adresse saisie dans OBS ne change pas, et surtout le
  navigateur range cantiques et images sous « localhost:5173 » : ailleurs, la
  régie s'ouvrirait vide.
- **Les lanceurs reconstruisent, puis servent.** Si la construction échoue, la
  version précédente sert quand même.
- **Un client fautif ne fait plus tomber le serveur.** Une trame invalide
  l'aurait arrêté, et la projection avec lui.
- **Un site ouvert sur la même machine est refusé.** Le relais croyait toute
  connexion locale ; une page web quelconque aurait pu écrire à l'écran. Il
  vérifie maintenant l'origine.
- **Node lit le TypeScript directement**, sans étape de construction pour le
  serveur, d'où Node 22.18 au minimum.

## L'application installée (Tauri) et le bug du §8

Écrit le 25 décembre 2026.

- **La fenêtre blanche du §8 est un interblocage documenté** : sous Windows,
  créer une fenêtre depuis une commande synchrone fige la boucle d'événements
  (documentation de `WebviewWindowBuilder`). Toutes les commandes sont donc
  `async`. La première tentative de l'époque était la bonne ; elle n'avait
  jamais été compilée. `scripts/essai-app.mjs` rejoue le geste sous un vrai
  Windows et demande au système si l'application répond.
- **Les pages passent par le serveur embarqué**, à la même adresse que la
  version navigateur : OBS n'a rien à changer, et aucun code d'affichage ne
  distingue les deux. Tauri les tient alors pour un site distant, sans droits :
  `capabilities/` n'accorde à chaque fenêtre que ses propres commandes.
- **Port 5173 fixe**, contre le 4599 incrémenté du §9 : une adresse qui change
  laisserait la source OBS dans le vide.
- **Pas de SQLite.** IndexedDB vit ici dans le dossier de l'application, hors
  d'atteinte d'un nettoyage de Chrome : le besoin est couvert.
- **Les versions sous droits ne sont pas dans l'installateur** construit par
  GitHub. Elles se déposent dans le dossier de l'application.
- **Fermer la régie ferme tout.** Une salle orpheline resterait figée sur le
  dernier verset.

## Stockage : IndexedDB plutôt que `localStorage` — fait

Écrit le 25 décembre 2026, avant l'enveloppe Tauri à la demande du responsable.
`localStorage` plafonnait vers 5 Mo : moins qu'une présentation.

- **Cela reste dans le navigateur.** Même profil, même effacement avec les
  données de navigation. Seul le plafond change ; sortir du navigateur, c'est
  Tauri.
- **Les réglages n'ont pas bougé.** L'incrustation les lit sans attente avant
  son premier affichage ; IndexedDB ne sait répondre qu'après, et le bandeau
  apparaîtrait un instant mal réglé.
- **Reprise au premier accès, sans effacer l'original.** Les cantiques tapés à
  la main valent la place qu'occupe leur copie dans `localStorage`. Cette copie
  est figée : elle ne reçoit pas les saisies ultérieures.
- **Une lecture échouée interdit l'écriture.** Une liste illisible paraît vide ;
  l'enregistrer avec un seul chant neuf effacerait les autres.
- **Un échec d'écriture se voit.** Il était avalé pour les cantiques. Une image
  refusée par le disque reste projetable, et la régie prévient.
- **Les images s'effacent après trente jours** sans servir, jamais tant qu'elles
  sont au déroulé.
- **La recompression au-delà de 1,5 Mo est gardée** : elle protège la salle
  distante, qui reçoit l'image par le Wi-Fi, et non le stockage.
- **Le déroulé reste en `sessionStorage`** : fermer l'onglet le vide toujours,
  sans quoi le culte précédent reviendrait la semaine suivante.

## Import de PowerPoint et d'images — fait

Écrit le 25 décembre 2026 selon la voie retenue plus bas, dont le raisonnement
reste valable. Ce qui a été tranché en chemin :

- **Réservé à la salle.** L'image ne voyage pas dans `slide`, seul champ que
  lit l'incrustation, mais dans `imageSalle`. Le bandeau s'efface donc sans
  qu'une ligne de l'incrustation ait changé, y compris sur une source OBS
  restée ouverte depuis une version antérieure. Voir `src/shared/diffusion.ts`.
- **L'import ne diffuse rien**, à la différence d'un verset trouvé : une
  présentation se prépare d'avance, et sa première diapositive n'a pas à
  recouvrir la lecture en cours.
- **L'identifiant se déduit du fichier** (nom, taille, date). La mémoire se
  perdait au rechargement (jusqu'au passage à IndexedDB) alors que le déroulé survit : réimporter les mêmes
  fichiers lui rend ses images, sans doublon. Le nom seul ne suffisait pas,
  PowerPoint appelant « Diapositive1 » la première de toutes ses présentations.
- **Le fichier d'origine est gardé intact** jusqu'à 1920 px et 1,5 Mo. Au-delà,
  JPEG à 0,92 et non 0,82 comme les fonds : l'image porte ici du texte.
- **La salle demande l'image** à la régie, d'abord par le `BroadcastChannel`,
  puis par le relais. Y passer d'emblée enverrait chaque diapositive à OBS, qui
  n'en fait rien. Mesuré sur des PNG de 6 Mo, du clic à l'image décodée : 47 à
  65 ms par le premier canal, 73 à 93 ms par le relais — sur une seule machine,
  donc sans le Wi-Fi.
- **L'image est entière, sur fond noir opaque**, jamais rognée : une
  diapositive porte du texte jusqu'à ses bords.

### Le raisonnement d'origine

Le §1 du document d'origine annonçait la « projection de verset biblique, de
powerpoint, d'image et de texte ». C'est la seule des quatre sources qui n'a
jamais été faite.

**Le rendu natif d'un `.pptx` est écarté.** L'archive s'ouvre sans peine — c'est
du XML zippé — mais la restituer fidèlement, avec ses polices, ses dispositions
et ses graphiques, revient à réimplémenter PowerPoint. Les bibliothèques qui le
promettent se trompent sur de vraies présentations, et elles se tromperaient
un dimanche matin, en direct.

**Voie retenue : l'export en images depuis PowerPoint**, puis l'import du lot
dans l'application, une diapositive par fichier. La fidélité est totale — c'est
le rendu de PowerPoint lui-même — et le travail réutilise la machinerie
d'images déjà écrite pour les fonds de salle. Six heures estimées.

Écartées : l'export en PDF rendu par `pdf.js` embarqué (douze heures, meilleure
ergonomie — un fichier au lieu de vingt ; à reprendre si l'export en lot pèse à
l'usage) et l'extraction du seul texte (huit heures, perd toute la mise en
forme).

**Stockage.** Une présentation de vingt diapositives en images pèse de 5 à
20 Mo ; `localStorage` plafonne vers 5 Mo et `STORE_LIMIT` des fonds de salle
occupe déjà 3,5 Mo. *Dépassé depuis, voir « Stockage » plus haut.* La présentation vivra donc **en mémoire, le temps d'un
culte**, réimportée à chaque fois. Ce n'est pas un pis-aller : un PowerPoint
sert à un culte, et le réimporter est le geste qu'on fait déjà pour le
préparer. IndexedDB (quatre heures de plus) lèverait la limite si le besoin
changeait.

Reste à trancher au moment de la faire : une diapositive pleine image masque la
caméra en incrustation, comme un fond de salle. Elle sera donc sans doute
réservée à la salle.

Voie retenue par le responsable le 13 décembre 2026, engagée le 25.

## Audit extérieur du 26 décembre 2026

Mené par une autre IA, en deux parties. Chaque constat a été
repris dans le code avant d'agir.

**Corrigé.** Un fichier de cantiques abîmé laissait la régie entièrement vide,
et de nouveau à chaque ouverture de l'onglet Cantiques puisqu'il était
enregistré : `src/songs/valides.ts` trie désormais l'import, le stockage et
`cantiques-ajouts.json`. Un chant dont une partie est illisible est refusé en
entier, et annoncé, plutôt que projeté amputé. Au chargement, l'entrée écartée
est copiée sous `songs.user.ecartes` avant tout enregistrement. L'import se défait. Un numéro
décimal est refusé. L'application propose toutes ses adresses réseau.

**Écarté, pour ne pas le redécouvrir :**

- *`setState` dans l'updater de `setItems`* : l'effet est le même joué une ou
  deux fois. Lire `items.length` au-dehors, comme proposé, viserait le mauvais
  passage si deux ajouts tombaient dans le même rendu.
- *`voisine` sans diapositive courante* : la diapositive chargée vient toujours
  du déroulé, le cas ne se présente pas.
- *`/` depuis la liste des versions* : revenir à la recherche après avoir
  choisi sa version est justement utile.
- *`Mutex` empoisonné* : aucune des sections tenues ne peut paniquer.
- *Relance sans fin d'une image perdue* : c'est elle qui fait réapparaître la
  diapositive dès qu'on la réimporte, sans rien toucher en salle.
- *Échec d'ouverture d'IndexedDB retenu* : voulu, et la régie demande déjà de
  recharger. Réessayer en silence mêlerait des lectures manquées à des
  écritures réussies.
- *Minuteries de `ProjectionPage`* : quelques nombres par image, sans effet.
- *Fondu absent entre deux parties identiques de l'incrustation* : le texte à
  l'écran est le même, et l'incrustation ne se modifie pas sans accord.
- *Casse de l'origine, taille des messages* : les navigateurs envoient l'hôte en
  minuscules ; le relais exige déjà le jeton hors de cette machine.

## Numéros Strong (26 décembre 2026)

En régie seulement. Des numéros au milieu d'un verset projeté gêneraient sa
lecture, et `strong` vit donc à part du texte : aucune sortie n'a eu à changer.

Les définitions viennent du lexique anglais de James Strong, seul trouvé sous
licence libre : les lexiques français sont sous droits revendiqués. Le
responsable a choisi de le faire traduire. Une entrée non traduite reste en
anglais et le dit, plutôt que de manquer.

Tout est traduit depuis le 26 décembre 2026, par une machine. Chaque définition
a été rapprochée des mots que Segond emploie pour le même numéro, ce qui a
révélé une douzaine d'erreurs, corrigées ; personne n'a relu l'ensemble.
