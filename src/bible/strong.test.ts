import assert from "node:assert/strict";
import { test } from "node:test";
import { cleLexique, morceler, type MotStrong } from "./strong.ts";

const verset = "Au commencement, Dieu créa";
const mots: MotStrong[] = [
  [0, 15, "H7225"],
  [17, 4, "H430"],
  [22, 4, "H1254 H853"],
];

test("chaque mot garde ses numéros, et le verset reste intact", () => {
  const morceaux = morceler(verset, mots);
  assert.equal(morceaux.map((m) => m.texte).join(""), verset);
  assert.deepEqual(morceaux.at(-1), { texte: "créa", numeros: ["H1254", "H853"] });
});

test("un mot non traduit porte son numéro sans rien ajouter au texte", () => {
  const morceaux = morceler("Dieu", [[0, 4, "H430"], [4, 0, "H853"]]);
  assert.deepEqual(morceaux, [
    { texte: "Dieu", numeros: ["H430"] },
    { texte: "", numeros: ["H853"] },
  ]);
});

test("un verset sans numéro sort d'un seul tenant", () => {
  assert.deepEqual(morceler("Amen", []), [{ texte: "Amen", numeros: [] }]);
});

test("un numéro de la Bible trouve son entrée dans le lexique", () => {
  assert.deepEqual(["G0025", "H7225", "H1254a"].map(cleLexique), ["G25", "H7225", "H1254"]);
});
