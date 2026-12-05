// public/lib.js n'embarque qu'une partie de D3 : chaque fonction appelée par la page doit y être.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const html = fs.readFileSync(path.join(PUBLIC, "index.html"), "utf8");
const lib = {};
vm.runInNewContext(fs.readFileSync(path.join(PUBLIC, "lib.js"), "utf8"), { globalThis: lib });

test("chaque fonction D3 et topojson de la page est dans lib.js", () => {
  for (const [ns, used] of [["d3", html.match(/\bd3\.\w+/g)], ["topojson", html.match(/\btopojson\.\w+/g)]])
    for (const name of new Set(used.map(u => u.split(".")[1])))
      assert.notEqual(lib[ns]?.[name], undefined, `${ns}.${name} manque dans public/lib.js : l'ajouter dans scripts/build-lib.mjs`);
});

test("la page ne dépend plus d'un CDN", () => {
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
});
