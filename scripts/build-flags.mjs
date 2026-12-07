// Génère public/flags/ : un SVG par pays du quiz, nommé par son code ISO alpha-2 (FR.svg…).
//   node scripts/build-flags.mjs
// Source : svg-country-flags (dessins de Wikipédia, domaine public), allégés par svgo.
// Les drapeaux gardent leurs vraies proportions (Suisse carrée, Népal plus haut que large…).
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { optimize } from "svgo";
import core from "../public/core.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const PKG = path.dirname(require.resolve("svg-country-flags/package.json"));
const OUT = path.join(ROOT, "public/flags");

const codes = core.C.map(c => c.iso);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
let before = 0, after = 0;
for (const iso of codes) {
  const src = fs.readFileSync(path.join(PKG, "svg", `${iso.toLowerCase()}.svg`), "utf8");
  const { data } = optimize(src, {
    multipass: true,
    plugins: ["preset-default", "removeXlink", "removeScripts", "removeTitle", { name: "removeDesc", params: { removeAny: true } }],
  });
  // taille intrinsèque commune (1000 de large, hauteur selon les proportions) : la page réduit
  // l'image à la place disponible sans la déformer, ce qui suppose qu'elle soit assez grande
  const svg = data.replace(/^<svg[^>]*>/, root => {
    const [, , w, h] = root.match(/viewBox="([^"]+)"/)[1].trim().split(/[\s,]+/).map(Number);
    const attrs = root.replace(/\s(width|height)="[^"]*"/g, "");
    return attrs.replace(/^<svg/, `<svg width="1000" height="${Math.round(1000 * h / w)}"`);
  });
  fs.writeFileSync(path.join(OUT, `${iso}.svg`), svg + "\n");
  before += src.length; after += svg.length + 1;
}
const version = JSON.parse(fs.readFileSync(path.join(PKG, "package.json"))).version;
// le paquet n'a pas de fichier de licence : sa déclaration de domaine public est dans son README
const readme = fs.readFileSync(path.join(PKG, "README.md"), "utf8");
const notice = readme.match(/The source files were taken from Wikipedia[\s\S]*?\n\n/)[0].trim();
fs.writeFileSync(path.join(ROOT, "public/licenses/svg-country-flags.txt"),
  `svg-country-flags ${version}, Hampus Nilsson, https://github.com/hjnilsson/country-flags\n` +
  `Licence déclarée dans package.json : "PD" (domaine public).\n\n${notice}\n\n` +
  `Les fichiers de public/flags/ en sont dérivés par scripts/build-flags.mjs (allégés par svgo,\n` +
  `dimensions normalisées, titres et descriptions retirés).\n`);
const ko = n => `${Math.round(n / 1024)} Ko`;
console.log(`public/flags/ : ${codes.length} drapeaux (svg-country-flags ${version}), ${ko(before)} → ${ko(after)}`);
