# -*- coding: utf-8 -*-
"""Cherche les refrains que la conversion n'a pas su marquer.

Le document Word d'origine ne distinguait pas les refrains : sur 391 parties,
388 sont rangées comme des strophes. L'étiquette n'est jamais projetée (§11),
donc rien ne casse — mais l'éditeur ment à l'opérateur, et un refrain qu'on
croit être une strophe se réordonne mal.

Quatre formes sont cherchées :

  A. une partie entière reprise telle quelle plus bas dans le même chant ;
  A'. deux parties qui se recouvrent largement sans être identiques ;
  B. un bloc de lignes recollé à la fin de chaque strophe ;
  C. le même bloc recollé en tête.

La portée de ce procédé est limitée, et il vaut mieux le savoir d'avance : il
ne voit un refrain que s'il se répète. Or 29 chants du recueil n'ont qu'une
seule partie, et 53 en ont deux — souvent la version française et la version
anglaise du même texte, pas un couplet et un refrain. Un refrain qui ne figure
qu'une fois dans le document source est hors d'atteinte, quel que soit le
raffinement de la détection.

Ce script ne modifie rien. Il écrit un rapport à relire, parce que seule une
oreille qui connaît le recueil peut trancher — un couplet qui se termine par
la même exclamation n'est pas un refrain.

    python -I scripts/refrains.py public/data/cantiques.json refrains.md
"""

import io
import json
import sys
import unicodedata

# Sous ce nombre de lignes, un bloc commun n'est qu'une rime partagée. Deux
# lignes identiques en fin de strophe arrivent dans n'importe quel cantique.
MIN_LIGNES = 2
# Un bloc trop court en caractères est un refrain douteux, même sur 2 lignes.
MIN_CARS = 40
# Recouvrement minimal entre deux parties pour les tenir pour la même, à une
# variante près. Sous ce seuil, ce sont deux couplets qui riment.
RECOUVREMENT = 0.6


def pliee(ligne):
    """Forme comparable : sans casse, sans accents, sans ponctuation ni (2X)."""
    texte = unicodedata.normalize("NFD", ligne.lower())
    texte = "".join(c for c in texte if unicodedata.category(c) != "Mn")
    return "".join(c for c in texte if c.isalnum() or c == " ").split()


def lignes(partie):
    return [l for l in partie["body"].split("\n") if l.strip()]


def suffixe_commun(blocs):
    """Plus long bloc de lignes partagé par la fin de tous les blocs."""
    n = 0
    while True:
        k = n + 1
        if any(len(b) < k for b in blocs):
            return n
        ref = pliee(blocs[0][-k])
        if not ref or any(pliee(b[-k]) != ref for b in blocs[1:]):
            return n
        n = k


def prefixe_commun(blocs):
    n = 0
    while True:
        k = n + 1
        if any(len(b) < k for b in blocs):
            return n
        ref = pliee(blocs[0][k - 1])
        if not ref or any(pliee(b[k - 1]) != ref for b in blocs[1:]):
            return n
        n = k


def assez(bloc):
    return len(bloc) >= MIN_LIGNES and sum(len(l) for l in bloc) >= MIN_CARS


def analyse(chant):
    """Rend (forme, bloc, indices des parties concernées) ou None."""
    parties = chant["parts"]
    if len(parties) < 2:
        return None

    # A — une partie entière reprise telle quelle.
    vues = {}
    for i, p in enumerate(parties):
        cle = tuple(tuple(pliee(l)) for l in lignes(p))
        vues.setdefault(cle, []).append(i)
    repetees = [idx for idx in vues.values() if len(idx) > 1]
    if repetees:
        idx = max(repetees, key=len)
        return ("A", lignes(parties[idx[0]]), idx)

    # A' — deux parties qui disent la même chose à une variante près. Un
    # refrain recopié à la main dérive : une majuscule, un « ô » ajouté.
    ensembles = [set(tuple(pliee(l)) for l in lignes(p)) for p in parties]
    meilleur = None
    for i in range(len(parties)):
        for j in range(i + 1, len(parties)):
            a, b = ensembles[i], ensembles[j]
            if not a or not b:
                continue
            commun = len(a & b)
            if commun < MIN_LIGNES:
                continue
            taux = commun / min(len(a), len(b))
            if taux >= RECOUVREMENT and (meilleur is None or taux > meilleur[0]):
                meilleur = (taux, [i, j])
    if meilleur:
        return ("A2", lignes(parties[meilleur[1][0]]), meilleur[1])

    # B et C — un bloc recollé à chaque strophe. On n'examine que les parties
    # déjà rangées comme strophes : un refrain déjà marqué n'est pas en cause.
    strophes = [i for i, p in enumerate(parties) if p["kind"] == "strophe"]
    if len(strophes) < 2:
        return None
    blocs = [lignes(parties[i]) for i in strophes]

    n = suffixe_commun(blocs)
    if n and assez(blocs[0][-n:]):
        return ("B", blocs[0][-n:], strophes)

    n = prefixe_commun(blocs)
    if n and assez(blocs[0][:n]):
        return ("C", blocs[0][:n], strophes)

    return None


def principal(source, destination):
    recueil = json.load(io.open(source, encoding="utf-8"))
    chants = recueil["songs"]

    trouves = []
    for chant in chants:
        r = analyse(chant)
        if r:
            trouves.append((chant, r))

    par_forme = {"A": [], "A2": [], "B": [], "C": []}
    for chant, (forme, bloc, idx) in trouves:
        par_forme[forme].append((chant, bloc, idx))

    out = io.open(destination, "w", encoding="utf-8", newline="\n")
    w = out.write

    w("# Refrains probables du recueil CMR\n\n")
    w("Produit par `scripts/refrains.py`. **Rien n'a été modifié.**\n\n")
    w(
        "Le document Word d'origine ne marquait pas les refrains : sur %d parties,\n"
        "%d sont rangées comme des strophes. Ce rapport propose ce qui en est\n"
        "probablement un, et attend votre arbitrage.\n\n"
        % (
            sum(len(c["parts"]) for c in chants),
            sum(1 for c in chants for p in c["parts"] if p["kind"] == "strophe"),
        )
    )
    w("| Forme | Ce qui a été vu | Chants |\n| --- | --- | --- |\n")
    w(
        "| A | une partie entière reprise telle quelle plus bas | %d |\n"
        % len(par_forme["A"])
    )
    w(
        "| A' | deux parties qui se recouvrent sans être identiques | %d |\n"
        % len(par_forme["A2"])
    )
    w(
        "| B | un bloc recollé à la **fin** de chaque strophe | %d |\n"
        % len(par_forme["B"])
    )
    w(
        "| C | un bloc recollé en **tête** de chaque strophe | %d |\n"
        % len(par_forme["C"])
    )
    w("| — | rien trouvé | %d |\n\n" % (len(chants) - len(trouves)))
    w(
        "Pour chaque chant : le bloc proposé, et ce qu'il adviendrait des parties.\n"
        "Un couplet qui se termine par la même exclamation n'est pas un refrain —\n"
        "c'est exactement ce que ce rapport ne sait pas distinguer.\n\n"
    )

    titres = {
        "A": "## Forme A — une partie reprise telle quelle",
        "A2": "## Forme A' — deux parties presque identiques",
        "B": "## Forme B — un bloc recollé en fin de strophe",
        "C": "## Forme C — un bloc recollé en tête de strophe",
    }
    explications = {
        "A": "Les occurrences en trop disparaissent, une seule partie « refrain » les remplace.",
        "A2": (
            "Les deux disent la même chose à une variante près — un refrain recopié"
            " à la main dérive. **C'est la forme la moins sûre du rapport** : il faut"
            " lire les deux et décider si l'écart est une faute de saisie ou un"
            " second couplet."
        ),
        "B": "Le bloc est retiré de la fin de chaque strophe et devient une partie « refrain ».",
        "C": "Le bloc est retiré du début de chaque strophe et devient une partie « refrain ».",
    }

    for forme in ("A", "A2", "B", "C"):
        groupe = par_forme[forme]
        if not groupe:
            continue
        w(titres[forme] + "\n\n" + explications[forme] + "\n\n")
        for chant, bloc, idx in groupe:
            numero = chant.get("number")
            w(
                "### %s%s\n\n"
                % (chant["title"], " — n° %d" % numero if numero else "")
            )
            w("Parties concernées : %s sur %d.\n\n" % (
                ", ".join(str(i + 1) for i in idx), len(chant["parts"])))
            w("```\n" + "\n".join(bloc) + "\n```\n\n")
            if forme in ("B", "C"):
                reste = lignes(chant["parts"][idx[0]])
                reste = reste[: -len(bloc)] if forme == "B" else reste[len(bloc):]
                w("Ce qui resterait de la partie %d :\n\n" % (idx[0] + 1))
                w("```\n" + ("\n".join(reste) if reste else "(rien)") + "\n```\n\n")

    muets = [c for c in chants if not any(c is x for x, _ in trouves)]
    w("## Chants où rien n'a été trouvé — %d\n\n" % len(muets))
    seules = sum(1 for c in chants if len(c["parts"]) == 1)
    paires = sum(1 for c in chants if len(c["parts"]) == 2)
    w(
        "La détection ne voit un refrain que s'il **se répète**. Trois situations\n"
        "lui échappent par construction :\n\n"
        "- **%d chants n'ont qu'une seule partie.** Rien à comparer.\n"
        "- **%d chants en ont deux**, et c'est souvent la version française et la\n"
        "  version anglaise du même texte, pas un couplet et un refrain.\n"
        "- **Un refrain qui ne figure qu'une fois** dans le document source est hors\n"
        "  d'atteinte, quel que soit le raffinement du procédé.\n\n"
        "Ces %d chants sont donc à relire à l'oreille, ou à laisser tels quels :\n"
        "l'étiquette n'étant jamais projetée (§11), rien ne casse en attendant.\n\n"
        % (seules, paires, len(muets))
    )
    for c in muets:
        numero = c.get("number")
        w("- %s%s — %d partie(s)\n" % (
            c["title"], " (n° %d)" % numero if numero else "", len(c["parts"])))

    out.close()
    print("%d chants analysés, %d propositions" % (len(chants), len(trouves)))
    print("  A %d · A' %d · B %d · C %d · rien %d" % (
        len(par_forme["A"]), len(par_forme["A2"]),
        len(par_forme["B"]), len(par_forme["C"]), len(muets)))
    print("rapport : %s" % destination)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(2)
    principal(sys.argv[1], sys.argv[2])
