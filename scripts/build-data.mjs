// Génère public/data.js : la liste des pays et des départements du quiz.
//   node scripts/build-data.mjs
// Sources : world-countries (mledoze, ODbL) pour les codes, noms français, régions et superficies ;
// scripts/data/fr.mjs pour les capitales en français, les noms alternatifs et les corrections ;
// public/countries.json (frontières, voir build-borders.mjs) pour savoir si le pays est dessiné sur la carte ;
// scripts/data/departements.mjs pour les départements (nom, préfecture, variantes) ;
// scripts/data/us-states.mjs pour les États-Unis (États, district fédéral, territoires) ;
// scripts/data/rivers.mjs pour les grands fleuves (noms, pays traversés, embouchure).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as FR from "./data/fr.mjs";
import { DEPARTEMENTS } from "./data/departements.mjs";
import { US_STATES, US_TERRITORIES } from "./data/us-states.mjs";
import { RIVERS } from "./data/rivers.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const countries = require("world-countries/countries.json");
const world = JSON.parse(fs.readFileSync(path.join(ROOT, "public/countries.json"), "utf8"));
const mapIds = new Set(world.objects.countries.geometries.map(g => g.id).filter(Boolean));
const mapNames = new Set(world.objects.countries.geometries.map(g => g.properties.name));

const TINY_KM2 = 100; // en dessous, le pays n'est qu'un point : exclu des modes Formes et Localiser
const KOSOVO_ID = "XK"; // pas de code numérique ISO

const continentOf = c => c.region === "Americas" ? (c.subregion === "South America" ? "sa" : "na")
  : { Africa: "af", Asia: "as", Europe: "eu", Oceania: "oc" }[c.region];

const keep = c => c.unMember || FR.EXTRA_STATES.includes(c.cca2) || FR.TERRITORIES.includes(c.cca2);
const errors = [];
const rows = countries.filter(keep).map(c => {
  const iso = c.cca2, id = c.ccn3 || (iso === "XK" ? KOSOVO_ID : null);
  const caps = FR.CAPITALS[iso];
  if (!caps) errors.push(`capitale manquante : ${iso} ${c.translations.fra.common}`);
  const onMap = mapIds.has(id) || (iso === "XK" && mapNames.has("Kosovo"));
  return {
    id, iso,
    name: FR.NAMES[iso] ?? c.translations.fra.common,
    alt: FR.ALT[iso] ?? [],
    cap: caps?.[0] ?? "", capAlt: caps?.slice(1) ?? [],
    continents: FR.CONTINENTS[iso] ?? [continentOf(c)],
    eu: FR.EU.includes(iso),
    onMap, tiny: c.area < TINY_KM2,
    ...(FR.STATUS[iso] ? { status: FR.STATUS[iso] } : {}),
  };
});
for (const iso of Object.keys(FR.CAPITALS)) if (!rows.some(r => r.iso === iso)) errors.push(`capitale sans pays : ${iso}`);
for (const r of RIVERS) for (const iso of r.countries) if (!rows.some(c => c.iso === iso)) errors.push(`fleuve ${r.code} : pays inconnu ${iso}`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

rows.sort((a, b) => a.name.localeCompare(b.name, "fr"));
const deps = DEPARTEMENTS.map(([code, name, cap, alt = [], capAlt = []]) => ({ code, name, alt, cap, capAlt }));
const us = US_STATES.map(([code, name, cap, alt = [], capAlt = []]) => ({ code, name, alt, cap, capAlt,
  ...(US_TERRITORIES.includes(code) ? { status: "territoire" } : {}) }));
// les tronçons de Natural Earth ne servent qu'à scripts/build-rivers.mjs
const rivers = RIVERS.map(({ segments, ...r }) => r);
const list = rs => rs.map(r => "  " + JSON.stringify(r)).join(",\n");
const out = `// Fichier généré par scripts/build-data.mjs : ne pas modifier à la main.
// Données dérivées de world-countries (https://github.com/mledoze/countries), sous licence ODbL :
// ce fichier est lui aussi sous ODbL (voir licenses/world-countries.txt).
(function(root){
"use strict";
const DATA = {countries: [
${list(rows)}
], departements: [
${list(deps)}
], usStates: [
${list(us)}
], rivers: [
${list(rivers)}
]};
if(typeof module==="object" && module.exports) module.exports = DATA; else root.GeoQuizData = DATA;
})(typeof globalThis!=="undefined" ? globalThis : this);
`;
fs.writeFileSync(path.join(ROOT, "public/data.js"), out);
const by = k => rows.filter(r => r.continents.includes(k)).length;
console.log(`public/data.js : ${rows.length} pays — Europe ${by("eu")}, Afrique ${by("af")}, Asie ${by("as")}, ` +
  `Amérique du Nord ${by("na")}, Amérique du Sud ${by("sa")}, Océanie ${by("oc")} ; ` +
  `hors carte : ${rows.filter(r => !r.onMap).map(r => r.name).join(", ")} ; ` +
  `très petits : ${rows.filter(r => r.tiny).map(r => r.name).join(", ")} ; ${deps.length} départements ; ${us.length} États et territoires des États-Unis ; ${rivers.length} fleuves`);
