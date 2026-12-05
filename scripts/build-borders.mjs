// Génère public/countries.json : les frontières allégées pour la page.
//   node scripts/build-borders.mjs     (réglages : --weight 2e-6 --rel 5e-4 --q 2e4 --out fichier)
// Source : world-atlas countries-50m.json (Natural Earth). On retire l'objet « land » et
// l'Antarctique, inutiles au jeu, on simplifie les tracés (Visvalingam sur la sphère), puis on
// arrondit les coordonnées.
// La simplification dépend de la taille : un sommet est retiré si son aire est sous
// min(WEIGHT, REL × aire du plus petit contour qui l'utilise). Les grands contours sont donc
// simplifiés à WEIGHT, mais Malte, le Liechtenstein ou une petite île gardent leur forme.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { presimplify, simplify, sphericalTriangleArea } from "topojson-simplify";
import { quantize, feature } from "topojson-client";
import { geoArea } from "d3-geo";

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
export const WEIGHT = arg("--weight", 2e-6);   // aire minimale d'un sommet gardé, en stéradians
export const REL = arg("--rel", 5e-4);         // part de l'aire d'un contour tolérée par sommet
export const Q = arg("--q", 2e4);              // grille de quantification
const out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : path.join(ROOT, "public/countries.json");

const src = JSON.parse(fs.readFileSync(require.resolve("world-atlas/countries-50m.json"), "utf8"));
delete src.objects.land;
src.objects.countries.geometries = src.objects.countries.geometries.filter(g => g.id !== "010");
for (const g of src.objects.countries.geometries) g.properties = { name: g.properties.name };

let topo = presimplify(src, sphericalTriangleArea);
// aire du plus petit contour (anneau) qui utilise chaque arc
const arcMin = new Map();
const ringArea = ring => { const a = geoArea({ type: "Polygon", coordinates: [ring] }); return Math.min(a, 4 * Math.PI - a); };
for (const g of topo.objects.countries.geometries) {
  const polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
  const geom = feature(topo, g).geometry;
  const rings = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  polys.forEach((poly, i) => poly.forEach((ringArcs, j) => {
    const a = ringArea(rings[i][j].map(p => [p[0], p[1]]));
    for (const arc of ringArcs) { const k = arc < 0 ? ~arc : arc; arcMin.set(k, Math.min(arcMin.get(k) ?? Infinity, a)); }
  }));
}
// ramène chaque seuil local à WEIGHT en mettant à l'échelle le poids des sommets
topo.arcs.forEach((arc, k) => {
  const limit = Math.min(WEIGHT, REL * (arcMin.get(k) ?? Infinity));
  if (limit < WEIGHT) for (const p of arc) p[2] *= WEIGHT / limit;
});
topo = simplify(topo, WEIGHT);
topo = quantize(topo, Q);
// retire les arcs que plus rien n'utilise (ceux de l'Antarctique et de « land »)
const used = new Set();
const walk = a => Array.isArray(a) ? a.forEach(walk) : used.add(a < 0 ? ~a : a);
for (const g of topo.objects.countries.geometries) if (g.arcs) walk(g.arcs);
const remap = new Map([...used].sort((a, b) => a - b).map((a, i) => [a, i]));
topo.arcs = [...remap.keys()].map(a => topo.arcs[a]);
const re = a => Array.isArray(a) ? a.map(re) : (a < 0 ? ~remap.get(~a) : remap.get(a));
for (const g of topo.objects.countries.geometries) if (g.arcs) g.arcs = re(g.arcs);
delete topo.bbox;

const json = JSON.stringify(topo);
fs.writeFileSync(out, json);
console.log(`${path.relative(ROOT, out)} : ${(json.length / 1024).toFixed(0)} Ko, ${(zlib.gzipSync(json, { level: 9 }).length / 1024).toFixed(0)} Ko en gzip (seuil ${WEIGHT}, relatif ${REL}, grille ${Q})`);
