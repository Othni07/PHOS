import assert from "node:assert/strict";
import { test } from "node:test";
import type { ShowState, Slide } from "../types.ts";
import { incrustationDiffuse, pourDiffusion, salleDiffuse } from "./diffusion.ts";
import { defaultAppearance } from "./appearance.ts";
import { defaultBackground, defaultTicker } from "./settings.ts";

const image: Slide = { kind: "image", reference: "Diapositive1", body: "", image: "diapo-1" };
const verset: Slide = { kind: "verset", reference: "Jean 3.16", body: "Car Dieu" };
const etat = (slide: Slide | null): ShowState => ({
  slide,
  imageSalle: null,
  itemIndex: 0,
  slideIndex: 0,
  appearance: defaultAppearance,
  background: defaultBackground,
  ticker: defaultTicker,
  tailleSalle: 1,
  visAVis: false,
  salleVisible: true,
  incrustationVisible: true,
});

test("une image ne laisse rien à lire à l'incrustation", () => {
  const diffuse = pourDiffusion(etat(image));
  assert.equal(diffuse.slide, null);
  assert.equal(diffuse.imageSalle, "diapo-1");
  assert.equal(salleDiffuse(diffuse), true);
  assert.equal(incrustationDiffuse(diffuse), false);
});

test("un verset part aux deux sorties et chasse l'image précédente", () => {
  const diffuse = pourDiffusion({ ...etat(verset), imageSalle: "diapo-1" });
  assert.equal(diffuse.slide, verset);
  assert.equal(diffuse.imageSalle, null);
  assert.equal(incrustationDiffuse(diffuse), true);
});

test("salle coupée, une image n'est diffusée nulle part", () => {
  const diffuse = pourDiffusion({ ...etat(image), salleVisible: false });
  assert.equal(salleDiffuse(diffuse) || incrustationDiffuse(diffuse), false);
});
