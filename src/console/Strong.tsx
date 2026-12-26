import { useState } from "react";
import type { BibleData } from "../bible/bible.ts";
import { booksById } from "../bible/books.ts";
import { loadLexique } from "../bible/load.ts";
import { cleLexique, morceler, type Lexique } from "../bible/strong.ts";
import "./Strong.css";

interface StrongProps {
  data: BibleData;
  bookId: string;
  chapter: number;
  verses: number[];
}

/** Les numéros Strong d'un passage, sous les yeux de l'opérateur seulement. */
export function Strong({ data, bookId, chapter, verses }: StrongProps) {
  const [choisi, setChoisi] = useState<string | null>(null);
  const [lexique, setLexique] = useState<Lexique | null>(null);
  const [erreur, setErreur] = useState(false);

  function definir(numero: string) {
    setChoisi((actuel) => (actuel === numero ? null : numero));
    setErreur(false);
    loadLexique().then(setLexique, () => setErreur(true));
  }

  const textes = data.books[bookId]?.[chapter - 1];
  const numeros = data.strong?.[bookId]?.[chapter - 1];
  if (!textes || !numeros) return null;
  const book = booksById.get(bookId);
  const entree = choisi ? lexique?.mots[cleLexique(choisi)] : undefined;

  return (
    <section className="strong" aria-label="Numéros Strong">
      <h3 className="strong__titre">
        Strong · {book?.refName ?? book?.name} {chapter}
      </h3>
      {choisi && (
        <div className="strong__definition" aria-live="polite">
          {entree ? (
            <>
              <span className="strong__mot">{entree[0]}</span> <em>{entree[1]}</em> ·{" "}
              {choisi}
              <p className="strong__sens" lang={entree[3]}>
                {entree[2]}
                {entree[3] && <span className="strong__attente"> (pas encore traduit)</span>}
              </p>
            </>
          ) : erreur ? (
            "Le lexique n'a pas pu être lu."
          ) : lexique ? (
            `Pas de définition pour ${choisi}.`
          ) : (
            "Chargement du lexique…"
          )}
        </div>
      )}
      {verses.map((n) => (
        <p key={n} className="strong__verset">
          <span className="strong__rang">{n}</span>
          {morceler(textes[n - 1] ?? "", numeros[n - 1] ?? []).map((m, i) => (
            <span key={i}>
              {m.texte}
              {m.numeros.length > 0 && (
                <span className="strong__numeros">
                  {m.numeros.map((numero, k) => (
                    <button
                      key={k}
                      type="button"
                      className={`strong__numero${numero === choisi ? " strong__numero--choisi" : ""}`}
                      onClick={(e) => {
                        definir(numero);
                        // Espace fait avancer la projection : il ne doit pas
                        // rouvrir la définition à la place.
                        e.currentTarget.blur();
                      }}
                      title="Voir la définition"
                    >
                      {numero}
                    </button>
                  ))}
                </span>
              )}
            </span>
          ))}
        </p>
      ))}
      {data.credit && <p className="strong__credit">{data.credit}</p>}
      {entree && <p className="strong__credit">{lexique?.credit}</p>}
    </section>
  );
}
