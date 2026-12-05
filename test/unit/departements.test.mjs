// Les départements : données, réponses acceptées, modes, frontières.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import * as topojson from "topojson-client";
import core from "../../public/core.js";

const { D, byId, DEP_MODES, MODES, INSETS, check, poolFor, kindFor, modesOf, norm, depNames, prefs } = core;
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const dep = code => byId.get("D" + code);

test("101 départements : 96 de métropole (dont 2A et 2B) et 5 d'outre-mer", () => {
  assert.equal(D.length, 101);
  assert.equal(new Set(D.map(d => d.code)).size, 101);
  assert.ok(dep("2A") && dep("2B") && !dep("20"));
  assert.deepEqual(D.filter(d => d.code.length === 3).map(d => d.code), ["971", "972", "973", "974", "976"]);
  assert.deepEqual(INSETS.dep, ["D971", "D972", "D973", "D974", "D976"]);
  for (const d of D) assert.ok(d.name && d.cap, d.code);
});

test("aucun nom ni préfecture partagé entre deux départements", () => {
  for (const [label, list] of [["nom", d => [d.name, ...d.alt]], ["préfecture", d => [d.cap, ...d.capAlt]]]) {
    const owner = new Map();
    for (const d of D) for (const n of list(d)) {
      const k = norm(n), prev = owner.get(k);
      assert.ok(!prev || prev === d, `${label} « ${n} » partagé entre ${prev?.name} et ${d.name}`);
      owner.set(k, d);
    }
  }
  assert.equal(depNames.size >= 101 && prefs.size >= 101, true);
});

test("mode Nom : le nom ou le numéro, avec ou sans zéro", () => {
  assert.equal(check("Gironde", dep("33"), "dnom"), "ok");
  assert.equal(check("33", dep("33"), "dnom"), "ok");
  assert.equal(check("1", dep("01"), "dnom"), "ok");
  assert.equal(check("01", dep("01"), "dnom"), "ok");
  assert.equal(check("2a", dep("2A"), "dnom"), "ok");
  assert.equal(check("la reunion", dep("974"), "dnom"), "ok");
  assert.equal(check("cote d or", dep("21"), "dnom"), "ok");
  assert.equal(check("34", dep("33"), "dnom"), "other");
  assert.equal(check("Girond", dep("33"), "dnom"), "typo");
  // Loire et Loiret ne se confondent pas
  assert.equal(check("Loiret", dep("42"), "dnom"), "other");
  assert.equal(check("Loire", dep("45"), "dnom"), "other");
});

test("mode Numéro : seul le numéro est accepté, un nom est signalé", () => {
  assert.equal(check("33", dep("33"), "dnum"), "ok");
  assert.equal(check("Gironde", dep("33"), "dnum"), "country");
  assert.equal(check("34", dep("33"), "dnum"), "other");
  assert.equal(check("2B", dep("2B"), "dnum"), "ok");
  assert.equal(check("2A", dep("2B"), "dnum"), "other");
});

test("mode Préfectures : préfecture et variantes acceptées", () => {
  assert.equal(check("Bordeaux", dep("33"), "dpref"), "ok");
  assert.equal(check("Cergy", dep("95"), "dpref"), "ok");
  assert.equal(check("Pontoise", dep("95"), "dpref"), "ok");
  assert.equal(check("saint etienne", dep("42"), "dpref"), "ok");
  assert.equal(check("Gironde", dep("33"), "dpref"), "country");
  assert.equal(check("Lyon", dep("33"), "dpref"), "other");
});

test("les indices du mode Nom ne donnent jamais le numéro (qui serait une réponse)", () => {
  for (const d of D) for (const h of DEP_MODES.dnom.hints) assert.doesNotMatch(h(d), new RegExp(`\\b${d.code}\\b`), d.name);
});

test("changer de région garde le mode équivalent", () => {
  assert.deepEqual(Object.keys(modesOf("france")), ["dnom", "dnum", "dpref", "dshape", "dwhere"]);
  assert.equal(kindFor("france", "cap"), "dpref");
  assert.equal(kindFor("france", "flag"), "dnom");
  assert.equal(kindFor("world", "dnum"), "pays");
  assert.equal(kindFor("europe", "dwhere"), "where");
  assert.equal(poolFor("france", "dshape").length, 101);
  assert.equal(poolFor("france", "pays").length, 101);   // le mode est converti
  for (const k of Object.keys(DEP_MODES)) assert.ok(!(k in MODES), k);
});

test("chaque mode des départements est complet", () => {
  const d = dep("33");
  for (const [kind, M] of Object.entries(DEP_MODES)) {
    for (const k of ["label", "title", "lead", "placeholder", "empty", "foundLabel"]) assert.equal(typeof M[k], "string", `${kind}.${k}`);
    for (const k of ["prompt", "sub", "ok", "other", "reveal", "missed", "answers"]) assert.equal(typeof M[k], "function", `${kind}.${k}`);
    assert.ok(M.hints.length >= 2, kind);
    // la réponse révélée par « Passer » est acceptée
    for (const x of D) if (M.input === "text") assert.equal(check(M.reveal(x).replace(/ \(.*\)$/, ""), x, kind), "ok", `${kind} : ${x.name}`);
    assert.ok(M.prompt(d, 1, 101));
  }
});

test("frontières : chaque département a son tracé, et le fichier reste léger", () => {
  const raw = fs.readFileSync(path.join(PUBLIC, "departements.json"));
  const topo = JSON.parse(raw);
  const ids = topojson.feature(topo, topo.objects.departements).features.map(f => f.id).sort();
  assert.deepEqual(ids, D.map(d => d.code).sort());
  assert.ok(zlib.gzipSync(raw).length < 50 * 1024, `${zlib.gzipSync(raw).length} octets`);
});
