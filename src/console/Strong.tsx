import type { BibleData } from "../bible/bible.ts";
import { booksById } from "../bible/books.ts";
import { morceler } from "../bible/strong.ts";
import "./Strong.css";

interface StrongProps {
  data: BibleData;
  bookId: string;
  chapter: number;
  verses: number[];
}

/** Les numéros Strong d'un passage, sous les yeux de l'opérateur seulement. */
export function Strong({ data, bookId, chapter, verses }: StrongProps) {
  const textes = data.books[bookId]?.[chapter - 1];
  const numeros = data.strong?.[bookId]?.[chapter - 1];
  if (!textes || !numeros) return null;
  const book = booksById.get(bookId);

  return (
    <section className="strong" aria-label="Numéros Strong">
      <h3 className="strong__titre">
        Strong · {book?.refName ?? book?.name} {chapter}
      </h3>
      {verses.map((n) => (
        <p key={n} className="strong__verset">
          <span className="strong__rang">{n}</span>
          {morceler(textes[n - 1] ?? "", numeros[n - 1] ?? []).map((m, i) => (
            <span key={i}>
              {m.texte}
              {m.numeros.length > 0 && (
                <span className="strong__numero">{m.numeros.join(" ")}</span>
              )}
            </span>
          ))}
        </p>
      ))}
      {data.credit && <p className="strong__credit">{data.credit}</p>}
    </section>
  );
}
