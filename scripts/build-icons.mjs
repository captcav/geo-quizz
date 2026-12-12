// Génère les icônes de l'app installée (écran d'accueil du téléphone) à partir de public/favicon.svg :
//   node scripts/build-icons.mjs        (npm run build:icons)
// Le globe est posé sur le fond de la page, carré et opaque : iOS n'accepte pas la transparence, et
// Android découpe l'icône en rond ou en carré arrondi (icône « maskable ») : le globe tient dans le
// disque central de 80 % qu'Android garantit de montrer.
// Rendu par le navigateur de Playwright. Hors de « npm run build » : le rendu varie légèrement d'un
// système à l'autre, et la CI, qui vérifie que les fichiers générés sont à jour, le verrait comme un écart.
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public/icons");
const BG = "#0a2540";          // --bg de style.css, et background_color du manifeste
const GLOBE = 0.72;            // diamètre du globe / côté de l'icône (zone sûre d'Android : 0.8)
const SIZES = { "icon-192.png": 192, "icon-512.png": 512, "apple-touch-icon.png": 180 };

const svg = fs.readFileSync(path.join(ROOT, "public/favicon.svg"), "utf8");
const uri = "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
fs.mkdirSync(OUT, { recursive: true });
// le Chrome installé s'il existe (comme les tests en local), sinon le Chromium de Playwright
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
for (const [file, size] of Object.entries(SIZES)) {
  // une page par taille : en changeant la taille d'une même page, un reste du dessin précédent apparaissait
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  // le globe du favicon a un rayon de 29 sur 64 : on l'agrandit pour que son diamètre fasse GLOBE × size
  const img = size * GLOBE * 64 / 58;
  await page.setContent(`<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${BG}"><img src="${uri}" style="width:${img}px;height:${img}px"></body>`);
  await page.locator("img").evaluate(i => i.decode());
  await page.screenshot({ path: path.join(OUT, file) });
  await page.close();
  console.log(`public/icons/${file} : ${size} px`);
}
await browser.close();
