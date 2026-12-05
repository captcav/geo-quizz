// Génère public/departements.json : les frontières des départements français, allégées pour la page.
//   node scripts/build-departements.mjs     (réglages : --weight 2.5e-8 --rel 5e-4 --q 1e5 --out fichier)
// Source : france-geojson (Grégoire David), conversion des tracés IGN Admin Express COG 2018,
// sous Licence ouverte (voir public/licenses/ign-admin-express.txt). Le fichier, figé à un commit et
// contrôlé par son empreinte SHA-256, est téléchargé une fois puis gardé dans node_modules/.cache.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { topology } from "topojson-server";
import { arg, argStr, simplifyTopology, writeJson } from "./lib/topo.mjs";
import { DEPARTEMENTS } from "./data/departements.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const COMMIT = "5d34ee6d0140c29f785fdb047d9329f1aab58833";
const URL = `https://raw.githubusercontent.com/gregoiredavid/france-geojson/${COMMIT}/departements-avec-outre-mer.geojson`;
const SHA256 = "0c331e85eef244d8014f68a4c256bb732e28776aceec53ddf849624f2eb6c163";
const opts = { weight: arg("--weight", 2.5e-8), rel: arg("--rel", 5e-4), q: arg("--q", 1e5) };
const out = argStr("--out", path.join(ROOT, "public/departements.json"));

const cache = path.join(ROOT, "node_modules/.cache/geo-quizz", `departements-${COMMIT.slice(0, 7)}.geojson`);
if (!fs.existsSync(cache)) {
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`téléchargement impossible (${res.status}) : ${URL}`);
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  fs.writeFileSync(cache, Buffer.from(await res.arrayBuffer()));
}
const raw = fs.readFileSync(cache);
const sum = crypto.createHash("sha256").update(raw).digest("hex");
if (sum !== SHA256) { fs.rmSync(cache); throw new Error(`empreinte inattendue pour ${URL} : ${sum}`); }

const geo = JSON.parse(raw);
const codes = new Set(DEPARTEMENTS.map(d => d[0]));
const found = new Set(geo.features.map(f => f.properties.code));
const errors = [...codes].filter(c => !found.has(c)).map(c => `tracé manquant : ${c}`)
  .concat([...found].filter(c => !codes.has(c)).map(c => `département inconnu dans la source : ${c}`));
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

// seul le code est gardé : le nom vient de scripts/data/departements.mjs
for (const f of geo.features) { f.id = f.properties.code; f.properties = {}; }
geo.features.sort((a, b) => a.id.localeCompare(b.id));
const topo = simplifyTopology(topology({ departements: geo }, 1e6), "departements", opts);
writeJson(ROOT, out, topo, `seuil ${opts.weight}, relatif ${opts.rel}, grille ${opts.q}`);
