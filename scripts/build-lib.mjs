// Génère public/lib.js : la partie de D3 et de topojson-client dont la page se sert, en un fichier.
//   node scripts/build-lib.mjs
// La page n'utilise que la géographie, la sélection, le zoom (et ses transitions) de D3 :
// embarquer D3 entier coûterait 3 fois plus. Une fonction de D3 utilisée par index.html doit
// figurer ci-dessous ; le test unitaire lib.test.mjs le vérifie.
import path from "node:path";
import zlib from "node:zlib";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const D3 = {
  "d3-array": ["extent", "min"],
  "d3-geo": ["geoArea", "geoAzimuthalEqualArea", "geoCentroid", "geoDistance", "geoGraticule", "geoMercator", "geoPath"],
  "d3-selection": ["pointer", "select"],
  "d3-zoom": ["zoom", "zoomIdentity", "zoomTransform"],
};
const version = m => JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules", m, "package.json"))).version;
const entry = [
  ...Object.entries(D3).map(([m, fns]) => `import { ${fns.join(", ")} } from "${m}";`),
  `import "d3-transition";`,   // ajoute selection.transition(), utilisé par le zoom animé
  `import { feature } from "topojson-client";`,
  `globalThis.d3 = { ${Object.values(D3).flat().join(", ")} };`,
  `globalThis.topojson = { feature };`,
].join("\n");

const out = path.join(ROOT, "public/lib.js");
const credits = ["d3-array", "d3-geo", "d3-selection", "d3-zoom", "d3-transition", "topojson-client"].map(m => `${m} ${version(m)}`).join(", ");
await build({
  stdin: { contents: entry, resolveDir: ROOT, loader: "js" },
  bundle: true, minify: true, format: "iife", target: "es2019", outfile: out, legalComments: "none",
  banner: { js: `// Fichier généré par scripts/build-lib.mjs : ne pas modifier à la main.\n// ${credits} (ISC, Mike Bostock), voir licenses/d3.txt et licenses/topojson-client.txt.` },
});
// licences des paquets embarqués, publiées avec la page
const lic = ms => ms.map(m => `== ${m} ${version(m)} ==\n\n${fs.readFileSync(path.join(ROOT, "node_modules", m, "LICENSE"), "utf8").trim()}\n`).join("\n");
fs.writeFileSync(path.join(ROOT, "public/licenses/d3.txt"), lic(["d3-array", "d3-geo", "d3-selection", "d3-zoom", "d3-transition",
  "d3-dispatch", "d3-drag", "d3-interpolate", "d3-color", "d3-ease", "d3-timer"]));
fs.writeFileSync(path.join(ROOT, "public/licenses/topojson-client.txt"), lic(["topojson-client"]));
const js = fs.readFileSync(out);
console.log(`public/lib.js : ${(js.length / 1024).toFixed(0)} Ko, ${(zlib.gzipSync(js, { level: 9 }).length / 1024).toFixed(0)} Ko en gzip`);
