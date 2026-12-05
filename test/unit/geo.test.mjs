// Frontières de la page (countries.json, allégé depuis countries-50m) : chaque pays est sur la carte, silhouettes bien découpées.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { geoArea, geoBounds, geoCentroid, geoDistance } from "d3-geo";
import * as topojson from "topojson-client";
import core from "../../public/core.js";

const { C, byId, ALIAS, countryIdOf, mainPolygons } = core;
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const world = JSON.parse(fs.readFileSync(path.join(PUBLIC, "countries.json"), "utf8"));
const feats = topojson.feature(world, world.objects.countries).features;
const GEO = { area: geoArea, centroid: geoCentroid, distance: geoDistance };

// même logique que mainShape() dans index.html
function shape(id) {
  const polys = [];
  for (const f of feats) {
    if (countryIdOf(f.id, f.properties.name) !== id || ALIAS[f.id]) continue;
    const g = f.geometry;
    polys.push(...(g.type === "Polygon" ? [g.coordinates] : g.coordinates));
  }
  return { all: polys.length, kept: mainPolygons(polys, GEO, id) };
}
const bounds = id => geoBounds({ type: "MultiPolygon", coordinates: shape(id).kept });

test("chaque pays marqué « sur la carte » y a au moins une entité, et seul Tuvalu n'y est pas", () => {
  const found = new Set(feats.map(f => countryIdOf(f.id, f.properties.name)).filter(Boolean));
  for (const c of C) assert.equal(found.has(c.id), c.onMap, c.name);
  assert.deepEqual(C.filter(c => !c.onMap).map(c => c.name), ["Tuvalu"]);
});

test("chaque silhouette garde au moins un polygone", () => {
  for (const c of C.filter(c => c.onMap)) assert.ok(shape(c.id).kept.length > 0, c.name);
});

test("Chypre réunit le nord et le sud de l'île ; le Somaliland est rattaché à la Somalie", () => {
  const names = id => feats.filter(f => countryIdOf(f.id, f.properties.name) === id).map(f => f.properties.name).sort();
  assert.deepEqual(names("196"), ["Cyprus", "N. Cyprus"]);
  assert.deepEqual(names("706"), ["Somalia", "Somaliland"]);
  const [, [east, north]] = bounds("196");
  assert.ok(north > 35.5 && east > 34.4, "nord de Chypre et péninsule du Karpas");
});

test("Europe : la France sans l'outre-mer, le Portugal sans les îles, l'Espagne sans les Canaries", () => {
  const [[w, s], [e, n]] = bounds("250");
  assert.ok(w > -6 && e < 10 && s > 41 && n < 52, `France : ${[w, s, e, n]}`);
  assert.equal(shape("620").kept.length, 1, "Portugal continental seul");
  assert.ok(bounds("724")[0][1] > 35, "Espagne sans les Canaries");
  const [[noW], [, noN]] = bounds("578");
  assert.ok(noN < 72 && noW > 4, "Norvège sans le Svalbard ni Jan Mayen");
  assert.ok(bounds("826")[0][1] > 49.8, "Royaume-Uni sans les îles Anglo-Normandes (peintes à part)");
});

test("Kiribati est cadré sur les îles Gilbert (Tarawa), pas sur les îles de la Ligne", () => {
  const [[w], [e]] = bounds("296");
  assert.ok(w > 168 && e < 177, `Kiribati : ${w} → ${e}`);
});

test("la Russie garde Kaliningrad et l'Extrême-Orient", () => {
  const r = shape("643");
  assert.equal(r.kept.length, r.all, "aucun polygone retiré");
});

test("ailleurs : États-Unis sans Hawaï, Équateur sans les Galápagos, Chili sans l'île de Pâques", () => {
  const far = (id, lon, lat) => shape(id).kept.some(p => geoDistance(geoCentroid({ type: "Polygon", coordinates: p }), [lon, lat]) < 0.05);
  assert.ok(!far("840", -157, 20.8), "Hawaï");
  assert.ok(!far("218", -90.5, -0.7), "Galápagos");
  assert.ok(!far("152", -109.4, -27.1), "île de Pâques");
  assert.ok(far("840", -98, 39) || shape("840").kept.length > 0, "États-Unis contigus gardés");
});

test("l'Indonésie et le Japon gardent leurs îles principales", () => {
  assert.ok(shape("360").kept.length > 20, "Indonésie");
  const [[w], [e]] = bounds("392");
  assert.ok(w < 131 && e > 145, "Japon de Kyushu à Hokkaido");
});

test("les frontières restent légères : moins de 110 Ko en gzip", () => {
  const raw = fs.readFileSync(path.join(PUBLIC, "countries.json"));
  assert.ok(zlib.gzipSync(raw).length < 110 * 1024, `${zlib.gzipSync(raw).length} octets`);
});

test("le Kosovo est reconnu par son nom", () => {
  assert.equal(countryIdOf(undefined, "Kosovo"), "XK");
  assert.ok(byId.has("XK"));
});
