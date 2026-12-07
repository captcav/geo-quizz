// public/lib.js n'embarque qu'une partie de D3 : chaque fonction appelée par la page doit y être.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const html = fs.readFileSync(path.join(PUBLIC, "index.html"), "utf8");
// le code de l'interface : les scripts de public/app/, chargés par index.html
const appFiles = [...html.matchAll(/<script src="(app\/[a-z-]+\.js)">/g)].map(m => m[1]);
const app = appFiles.map(f => fs.readFileSync(path.join(PUBLIC, f), "utf8")).join("\n");
const lib = {};
vm.runInNewContext(fs.readFileSync(path.join(PUBLIC, "lib.js"), "utf8"), { globalThis: lib });

test("chaque fonction D3 et topojson de la page est dans lib.js", () => {
  for (const [ns, used] of [["d3", app.match(/\bd3\.\w+/g)], ["topojson", app.match(/\btopojson\.\w+/g)]])
    for (const name of new Set(used.map(u => u.split(".")[1])))
      assert.notEqual(lib[ns]?.[name], undefined, `${ns}.${name} manque dans public/lib.js : l'ajouter dans scripts/build-lib.mjs`);
});

test("index.html charge chaque script de public/app/, et rien d'autre n'y traîne", () => {
  assert.deepEqual([...appFiles].sort(), fs.readdirSync(path.join(PUBLIC, "app")).map(f => "app/" + f).sort());
  assert.doesNotMatch(html, /<script>/);   // plus de script dans la page elle-même
});

test("scores.html charge les données, core.js et son script", () => {
  const page = fs.readFileSync(path.join(PUBLIC, "scores.html"), "utf8");
  assert.deepEqual([...page.matchAll(/<script src="([^"]+)">/g)].map(m => m[1]), ["data.js", "core.js", "scores.js"]);
  assert.doesNotMatch(page, /https?:\/\/(?!www\.w3)/);
});

test("la page ne dépend plus d'un CDN", () => {
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
});
