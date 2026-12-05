// Génère public/us-states.json : les frontières des États-Unis (États, district fédéral, territoires).
//   node scripts/build-us.mjs     (réglages : --weight 1e-7 --rel 5e-4 --q 1e5 --out fichier)
// Source : us-atlas states-10m.json (Census Bureau, cartographic boundaries 2017, domaine public ;
// paquet sous licence ISC). On retire l'objet « nation », on ne garde que l'id (code FIPS), puis on
// simplifie selon la taille (voir scripts/lib/topo.mjs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { arg, argStr, simplifyTopology, writeJson } from "./lib/topo.mjs";
import { US_STATES } from "./data/us-states.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const opts = { weight: arg("--weight", 1e-7), rel: arg("--rel", 5e-4), q: arg("--q", 1e5) };
const out = argStr("--out", path.join(ROOT, "public/us-states.json"));

const src = JSON.parse(fs.readFileSync(require.resolve("us-atlas/states-10m.json"), "utf8"));
delete src.objects.nation;
for (const g of src.objects.states.geometries) g.properties = {};
const codes = new Set(US_STATES.map(s => s[0])), found = new Set(src.objects.states.geometries.map(g => g.id));
const errors = [...codes].filter(c => !found.has(c)).map(c => `tracé manquant : ${c}`)
  .concat([...found].filter(c => !codes.has(c)).map(c => `entité inconnue dans la source : ${c}`));
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

writeJson(ROOT, out, simplifyTopology(src, "states", opts), `seuil ${opts.weight}, relatif ${opts.rel}, grille ${opts.q}`);
