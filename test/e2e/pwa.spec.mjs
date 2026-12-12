// L'app installable : une fois la page ouverte, le jeu marche sans réseau (service worker, public/sw.js).
import { test, expect } from "@playwright/test";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public");

// les autres tests bloquent le service worker (playwright.config.mjs) : celui-ci en a besoin
test.use({ serviceWorkers: "allow" });

test("hors ligne : le jeu, les drapeaux et les meilleurs scores s'ouvrent sans réseau", async ({ page, context, browserName }) => {
  // Playwright ne coupe le réseau des service workers que dans Chromium
  test.skip(browserName !== "chromium", "réseau coupé pour le service worker : Chromium seulement");
  await page.goto("/");
  await expect(page.locator("path.land").first()).toBeAttached();
  // le service worker contrôle la page et a gardé les pages, scripts, frontières et drapeaux
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const expected = await page.evaluate(async () => {
    const src = await (await fetch("sw.js")).text();
    return src.match(/BEGIN fichiers[\s\S]*END fichiers/)[0].match(/"[^"]+"/g).length;   // fichiers listés dans SHELL et FLAGS
  });
  expect(expected).toBeGreaterThan(220);
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("geo-quizz-dev")).keys()).length), { timeout: 20_000 })
    .toBeGreaterThanOrEqual(expected);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#load")).toBeHidden();
  await expect(page.locator("path.land").first()).toBeAttached();
  await expect(page.locator("path.target").first()).toBeAttached();
  await expect(page.locator("#s-left")).toHaveText("47");

  await page.click('#kinds [data-kind="flag"]');                      // un drapeau qui n'a pas encore servi
  const img = page.locator("#flag-img");
  await expect(page.locator("#flag")).toBeVisible();
  await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);

  await page.goto("/scores.html?last=x#europe%7Cpays");                // avec paramètre et ancre, comme le lien du bilan
  await expect(page.locator("h1")).toHaveText("Meilleurs scores");
  await page.click("text=‹ Retour au jeu");
  await expect(page.locator("path.land").first()).toBeAttached();
  await context.setOffline(false);
});

// Le mode du site en ligne, où la publication a mis un commit dans VERSION : les fichiers gardés
// servent d'abord, et une nouvelle version publiée n'arrive qu'à l'ouverture suivante.
// Un petit serveur sert public/ en simulant deux publications : il met `version` dans sw.js et,
// pour la seconde, ajoute une marque à core.js. (Playwright n'intercepte pas la vérification de
// sw.js que fait le navigateur : d'où ce serveur plutôt qu'une interception des requêtes.)
test("en ligne : les fichiers gardés servent d'abord, une nouvelle version arrive à l'ouverture suivante", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "service worker : vérifié dans Chromium");
  let version = "v1";
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
    ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
  const server = http.createServer((req, res) => {
    let file = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (file.endsWith("/")) file += "index.html";
    const full = path.join(PUBLIC, file);
    if (!full.startsWith(PUBLIC) || !fs.existsSync(full)) { res.writeHead(404); res.end(); return; }
    let body = fs.readFileSync(full);
    if (file === "/sw.js") body = body.toString().replace('const VERSION = "dev";', `const VERSION = "${version}";`);
    if (file === "/core.js" && version === "v2") body = body.toString() + "\nglobalThis.__published = 2;";
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" });
    res.end(body);
  });
  await new Promise(ok => server.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  const cacheNames = () => page.evaluate(() => caches.keys());
  const published = () => page.evaluate(() => globalThis.__published ?? 1);
  try {
    // première publication : le service worker v1 garde tout
    await page.goto(base + "/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(cacheNames).toEqual(["geo-quizz-v1"]);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    // seconde publication : core.js change. Le rechargement sert encore l'ancien core.js gardé,
    // pendant que le navigateur trouve le nouveau sw.js et télécharge la v2 en arrière-plan.
    version = "v2";
    await page.reload();
    await expect(page.locator("path.land").first()).toBeAttached();
    expect(await published()).toBe(1);
    await expect.poll(cacheNames, { timeout: 20_000 }).toEqual(["geo-quizz-v2"]);   // l'ancien cache est effacé

    // ouverture suivante : la nouvelle version
    await page.reload();
    await expect(page.locator("path.land").first()).toBeAttached();
    expect(await published()).toBe(2);
  } finally {
    server.close();
  }
});
