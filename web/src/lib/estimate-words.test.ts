import { test } from "node:test";
import assert from "node:assert/strict";
import { STANDARD_NOTE, emptyTitle, promisesEstimateLater, titleFromLines } from "./estimate-words.ts";
import { draftToRows, type Draft } from "./packs/draft.ts";

test("notes that promise an estimate later are caught, in both languages", () => {
  for (const s of [
    "Thank you for considering us for your project. We'll send you a detailed estimate as soon as we confirm the job details.",
    "We’ll get you a quote soon.",
    "We will follow up with your estimate.",
    "Gracias por considerarnos. Le enviaremos un presupuesto detallado en cuanto confirmemos los detalles.",
    "Le enviaremos muy pronto su cotización.",
    "Vamos a prepararle un estimado.",
  ]) assert.ok(promisesEstimateLater(s), s);
  for (const s of [
    STANDARD_NOTE.es,
    STANDARD_NOTE.en,
    "Thank you for the opportunity. Here is your estimate.",
    "We will prepare the walls and paint both bedrooms.",
    "Gracias por la oportunidad. Aquí está su presupuesto. Dejaremos todo limpio.",
  ]) assert.ok(!promisesEstimateLater(s), s);
});

test("titles that say nothing about the work are caught", () => {
  for (const s of ["New estimate", "Nuevo estimado", "Presupuesto", "Your project", "Trabajo pendiente"]) assert.ok(emptyTitle(s), s);
  for (const s of ["Interior painting", "New fence", "Pintar la sala", "Kitchen project", "Trabajo de pintura"]) assert.ok(!emptyTitle(s), s);
});

test("the title comes from the biggest labor line, without its unit", () => {
  const line = (kind: string, description: string, description_customer: string, unit_price_cents: number) => ({ kind, description, description_customer, quantity: 10, unit_price_cents });
  assert.deepEqual(
    titleFromLines([
      line("material", "Pintura (galón)", "Paint (gallon)", 9000),
      line("labor", "Limpieza", "Cleanup", 100),
      line("labor", "Pintura interior (por pie²)", "Interior painting (per sq ft)", 2500),
    ]),
    { owner: "Pintura interior", customer: "Interior painting" },
  );
  assert.deepEqual(titleFromLines([line("material", "Mulch", "", 100)]), { owner: "Mulch", customer: "Mulch" });
});

test("a draft made from few details never leaves a placeholder title or note", () => {
  const d: Draft = {
    title: "New estimate", calculators: [], extra_lines: [], assumptions: [], question: "What is the job?",
    message: "Thank you for considering us for your project. We'll send you a detailed estimate as soon as we confirm the job details.",
  };
  const en = draftToRows(d, "en", {}, {}, "estimate for michael", [], "en");
  assert.equal(en.title, "");
  assert.equal(en.message, STANDARD_NOTE.en);
  const es = draftToRows({ ...d, title: "Nuevo estimado", message: "Le enviaremos un presupuesto detallado pronto." }, "en", {}, {}, "un estimado", [], "es");
  assert.equal(es.title, "");
  assert.equal(es.message, STANDARD_NOTE.es);
  const real = draftToRows({ ...d, title: "Interior painting", message: "Thank you! We'll leave everything clean." }, "en", {}, {}, "x", [], "en");
  assert.equal(real.title, "Interior painting");
  assert.equal(real.message, "Thank you! We'll leave everything clean.");
});
