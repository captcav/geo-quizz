// Cohérence des données du quiz : identifiants, noms, capitales, drapeaux, régions.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import core from "../../public/core.js";

const { C, byId, ALIAS, BY_NAME, REGIONS, TINY, names, caps, norm, poolFor, fmtT } = core;
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");

test("202 pays et territoires, identifiants et codes uniques", () => {
  assert.equal(C.length, 202);
  assert.equal(byId.size, 202 + 101 + 56 + 46);   // pays, départements, États-Unis, fleuves
  assert.equal(new Set(C.map(c => c.iso)).size, 202);
  for (const c of C) {
    assert.match(c.id, /^(\d{3}|XK)$/, `id de ${c.name}`);
    assert.match(c.iso, /^[A-Z]{2}$/, `code ISO de ${c.name}`);
    assert.ok(c.name && c.cap, `nom et capitale de ${c.iso}`);
    assert.ok(c.continents.length >= 1 && c.continents.every(k => ["eu", "af", "as", "na", "sa", "oc"].includes(k)), c.name);
  }
});

test("séries par région, en mode Pays (pays dessinés sur la carte)", () => {
  const n = k => poolFor(k, "pays").length;
  assert.deepEqual(
    Object.fromEntries(Object.keys(REGIONS).map(k => [k, n(k)])),
    { europe: 47, eu: 27, africa: 55, asia: 49, namerica: 25, samerica: 13, oceania: 14, world: 201, france: 101, usa: 56,
      rworld: 46 });
  // Tuvalu n'est pas sur la carte : seulement en mode Drapeaux
  assert.equal(poolFor("world", "flag").length, 202);
  assert.equal(poolFor("oceania", "flag").length, 15);
});

test("la Russie et la Turquie sont en Europe et en Asie", () => {
  for (const id of ["643", "792"]) {
    assert.ok(poolFor("europe", "pays").includes(id));
    assert.ok(poolFor("asia", "pays").includes(id));
  }
});

test("séries de l'Europe inchangées : 47 / 27, et 44 / 27 en mode Formes (micro-États exclus)", () => {
  assert.equal(poolFor("europe", "shape").length, 44);
  assert.equal(poolFor("eu", "shape").length, 27);
  for (const id of ["336", "492", "674"]) assert.ok(TINY.includes(id) && !poolFor("europe", "shape").includes(id));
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

test("les tables de rattachement ne visent que des pays existants", () => {
  for (const id of Object.values(ALIAS)) assert.ok(byId.has(id), `ALIAS → ${id}`);
  for (const id of Object.values(BY_NAME)) assert.ok(byId.has(id), `BY_NAME → ${id}`);
});

test("chaque pays a un drapeau, et chaque drapeau sert", () => {
  const files = new Set(fs.readdirSync(path.join(PUBLIC, "flags")).filter(f => f.endsWith(".svg")));
  for (const c of C) assert.ok(files.has(`${c.iso}.svg`), `flags/${c.iso}.svg pour ${c.name}`);
  assert.equal(files.size, C.length);
});

test("les drapeaux sont des SVG sans script ni ressource externe", () => {
  for (const f of fs.readdirSync(path.join(PUBLIC, "flags"))) {
    const svg = fs.readFileSync(path.join(PUBLIC, "flags", f), "utf8");
    assert.match(svg, /^<svg[\s>]/, f);
    assert.doesNotMatch(svg, /<script|\son\w+=|<image|<foreignObject|@import/i, f);
    // seules les références internes au fichier (#id) sont permises
    assert.doesNotMatch(svg, /href\s*=\s*["'](?!#)|url\(\s*["']?(?!#)/i, f);
    // taille intrinsèque commune, posée par scripts/build-flags.mjs : la page la réduit sans déformer
    assert.match(svg, /^<svg[^>]*\swidth="1000"[^>]*\sviewBox=/, f);
  }
});

test("format du chronomètre", () => {
  assert.equal(fmtT(0), "0:00");
  assert.equal(fmtT(65_400), "1:05");
  assert.equal(fmtT(3_725_000), "1:02:05");
});

test("capitales homonymes de leur pays : la liste est connue", () => {
  const same = C.filter(c => names.has(norm(c.cap))).map(c => c.name).sort((a, b) => a.localeCompare(b, "fr"));
  assert.deepEqual(same, ["Djibouti", "Guatemala", "Koweït", "Luxembourg", "Monaco", "Panama", "Saint-Marin", "Sao Tomé-et-Principe", "Singapour", "Vatican"]);
});

test("les territoires et États à reconnaissance partielle portent leur statut", () => {
  const withStatus = C.filter(c => c.status).map(c => c.iso).sort();
  assert.deepEqual(withStatus, ["EH", "FK", "GL", "NC", "PR", "PS", "TW", "XK"]);
});
