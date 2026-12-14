# Maquettes — direction B, « le contrepoint calme »

Sortie du travail de design, récupérée depuis l'artifact source. Rien n'est
encore appliqué au code.

## Ce qu'il y a ici

| Chemin | Contenu |
| ------ | ------- |
| `components/*/preview.html` | les maquettes, en HTML autonome |
| `captures/` | les mêmes, rendues en image |
| `tokens.json` | les jetons, lisibles par un outil |
| `../CSS-CONSOLE.md` | le CSS complet, à reprendre |

## Les voir

Le volet de navigateur rend ces fichiers en instantané statique. Pour les
parcourir vraiment :

```
python -m http.server 5399 --bind 127.0.0.1
```

puis <http://127.0.0.1:5399/components/Console1440/preview.html>.

## Les polices ne sont pas versionnées

Les maquettes appellent `fonts/atkinson-next-400.woff2` et `-600.woff2`
(**Atkinson Hyperlegible Next**, sous-ensemble latin). Les fichiers sont sur la
machine mais **écartés du dépôt** : la police est sous licence SIL OFL 1.1, qui
exige que le texte de la licence accompagne toute redistribution. Le dépôt
étant public, il faut déposer `OFL.txt` à côté des `.woff2` **avant** de les
versionner.

Sans les polices, les maquettes retombent sur la pile système : les
proportions bougent un peu, la mise en page tient.
