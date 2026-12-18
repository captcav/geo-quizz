// Génère public/rivers.json : les tracés des grands fleuves du quiz, allégés pour la page.
//   node scripts/build-rivers.mjs     (réglages : --weight 1e-7 --q 1e5 --out fichier)
// Source : ne_10m_rivers_lake_centerlines de Natural Earth (domaine public), figé à un commit du dépôt
// natural-earth-vector et contrôlé par son empreinte SHA-256 ; téléchargé une fois puis gardé dans
// node_modules/.cache. Chaque fleuve réunit les tronçons listés dans scripts/data/rivers.mjs
// (un fleuve change souvent de nom en chemin : le Yangzi est d'abord la Tuotuo, puis la Tongtian…).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { topology } from "topojson-server";
import { arg, argStr, simplifyTopology, writeJson } from "./lib/topo.mjs";
import { RIVERS } from "./data/rivers.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const COMMIT = "ca96624a56bd078437bca8184e78163e5039ad19";
const URL = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${COMMIT}/geojson/ne_10m_rivers_lake_centerlines.geojson`;
const SHA256 = "bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a";
// pas de seuil relatif : un fleuve n'a pas de contour fermé
const opts = { weight: arg("--weight", 1e-7), rel: Infinity, q: arg("--q", 1e5) };
const out = argStr("--out", path.join(ROOT, "public/rivers.json"));

const cache = path.join(ROOT, "node_modules/.cache/geo-quizz", `ne-rivers-${COMMIT.slice(0, 7)}.geojson`);
if (!fs.existsSync(cache)) {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`téléchargement impossible (${res.status}) : ${URL}`);
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  fs.writeFileSync(cache, Buffer.from(await res.arrayBuffer()));
}
const raw = fs.readFileSync(cache);
const sum = crypto.createHash("sha256").update(raw).digest("hex");
if (sum !== SHA256) { fs.rmSync(cache); throw new Error(`empreinte inattendue pour ${URL} : ${sum}`); }

const source = JSON.parse(raw).features;
const linesOf = g => !g ? [] : g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
const errors = [];
const features = RIVERS.map(r => {
  const lines = [];
  for (const s of r.segments) {
    const [name, num, keep] = Array.isArray(s) ? s : [s];
    const found = source.filter(f => f.properties.name === name && (num === undefined || f.properties.rivernum === num));
    if (!found.length) errors.push(`${r.code} : aucun tronçon « ${name} »${num !== undefined ? ` n° ${num}` : ""}`);
    for (const f of found) {
      const ls = linesOf(f.geometry);
      lines.push(...(keep ? keep.map(i => ls[i]) : ls).filter(l => l && l.length > 1));
    }
  }
  if (!lines.length) errors.push(`${r.code} : pas de tracé`);
  return { type: "Feature", id: r.code, properties: {}, geometry: { type: "MultiLineString", coordinates: lines } };
});
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const topo = simplifyTopology(topology({ rivers: { type: "FeatureCollection", features } }, 1e6), "rivers", opts);
writeJson(ROOT, out, topo, `seuil ${opts.weight}, grille ${opts.q}`);
