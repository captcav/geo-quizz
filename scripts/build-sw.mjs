// Met à jour la liste des fichiers que le service worker garde sur l'appareil (public/sw.js,
// entre « BEGIN fichiers » et « END fichiers ») :
//   node scripts/build-sw.mjs
// SHELL : ce qu'il faut pour jouer (pages, scripts, style, polices, frontières, icônes) ;
// FLAGS : les drapeaux, pris ensuite, chacun à part. À relancer quand un fichier s'ajoute à public/
// (npm run build le fait ; la CI vérifie que sw.js est à jour, et un test unitaire aussi).
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");
const SW = path.join(PUBLIC, "sw.js");
const ls = (dir, ext) => fs.readdirSync(path.join(PUBLIC, dir)).filter(f => f.endsWith(ext)).map(f => dir ? `${dir}/${f}` : f);

const SHELL = ["./", ...[
  ...ls("", ".html"), ...ls("", ".js").filter(f => f !== "sw.js"), ...ls("", ".json"), ...ls("", ".css"),
  "favicon.svg", "manifest.webmanifest", ...ls("app", ".js"), ...ls("fonts", ".woff2"), ...ls("icons", ".png"),
].sort()];
const FLAGS = ls("flags", ".svg").sort();

// une ligne par fichier, sauf les drapeaux : dix par ligne
const list = (name, files, perLine = 1) => {
  const lines = [];
  for (let i = 0; i < files.length; i += perLine) lines.push("  " + files.slice(i, i + perLine).map(f => JSON.stringify(f)).join(",") + ",");
  return `const ${name} = [\n${lines.join("\n")}\n];`;
};
const block = `// BEGIN fichiers (généré par scripts/build-sw.mjs : ne pas modifier à la main)\n${list("SHELL", SHELL)}\n${list("FLAGS", FLAGS, 10)}\n// END fichiers`;
const src = fs.readFileSync(SW, "utf8");
const out = src.replace(/\/\/ BEGIN fichiers[\s\S]*?\/\/ END fichiers/, block);
if (!/\/\/ BEGIN fichiers[\s\S]*?\/\/ END fichiers/.test(src)) throw new Error("sw.js : marqueurs BEGIN/END fichiers introuvables");
fs.writeFileSync(SW, out);
console.log(`public/sw.js : ${SHELL.length} fichiers pour jouer, ${FLAGS.length} drapeaux`);
