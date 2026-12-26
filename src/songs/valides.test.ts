import assert from "node:assert/strict";
import { test } from "node:test";
import { listSongs } from "./listing.ts";
import { trierChants } from "./valides.ts";

const bon = { id: "a", title: "Un chant", parts: [{ kind: "strophe", number: 1, body: "x" }] };

test("un fichier abîmé ne laisse passer que les chants utilisables", () => {
  const { chants, ecartes } = trierChants([
    bon,
    {},
    null,
    "texte",
    { id: "quel-ami-fidele" },
    { ...bon, id: "b", title: 12 },
    { ...bon, id: "c", parts: [] },
  ]);
  assert.deepEqual(chants, [bon]);
  assert.equal(ecartes.length, 6);
  assert.equal(listSongs(null, chants).length, 1);
});

test("un chant dont une partie est illisible est refusé, jamais amputé", () => {
  const abime = { ...bon, parts: [...bon.parts, { kind: "couplet", body: "y" }] };
  const { chants, ecartes } = trierChants([abime]);
  assert.equal(chants.length, 0);
  // Rendu intact : c'est ce que le stockage met de côté.
  assert.deepEqual(ecartes, [abime]);
});

test("un champ facultatif mal formé se retire sans perdre les paroles", () => {
  const { chants } = trierChants([{ ...bon, number: "12", order: "s1", author: "Budry" }]);
  assert.deepEqual(chants, [{ ...bon, author: "Budry" }]);
});

test("le même identifiant deux fois ne donne qu'un chant, le dernier", () => {
  const { chants } = trierChants([bon, { ...bon, title: "Corrigé" }]);
  assert.deepEqual(chants.map((c) => c.title), ["Corrigé"]);
});
