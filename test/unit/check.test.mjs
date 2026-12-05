// Vérification des réponses : normalisation, tolérance aux fautes, messages ciblés.
import { test } from "node:test";
import assert from "node:assert/strict";
import core from "../../public/core.js";

const { C, byId, norm, lev, check } = core;
const FR = byId.get("250"), PL = byId.get("616"), UA = byId.get("804"), MT = byId.get("470");

test("norm ignore la casse, les accents, la ponctuation et l'article", () => {
  assert.equal(norm("  Chișinău "), "chisinau");
  assert.equal(norm("Bosnie-Herzégovine"), "bosnie herzegovine");
  assert.equal(norm("La Valette"), "valette");
  assert.equal(norm("l'Islande"), "islande");
  assert.equal(norm("Saint-Siège"), "saint siege");
  assert.equal(norm(""), "");
});

test("lev compte les éditions", () => {
  assert.equal(lev("pologne", "pologne"), 0);
  assert.equal(lev("pologne", "polognee"), 1);
  assert.equal(lev("pologne", "plogne"), 1);
  assert.equal(lev("", "abc"), 3);
});

test("mode Pays : bonne réponse, alias, faute de frappe, autre pays, inconnu, vide", () => {
  assert.equal(check("France", FR, "pays"), "ok");
  assert.equal(check("FRANCE", FR, "pays"), "ok");
  assert.equal(check("hollande", byId.get("528"), "pays"), "ok");
  assert.equal(check("République tchèque", byId.get("203"), "pays"), "ok");
  assert.equal(check("RDC", byId.get("180"), "pays"), "ok");
  assert.equal(check("Myanmar", byId.get("104"), "pays"), "ok");
  assert.equal(check("cote d'ivoire", byId.get("384"), "pays"), "ok");
  assert.equal(check("Polgne", PL, "pays"), "typo");
  assert.equal(check("Allemagne", FR, "pays"), "other");
  assert.equal(check("Paris", FR, "pays"), "bad");
  assert.equal(check("xyz", FR, "pays"), "bad");
  assert.equal(check("   ", FR, "pays"), "empty");
});

test("mode Capitales : bonne réponse, nom local, autre capitale, nom de pays", () => {
  assert.equal(check("Paris", FR, "cap"), "ok");
  assert.equal(check("Kiev", UA, "cap"), "ok");
  assert.equal(check("Kyiv", UA, "cap"), "ok");
  assert.equal(check("Pékin", byId.get("156"), "cap"), "ok");
  assert.equal(check("beijing", byId.get("156"), "cap"), "ok");
  assert.equal(check("Le Caire", byId.get("818"), "cap"), "ok");
  assert.equal(check("La Paz", byId.get("068"), "cap"), "ok");   // Bolivie : deux capitales
  assert.equal(check("la valette", MT, "cap"), "ok");
  assert.equal(check("Valletta", MT, "cap"), "ok");
  assert.equal(check("Varsovi", PL, "cap"), "typo");
  assert.equal(check("Berlin", FR, "cap"), "other");
  assert.equal(check("France", FR, "cap"), "country");
  // capitale homonyme du pays : la réponse est juste
  assert.equal(check("Luxembourg", byId.get("442"), "cap"), "ok");
});

test("les modes Formes et Drapeaux attendent un nom de pays", () => {
  for (const kind of ["shape", "flag"]) {
    assert.equal(check("France", FR, kind), "ok");
    assert.equal(check("Paris", FR, kind), "bad");
  }
});

test("chaque nom et chaque alias est accepté pour son pays", () => {
  for (const c of C) {
    for (const n of [c.name, ...c.alt]) assert.equal(check(n, c, "pays"), "ok", `${n} → ${c.name}`);
    for (const n of [c.cap, ...c.capAlt]) assert.equal(check(n, c, "cap"), "ok", `${n} → capitale de ${c.name}`);
  }
});

test("le nom exact d'un autre pays n'est jamais accepté", () => {
  for (const a of C) for (const b of C) {
    if (a === b) continue;
    assert.equal(check(b.name, a, "pays"), "other", `${b.name} pour ${a.name}`);
    if (norm(b.cap) !== norm(a.cap)) assert.equal(check(b.cap, a, "cap"), "other", `${b.cap} pour ${a.cap}`);
  }
});

test("une faute de frappe ambiguë ou plus proche d'un autre pays est refusée", () => {
  const NE = byId.get("562"), NG = byId.get("566");
  assert.equal(check("Nigerria", NG, "pays"), "typo");
  assert.equal(check("Nigerria", NE, "pays"), "bad");    // c'est Nigeria qui est visé
  assert.equal(check("Nigerr", NE, "pays"), "typo");
  assert.equal(check("Nigerr", NG, "pays"), "bad");
  assert.equal(check("Nigeri", NG, "pays"), "bad");      // à égale distance de Niger et de Nigeria
  assert.equal(check("Nigéria", NE, "pays"), "other");
  assert.equal(check("Guiné", byId.get("624"), "pays"), "bad");   // presque « Guinée », pas Guinée-Bissau
});

test("la tolérance ne transforme pas un pays voisin par le nom en bonne réponse", () => {
  // paires proches : chacune doit rester une erreur (« other »), pas une faute de frappe
  const pairs = [["Slovénie", "703"], ["Slovaquie", "705"], ["Autriche", "039"], ["Islande", "372"], ["Irlande", "352"]];
  for (const [guess, id] of pairs) {
    const target = byId.get(id);
    if (!target) continue;
    assert.notEqual(check(guess, target, "pays"), "ok");
    assert.notEqual(check(guess, target, "pays"), "typo", `${guess} accepté pour ${target.name}`);
  }
});
