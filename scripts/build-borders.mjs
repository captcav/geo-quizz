// Génère public/countries.json : les frontières des pays, allégées pour la page.
//   node scripts/build-borders.mjs     (réglages : --weight 2e-6 --rel 5e-4 --q 2e4 --out fichier)
// Source : world-atlas countries-50m.json (Natural Earth). On retire l'objet « land » et
// l'Antarctique, inutiles au jeu, puis on simplifie selon la taille (voir scripts/lib/topo.mjs) :
// les grands contours sont simplifiés, mais Malte, le Liechtenstein ou une petite île gardent leur forme.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { arg, argStr, simplifyTopology, writeJson } from "./lib/topo.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const opts = { weight: arg("--weight", 2e-6), rel: arg("--rel", 5e-4), q: arg("--q", 2e4) };
const out = argStr("--out", path.join(ROOT, "public/countries.json"));

const src = JSON.parse(fs.readFileSync(require.resolve("world-atlas/countries-50m.json"), "utf8"));
delete src.objects.land;
src.objects.countries.geometries = src.objects.countries.geometries.filter(g => g.id !== "010");
for (const g of src.objects.countries.geometries) g.properties = { name: g.properties.name };

writeJson(ROOT, out, simplifyTopology(src, "countries", opts), `seuil ${opts.weight}, relatif ${opts.rel}, grille ${opts.q}`);
