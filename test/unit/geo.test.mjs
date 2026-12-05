// Frontières réelles (countries-50m.json) : chaque pays est sur la carte, silhouettes bien découpées.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { geoBounds, geoCentroid } from "d3-geo";
import * as topojson from "topojson-client";
import core from "../../jeu/core.js";

const { C, byId, ALIAS, countryIdOf, keepPolygon } = core;
const JEU = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../jeu");
const world = JSON.parse(fs.readFileSync(path.join(JEU, "countries-50m.json"), "utf8"));
const feats = topojson.feature(world, world.objects.countries).features;

// même logique que silhouette() dans index.html
function silhouette(id) {
  const polys = [];
  for (const f of feats) {
    if (countryIdOf(f.id, f.properties.name) !== id || ALIAS[f.id]) continue;
    const g = f.geometry;
    for (const p of g.type === "Polygon" ? [g.coordinates] : g.coordinates) {
      const [lon, lat] = geoCentroid({ type: "Polygon", coordinates: p });
      if (keepPolygon(id, lon, lat)) polys.push(p);
    }
  }
  return { type: "MultiPolygon", coordinates: polys };
}
const bounds = id => geoBounds(silhouette(id));

test("chaque pays du quiz a au moins une entité sur la carte", () => {
  const found = new Set(feats.map(f => countryIdOf(f.id, f.properties.name)).filter(Boolean));
  for (const c of C) assert.ok(found.has(c.id), `${c.name} absent de la carte`);
});

test("chaque silhouette garde au moins un polygone", () => {
  for (const c of C) assert.ok(silhouette(c.id).coordinates.length > 0, c.name);
});

test("Chypre réunit le nord et le sud de l'île", () => {
  const ids = feats.filter(f => countryIdOf(f.id, f.properties.name) === "196").map(f => f.properties.name);
  assert.deepEqual(ids.sort(), ["Cyprus", "N. Cyprus"]);
  const [[, ], [east, north]] = bounds("196");
  assert.ok(north > 35.5, `nord de l'île manquant (lat max ${north})`);
  assert.ok(east > 34.4, `péninsule du Karpas manquante (lon max ${east})`);
});

test("la France sans l'outre-mer, le Portugal sans les îles, l'Espagne sans les Canaries", () => {
  const [[w, s], [e, n]] = bounds("250");
  assert.ok(w > -6 && e < 10 && s > 41 && n < 52, `France : ${[w, s, e, n]}`);
  assert.equal(silhouette("620").coordinates.length, 1, "Portugal continental seul");
  assert.ok(bounds("724")[0][1] > 35, "Espagne sans les Canaries");
});

test("la Norvège sans le Svalbard, l'Islande gardée", () => {
  assert.ok(bounds("578")[1][1] < 72, "Svalbard retiré");
  assert.ok(silhouette("352").coordinates.length >= 1, "Islande gardée");
});

test("les territoires rattachés ne comptent pas dans la silhouette de leur pays", () => {
  // Jersey, Guernesey, île de Man sont peints aux couleurs du Royaume-Uni sur la carte,
  // mais ALIAS les exclut de la forme : le sud de la silhouette reste la Cornouailles (~50° N)
  assert.ok(bounds("826")[0][1] > 49.8);
});

test("le Kosovo est reconnu par son nom", () => {
  assert.equal(countryIdOf(undefined, "Kosovo"), "XK");
  assert.ok(byId.has("XK"));
});
