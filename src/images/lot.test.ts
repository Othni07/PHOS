import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../types.ts";
import {
  ajouterLot,
  diapositive,
  estDiapositive,
  identifiant,
  JOURS_GARDEES,
  perimees,
  trierParNom,
} from "./lot.ts";

const lot = (...noms: string[]) => noms.map((n) => diapositive(`diapo-${n}`, `${n}.PNG`));
const verset: Item = {
  id: "v",
  kind: "verset",
  label: "Jean 3.16",
  slides: [{ kind: "verset", reference: "Jean 3.16", body: "Car Dieu" }],
};

test("la diapositive 10 vient après la 2", () => {
  const noms = ["Diapositive10.PNG", "Diapositive2.PNG", "diapositive1.PNG"];
  assert.deepEqual(
    trierParNom(noms.map((name) => ({ name }))).map((f) => f.name),
    ["diapositive1.PNG", "Diapositive2.PNG", "Diapositive10.PNG"],
  );
});

test("un même fichier garde son identifiant, un fichier retouché en change", () => {
  const f = { name: "Diapositive1.PNG", size: 10, lastModified: 5 };
  assert.equal(identifiant(f), identifiant({ ...f }));
  assert.notEqual(identifiant(f), identifiant({ ...f, lastModified: 6 }));
  assert.equal(estDiapositive(identifiant(f)), true);
  assert.equal(estDiapositive("fond-abc"), false);
});

test("seules s'effacent les images anciennes et absentes du déroulé", () => {
  const jour = 86_400_000;
  const maintenant = 100 * jour;
  const vieille = maintenant - (JOURS_GARDEES + 1) * jour;
  const dates = { "diapo-a": vieille, "diapo-b": vieille, "diapo-c": maintenant - jour };
  assert.deepEqual(perimees(dates, new Set(["diapo-b"]), maintenant), ["diapo-a"]);
});

test("le lot se range en fin de déroulé, sans décaler ce qui précède", () => {
  const items = ajouterLot([verset], lot("a", "b"), "x");
  assert.equal(items[0], verset);
  assert.equal(items[1].kind, "image");
  assert.deepEqual(items[1].slides.map((s) => s.reference), ["a", "b"]);
});

test("réimporter les mêmes fichiers ne double pas le déroulé", () => {
  const items = ajouterLot([], lot("a", "b"), "x");
  assert.equal(ajouterLot(items, lot("a", "b"), "y"), items);
  assert.equal(ajouterLot(items, lot("a", "c"), "y").length, 2);
});

test("deux présentations se distinguent, une image seule porte son nom", () => {
  let items = ajouterLot([], lot("a", "b"), "1");
  items = ajouterLot(items, lot("c", "d"), "2");
  items = ajouterLot(items, lot("affiche"), "3");
  assert.deepEqual(items.map((i) => i.label), ["Présentation", "Présentation 2", "affiche"]);
});
