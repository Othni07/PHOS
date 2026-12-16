import assert from "node:assert/strict";
import { test } from "node:test";
import { battement, lireBattement } from "./battement.ts";

test("un battement de salle est reconnu comme tel", () => {
  assert.equal(lireBattement(battement("salle")), "salle");
});

test("un battement d'incrustation est reconnu comme tel", () => {
  assert.equal(lireBattement(battement("incrustation")), "incrustation");
});

test("un battement d'avant la séparation vaut pour l'incrustation", () => {
  // Une source OBS garde sa page en mémoire des semaines : elle émet encore
  // le battement sans champ « sortie ». Le voyant de l'incrustation doit
  // continuer de s'allumer.
  assert.equal(
    lireBattement({ __projecteur: "overlay-alive" }),
    "incrustation",
  );
});

test("un état n'est jamais pris pour un battement", () => {
  // C'est l'erreur qui viderait l'écran de la salle en plein culte.
  const etat = { slide: null, salleVisible: true, itemIndex: 0 };
  assert.equal(lireBattement(etat), null);
});

test("ni null, ni un texte, ni un nombre ne passent pour un battement", () => {
  for (const valeur of [null, undefined, "overlay-alive", 3, []]) {
    assert.equal(lireBattement(valeur), null);
  }
});

test("une sortie inconnue retombe sur l'incrustation plutôt que de disparaître", () => {
  // Mieux vaut un voyant allumé pour la mauvaise sortie qu'une page vivante
  // que la régie croit absente : le second cas se lit comme une panne.
  assert.equal(
    lireBattement({ __projecteur: "overlay-alive", sortie: "régie" }),
    "incrustation",
  );
});
