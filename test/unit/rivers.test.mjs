// Les grands fleuves : données, réponses acceptées, indices, modes, tracés.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import * as topojson from "topojson-client";
import { geoBounds } from "d3-geo";
import core from "../../public/core.js";

const { R, byId, RIV_MODES, REGIONS, check, otherOf, poolFor, kindFor, modesOf, norm, tipOf } = core;
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const riv = code => byId.get("R" + code);

test("46 fleuves, identifiants uniques", () => {
  assert.equal(R.length, 46);
  assert.equal(new Set(R.map(r => r.id)).size, 46);
  for (const r of R) {
    assert.match(r.id, /^R[a-z]+$/, r.name);
    assert.ok(r.name && r.mouth && r.countries.length, r.code);
  }
});

test("chaque nom accepté ne désigne qu'un fleuve", () => {
  const seen = new Map();
  for (const r of R) for (const n of [r.name, ...r.alt]) {
    const k = norm(n);
    assert.ok(!seen.has(k) || seen.get(k) === r, `« ${n} » : ${seen.get(k)?.name} et ${r.name}`);
    seen.set(k, r);
  }
});

test("noms acceptés : français, anglais, local, article, faute de frappe", () => {
  assert.equal(check("le Nil", riv("nil"), "rnom"), "ok");
  assert.equal(check("Rhein", riv("rhin"), "rnom"), "ok");
  assert.equal(check("fleuve Jaune", riv("huanghe"), "rnom"), "ok");
  assert.equal(check("Yangtze", riv("yangzi"), "rnom"), "ok");
  assert.equal(check("Rhone", riv("rhone"), "rnom"), "ok");
  assert.equal(check("Danub", riv("danube"), "rnom"), "typo");
  assert.equal(check("Volga", riv("danube"), "rnom"), "other");
  assert.equal(otherOf("Volga", "rnom"), riv("volga"));
  // un nom de deux lettres n'accepte pas de faute
  assert.equal(check("Oc", riv("ob"), "rnom"), "bad");
});

test("les indices ne donnent pas la réponse", () => {
  for (const r of R) for (const M of Object.values(RIV_MODES)) for (const h of M.hints) {
    const text = norm(h(r));
    for (const n of [r.name, ...r.alt]) assert.ok(!text.includes(norm(n)), `${r.name} : « ${h(r)} »`);
  }
  // les pays qui portent le nom du fleuve ne sont pas nommés
  assert.equal(RIV_MODES.rnom.hints[0](riv("senegal")), "pays traversés : Guinée, Mali, Mauritanie, un pays qui porte son nom");
  assert.equal(RIV_MODES.rnom.hints[1](riv("po")), "embouchure : la mer Adriatique, son nom commence par « P »");
});

test("modes et région des fleuves : un seul jeu, sur le monde entier", () => {
  assert.deepEqual(Object.keys(modesOf("rworld")), ["rnom", "rwhere"]);
  assert.deepEqual(Object.keys(REGIONS).filter(k => REGIONS[k].ds === "riv"), ["rworld"]);
  // en changeant de région, Localiser reste Localiser ; Capitales devient Nom
  assert.equal(kindFor("rworld", "where"), "rwhere");
  assert.equal(kindFor("rworld", "cap"), "rnom");
  assert.equal(kindFor("europe", "rwhere"), "where");
  assert.equal(poolFor("rworld", "rwhere").length, R.length);
  for (const M of Object.values(RIV_MODES)) for (const r of R) assert.equal(check(M.reveal(r), r, "rnom"), "ok", r.name);
  assert.equal(tipOf(riv("danube")), "Danube · se jette dans la mer Noire");
});

test("tracés : chaque fleuve a le sien, à sa place, et le fichier reste léger", () => {
  const raw = fs.readFileSync(path.join(PUBLIC, "rivers.json"));
  const topo = JSON.parse(raw);
  const feats = topojson.feature(topo, topo.objects.rivers).features;
  assert.deepEqual(feats.map(f => f.id).sort(), R.map(r => r.code).sort());
  // un point connu de chaque fleuve tombe dans son cadre (un tronçon homonyme le décalerait)
  const at = { seine: [2.35, 48.85], nil: [31.2, 30], mackenzie: [-125, 65], colorado: [-112, 36.1],
    parana: [-58.6, -27.5], amazone: [-60, -3.1], yangzi: [114.3, 30.6], murray: [142, -34.2] };
  for (const [code, [lon, lat]] of Object.entries(at)) {
    const [[x0, y0], [x1, y1]] = geoBounds(feats.find(f => f.id === code));
    assert.ok(x0 <= lon && lon <= x1 && y0 <= lat && lat <= y1, code);
  }
  // le Paraná sans le Paraguay, qui remonte jusqu'à 14° S
  assert.ok(geoBounds(feats.find(f => f.id === "parana"))[1][1] < -18.5);
  assert.ok(zlib.gzipSync(raw).length < 45 * 1024, `${zlib.gzipSync(raw).length} octets`);
});
