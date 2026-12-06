// Les États des États-Unis : données, réponses acceptées, modes, frontières.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import * as topojson from "topojson-client";
import core from "../../public/core.js";

const { U, byId, US_MODES, MODES, DEP_MODES, INSETS, isInset, check, otherOf, poolFor, kindFor, modesOf, norm, tipOf } = core;
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const us = code => byId.get("U" + code);

test("Samoa américaines : Pago Pago et Fagatogo (capitale selon la Constitution) acceptées", () => {
  const AS = byId.get("U60");
  assert.equal(check("Pago Pago", AS, "ucap"), "ok");
  assert.equal(check("Fagatogo", AS, "ucap"), "ok");
});

test("56 entités : 50 États, Washington D.C. et 5 territoires", () => {
  assert.equal(U.length, 56);
  assert.equal(new Set(U.map(s => s.code)).size, 56);
  assert.deepEqual(U.filter(s => s.status).map(s => s.name),
    ["Samoa américaines", "Guam", "Îles Mariannes du Nord", "Porto Rico", "Îles Vierges des États-Unis"]);
  assert.equal(U.filter(s => !s.status && s.code !== "11").length, 50);
  assert.deepEqual(INSETS.us, ["U02", "U15", "U72", "U78", "U66", "U69", "U60"]);
  assert.ok(isInset("U02") && isInset("D976") && !isInset("U06") && !isInset("D33"));
  for (const s of U) assert.ok(s.name && s.cap, s.code);
});

test("aucun nom ni capitale partagé entre deux entités", () => {
  for (const [label, list] of [["nom", s => [s.name, ...s.alt]], ["capitale", s => [s.cap, ...s.capAlt]]]) {
    const owner = new Map();
    for (const s of U) for (const n of list(s)) {
      const k = norm(n), prev = owner.get(k);
      assert.ok(!prev || prev === s, `${label} « ${n} » partagé entre ${prev?.name} et ${s.name}`);
      owner.set(k, s);
    }
  }
});

test("mode Nom : en français ou en anglais", () => {
  assert.equal(check("Californie", us("06"), "unom"), "ok");
  assert.equal(check("California", us("06"), "unom"), "ok");
  assert.equal(check("caroline du nord", us("37"), "unom"), "ok");
  assert.equal(check("North Carolina", us("37"), "unom"), "ok");
  assert.equal(check("Caroline du Sud", us("37"), "unom"), "other");
  assert.equal(check("Hawaii", us("15"), "unom"), "ok");
  assert.equal(check("Puerto Rico", us("72"), "unom"), "ok");
  assert.equal(check("Pensylvanie", us("42"), "unom"), "typo");
  // l'État de Washington et le district fédéral ne se confondent pas
  assert.equal(check("Washington", us("53"), "unom"), "ok");
  assert.equal(check("Washington DC", us("11"), "unom"), "ok");
  assert.equal(check("DC", us("11"), "unom"), "ok");
  assert.equal(check("Washington", us("11"), "unom"), "other");
  // Virginie et Virginie-Occidentale non plus
  assert.equal(check("Virginie", us("54"), "unom"), "other");
  assert.equal(check("West Virginia", us("54"), "unom"), "ok");
});

test("mode Capitales : capitale et variantes, un nom d'État est signalé", () => {
  assert.equal(check("Sacramento", us("06"), "ucap"), "ok");
  assert.equal(check("Baton Rouge", us("22"), "ucap"), "ok");
  assert.equal(check("Bâton-Rouge", us("22"), "ucap"), "ok");
  assert.equal(check("St. Paul", us("27"), "ucap"), "ok");
  assert.equal(check("Agana", us("66"), "ucap"), "ok");
  assert.equal(check("Texas", us("48"), "ucap"), "country");
  assert.equal(check("Houston", us("48"), "ucap"), "trap");      // ville piège : plus grande ville du Texas
  assert.equal(check("Washington", us("53"), "ucap"), "other");
  assert.equal(otherOf("Washington", "ucap"), us("11"));
});

test("les indices ne donnent pas la réponse", () => {
  // la capitale sert d'indice, sauf quand elle contient le nom (Oklahoma City, Indianapolis, Washington)
  for (const code of ["40", "18", "11"]) assert.match(US_MODES.unom.hints[0](us(code)), /commence par/, code);
  assert.equal(US_MODES.unom.hints[0](us("06")), "sa capitale est Sacramento");
});

test("changer de région garde le mode équivalent", () => {
  assert.deepEqual(Object.keys(modesOf("usa")), ["unom", "ucap", "ushape", "uwhere"]);
  assert.equal(kindFor("usa", "cap"), "ucap");
  assert.equal(kindFor("usa", "dpref"), "ucap");
  assert.equal(kindFor("usa", "flag"), "unom");
  assert.equal(kindFor("usa", "dnum"), "unom");
  assert.equal(kindFor("france", "uwhere"), "dwhere");
  assert.equal(kindFor("europe", "ushape"), "shape");
  assert.equal(poolFor("usa", "where").length, 56);
  for (const k of Object.keys(US_MODES)) assert.ok(!(k in MODES) && !(k in DEP_MODES), k);
});

test("chaque mode des États-Unis est complet", () => {
  const s = us("06");
  for (const [kind, M] of Object.entries(US_MODES)) {
    for (const k of ["label", "title", "lead", "placeholder", "empty", "foundLabel"]) assert.equal(typeof M[k], "string", `${kind}.${k}`);
    for (const k of ["prompt", "sub", "ok", "other", "reveal", "missed", "answers"]) assert.equal(typeof M[k], "function", `${kind}.${k}`);
    assert.ok(M.hints.length >= 2, kind);
    // la réponse révélée par « Passer » est acceptée
    for (const x of U) if (M.input === "text") assert.equal(check(M.reveal(x).replace(/ \(.*\)$/, ""), x, kind), "ok", `${kind} : ${x.name}`);
    assert.ok(M.prompt(s, 1, 56));
  }
  assert.equal(US_MODES.uwhere.prompt(us("72")), "Porto Rico (territoire)");
  assert.equal(tipOf(us("06")), "Californie · Sacramento");
});

test("frontières : chaque entité a son tracé, et le fichier reste léger", () => {
  const raw = fs.readFileSync(path.join(PUBLIC, "us-states.json"));
  const topo = JSON.parse(raw);
  const ids = topojson.feature(topo, topo.objects.states).features.map(f => f.id).sort();
  assert.deepEqual(ids, U.map(s => s.code).sort());
  assert.ok(zlib.gzipSync(raw).length < 45 * 1024, `${zlib.gzipSync(raw).length} octets`);
});
