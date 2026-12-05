// Cohérence des données du quiz : identifiants, noms, drapeaux, séries.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import core from "../../jeu/core.js";

const { C, byId, CAPALT, ISO2, ALIAS, BY_NAME, TINY, names, caps, norm, poolFor, fmtT } = core;
const JEU = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../jeu");

test("47 pays, dont les 27 de l'UE, identifiants uniques", () => {
  assert.equal(C.length, 47);
  assert.equal(byId.size, 47);
  assert.equal(C.filter(c => c.eu).length, 27);
});

test("aucun nom ni alias partagé entre deux pays (sinon une réponse en écraserait une autre)", () => {
  // deux alias du même pays peuvent se confondre une fois normalisés (Bélarus / Belarus) : c'est sans effet
  for (const [label, list] of [["pays", c => [c.name, ...c.alt]], ["capitale", c => [c.cap, ...c.capAlt]]]) {
    const owner = new Map();
    for (const c of C) for (const n of list(c)) {
      const k = norm(n), prev = owner.get(k);
      assert.ok(!prev || prev === c, `${label} « ${n} » partagé entre ${prev?.name} et ${c.name}`);
      owner.set(k, c);
    }
  }
  assert.ok(names.size > C.length && caps.size > C.length);
});

test("les tables annexes ne visent que des pays existants", () => {
  for (const id of Object.keys(CAPALT)) assert.ok(byId.has(id), `CAPALT ${id}`);
  for (const id of Object.keys(ISO2)) assert.ok(byId.has(id), `ISO2 ${id}`);
  for (const id of Object.values(ALIAS)) assert.ok(byId.has(id), `ALIAS → ${id}`);
  for (const id of Object.values(BY_NAME)) assert.ok(byId.has(id), `BY_NAME → ${id}`);
  for (const id of TINY) assert.ok(byId.has(id), `TINY ${id}`);
});

test("chaque pays a un drapeau, et chaque drapeau sert", () => {
  const files = new Set(fs.readdirSync(path.join(JEU, "flags")).filter(f => f.endsWith(".svg")));
  for (const c of C) {
    assert.match(c.iso ?? "", /^[A-Z]{2}$/, `code ISO de ${c.name}`);
    assert.ok(files.has(`${c.iso}.svg`), `flags/${c.iso}.svg pour ${c.name}`);
  }
  assert.equal(files.size, C.length);
});

test("les drapeaux sont des SVG sans script ni ressource externe", () => {
  for (const f of fs.readdirSync(path.join(JEU, "flags"))) {
    const svg = fs.readFileSync(path.join(JEU, "flags", f), "utf8");
    assert.match(svg, /^<svg[\s>]/, f);
    assert.doesNotMatch(svg, /<script|\son\w+=|href="http|<image|<foreignObject/i, f);
  }
});

test("séries : 47 / 27, et 44 / 27 en mode Formes (micro-États exclus)", () => {
  assert.equal(poolFor("all", "pays").length, 47);
  assert.equal(poolFor("eu", "pays").length, 27);
  assert.equal(poolFor("all", "shape").length, 44);
  assert.equal(poolFor("eu", "shape").length, 27);
  for (const id of TINY) assert.ok(!poolFor("all", "shape").includes(id));
});

test("format du chronomètre", () => {
  assert.equal(fmtT(0), "0:00");
  assert.equal(fmtT(65_400), "1:05");
  assert.equal(fmtT(3_725_000), "1:02:05");
});

test("les capitales homonymes de leur pays sont les seules collisions pays/capitale", () => {
  const same = C.filter(c => names.has(norm(c.cap))).map(c => c.name).sort();
  assert.deepEqual(same, ["Luxembourg", "Monaco", "Saint-Marin", "Vatican"]);
});
