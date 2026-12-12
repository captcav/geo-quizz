// L'app installable : manifeste, icônes, et liste des fichiers que le service worker garde sur l'appareil.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const read = f => fs.readFileSync(path.join(PUBLIC, f), "utf8");
const sw = read("sw.js");
// les listes SHELL et FLAGS de sw.js, sans l'exécuter comme service worker
const lists = {};
vm.runInNewContext(sw.match(/\/\/ BEGIN fichiers[\s\S]*?\/\/ END fichiers/)[0] + "\nout.SHELL = SHELL; out.FLAGS = FLAGS;", { out: lists });
const SHELL = [...lists.SHELL], FLAGS = [...lists.FLAGS];   // tableaux du contexte vm → tableaux ordinaires
// taille d'une image PNG, lue dans son en-tête
const pngSize = f => { const b = fs.readFileSync(path.join(PUBLIC, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("le manifeste : nom, ouverture en plein écran dans le dossier du jeu, icônes à la bonne taille", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.equal(m.name, "Geo-quizz");
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, "./");     // relatif : marche à la racine en local et dans /geo-quizz/ sur GitHub Pages
  assert.equal(m.scope, "./");
  assert.ok(m.icons.some(i => i.sizes === "192x192") && m.icons.some(i => i.sizes === "512x512"));
  assert.ok(m.icons.some(i => i.purpose === "maskable"));
  for (const i of m.icons) assert.deepEqual(pngSize(i.src), i.sizes.split("x").map(Number), i.src);
  assert.deepEqual(pngSize("icons/apple-touch-icon.png"), [180, 180]);
});

test("les deux pages déclarent le manifeste et l'icône pour iPhone", () => {
  for (const page of ["index.html", "scores.html"]) {
    const html = read(page);
    assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/, page);
    assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/, page);
  }
});

test("le service worker garde tous les fichiers des pages, et des fichiers qui existent", () => {
  for (const f of [...SHELL, ...FLAGS]) if (f !== "./") assert.ok(fs.existsSync(path.join(PUBLIC, f)), `${f} n'existe pas`);
  // chaque fichier local que les pages chargent (scripts, style, police, icônes, manifeste)
  for (const page of ["index.html", "scores.html"])
    for (const [, url] of read(page).matchAll(/(?:src|href)="([^"#:?]+)"/g))
      if (!url.endsWith("/") && !url.startsWith("licenses/") && url !== "scores.html")
        assert.ok(SHELL.includes(url), `${page} charge ${url}, absent de SHELL : relancer node scripts/build-sw.mjs`);
  for (const f of fs.readdirSync(path.join(PUBLIC, "app"))) assert.ok(SHELL.includes(`app/${f}`), `app/${f}`);
  for (const f of ["countries.json", "departements.json", "us-states.json", "scores.html", "./"]) assert.ok(SHELL.includes(f), f);
  assert.ok(!SHELL.includes("sw.js"));   // le navigateur gère lui-même le fichier du service worker
});

test("le service worker garde chaque drapeau", () => {
  assert.deepEqual(FLAGS, fs.readdirSync(path.join(PUBLIC, "flags")).filter(f => f.endsWith(".svg")).map(f => `flags/${f}`).sort());
});

test("dans le dépôt, le service worker est en version « dev » : la publication y met le commit", () => {
  assert.match(sw, /^const VERSION = "dev";$/m);
});
