// Outils communs aux scripts de frontières : simplification selon la taille, nettoyage, écriture.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { presimplify, simplify, sphericalTriangleArea } from "topojson-simplify";
import { quantize, feature } from "topojson-client";
import { geoArea } from "d3-geo";

export const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
export const argStr = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

// Simplifie l'objet `name` de la topologie (Visvalingam sur la sphère) puis arrondit les coordonnées.
// Un sommet est retiré si l'aire de son triangle est sous min(weight, rel × aire du plus petit
// contour qui l'utilise) : les grands contours sont simplifiés à `weight`, les petits gardent leur
// forme. Les arcs que plus rien n'utilise sont retirés.
export function simplifyTopology(src, name, { weight, rel, q }) {
  let topo = presimplify(src, sphericalTriangleArea);
  const arcMin = new Map();
  const ringArea = ring => { const a = geoArea({ type: "Polygon", coordinates: [ring] }); return Math.min(a, 4 * Math.PI - a); };
  for (const g of topo.objects[name].geometries) {
    const polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
    const geom = feature(topo, g).geometry;
    const rings = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
    polys.forEach((poly, i) => poly.forEach((ringArcs, j) => {
      const a = ringArea(rings[i][j].map(p => [p[0], p[1]]));
      for (const arc of ringArcs) { const k = arc < 0 ? ~arc : arc; arcMin.set(k, Math.min(arcMin.get(k) ?? Infinity, a)); }
    }));
  }
  // ramène chaque seuil local à `weight` en mettant à l'échelle le poids des sommets
  topo.arcs.forEach((arc, k) => {
    const limit = Math.min(weight, rel * (arcMin.get(k) ?? Infinity));
    if (limit < weight) for (const p of arc) p[2] *= weight / limit;
  });
  topo = quantize(simplify(topo, weight), q);
  const used = new Set();
  const walk = a => Array.isArray(a) ? a.forEach(walk) : used.add(a < 0 ? ~a : a);
  for (const o of Object.values(topo.objects)) for (const g of o.geometries) if (g.arcs) walk(g.arcs);
  const remap = new Map([...used].sort((a, b) => a - b).map((a, i) => [a, i]));
  topo.arcs = [...remap.keys()].map(a => topo.arcs[a]);
  const re = a => Array.isArray(a) ? a.map(re) : (a < 0 ? ~remap.get(~a) : remap.get(a));
  for (const o of Object.values(topo.objects)) for (const g of o.geometries) if (g.arcs) g.arcs = re(g.arcs);
  delete topo.bbox;
  return topo;
}

export function writeJson(root, out, data, note = "") {
  const json = JSON.stringify(data);
  fs.writeFileSync(out, json);
  console.log(`${path.relative(root, out)} : ${(json.length / 1024).toFixed(0)} Ko, ${(zlib.gzipSync(json, { level: 9 }).length / 1024).toFixed(0)} Ko en gzip${note ? ` (${note})` : ""}`);
}
