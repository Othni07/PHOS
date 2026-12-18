import assert from "node:assert/strict";
import { test } from "node:test";
import { battement, encoderService, lireService } from "./service.ts";

const surLeFil = (s: Parameters<typeof encoderService>[0]) =>
  JSON.parse(JSON.stringify(encoderService(s))) as unknown;

test("un battement de salle est reconnu comme tel", () => {
  assert.deepEqual(lireService(surLeFil(battement("salle"))), {
    quoi: "battement",
    sortie: "salle",
  });
});

test("un battement d'incrustation est reconnu comme tel", () => {
  assert.deepEqual(lireService(surLeFil(battement("incrustation"))), {
    quoi: "battement",
    sortie: "incrustation",
  });
});

test("un battement d'avant la séparation vaut pour l'incrustation", () => {
  // Une source OBS garde sa page en mémoire des semaines : elle émet encore
  // le battement sans « quoi » ni « sortie ». Le voyant de l'incrustation
  // doit continuer de s'allumer.
  assert.deepEqual(lireService({ __projecteur: "overlay-alive" }), {
    quoi: "battement",
    sortie: "incrustation",
  });
});

test("une demande d'image porte son identifiant", () => {
  assert.deepEqual(lireService(surLeFil({ quoi: "image-demande", id: "fond-7" })), {
    quoi: "image-demande",
    id: "fond-7",
  });
});

test("une réponse d'image sans données dit que l'image est introuvable", () => {
  // La salle distante doit pouvoir cesser d'attendre : un fond noir annoncé
  // vaut mieux qu'un fond noir qui ressemble à une panne.
  assert.deepEqual(
    lireService(surLeFil({ quoi: "image-reponse", id: "fond-7", dataUrl: null })),
    { quoi: "image-reponse", id: "fond-7", dataUrl: null },
  );
});

test("un message de service tronqué est écarté, pas deviné", () => {
  assert.equal(lireService({ __projecteur: "overlay-alive", quoi: "image-demande" }), null);
  assert.equal(lireService({ __projecteur: "overlay-alive", quoi: "image-reponse" }), null);
});

test("un message d'une version plus récente est ignoré, jamais pris pour un état", () => {
  // C'est toute la raison d'être du marqueur unique : une page ancienne doit
  // écarter ce qu'elle ne comprend pas plutôt que de l'afficher.
  assert.equal(lireService({ __projecteur: "overlay-alive", quoi: "chapitre" }), null);
});

test("un état n'est jamais pris pour un message de service", () => {
  // C'est l'erreur qui viderait l'écran de la salle en plein culte.
  assert.equal(lireService({ slide: null, salleVisible: true, itemIndex: 0 }), null);
});

test("ni null, ni un texte, ni un nombre ne passent pour un message de service", () => {
  for (const valeur of [null, undefined, "overlay-alive", 3, []]) {
    assert.equal(lireService(valeur), null);
  }
});
