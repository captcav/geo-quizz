// geo-quizz : le service worker. Il garde les fichiers du jeu sur l'appareil, pour que le jeu
// s'ouvre sans réseau (dans le métro, en avion) et démarre tout de suite une fois installé comme app.
//
// Mises à jour : la publication remplace VERSION par le commit (.github/workflows/pages.yml). Le
// navigateur revérifie ce fichier à chaque ouverture : s'il a changé, le nouveau service worker
// télécharge la nouvelle version en arrière-plan dans un nouveau cache, puis remplace l'ancien.
// La page ouverte garde sa version ; la nouvelle sert à l'ouverture suivante.
//
// En local (VERSION "dev"), le réseau passe d'abord : une modification se voit au rechargement,
// et le cache ne sert que hors ligne.
const VERSION = "dev";
const CACHE = `geo-quizz-${VERSION}`;

// BEGIN fichiers (généré par scripts/build-sw.mjs : ne pas modifier à la main)
const SHELL = [
  "./",
  "app/actions.js",
  "app/boot.js",
  "app/game.js",
  "app/map.js",
  "app/panel.js",
  "app/phone.js",
  "core.js",
  "countries.json",
  "data.js",
  "departements.json",
  "favicon.svg",
  "fonts/hanken-grotesk-latin-ext.woff2",
  "fonts/hanken-grotesk-latin.woff2",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "index.html",
  "lib.js",
  "manifest.webmanifest",
  "rivers.json",
  "scores.html",
  "scores.js",
  "style.css",
  "us-states.json",
];
const FLAGS = [
  "flags/AD.svg","flags/AE.svg","flags/AF.svg","flags/AG.svg","flags/AL.svg","flags/AM.svg","flags/AO.svg","flags/AR.svg","flags/AT.svg","flags/AU.svg",
  "flags/AZ.svg","flags/BA.svg","flags/BB.svg","flags/BD.svg","flags/BE.svg","flags/BF.svg","flags/BG.svg","flags/BH.svg","flags/BI.svg","flags/BJ.svg",
  "flags/BN.svg","flags/BO.svg","flags/BR.svg","flags/BS.svg","flags/BT.svg","flags/BW.svg","flags/BY.svg","flags/BZ.svg","flags/CA.svg","flags/CD.svg",
  "flags/CF.svg","flags/CG.svg","flags/CH.svg","flags/CI.svg","flags/CL.svg","flags/CM.svg","flags/CN.svg","flags/CO.svg","flags/CR.svg","flags/CU.svg",
  "flags/CV.svg","flags/CY.svg","flags/CZ.svg","flags/DE.svg","flags/DJ.svg","flags/DK.svg","flags/DM.svg","flags/DO.svg","flags/DZ.svg","flags/EC.svg",
  "flags/EE.svg","flags/EG.svg","flags/EH.svg","flags/ER.svg","flags/ES.svg","flags/ET.svg","flags/FI.svg","flags/FJ.svg","flags/FK.svg","flags/FM.svg",
  "flags/FR.svg","flags/GA.svg","flags/GB.svg","flags/GD.svg","flags/GE.svg","flags/GH.svg","flags/GL.svg","flags/GM.svg","flags/GN.svg","flags/GQ.svg",
  "flags/GR.svg","flags/GT.svg","flags/GW.svg","flags/GY.svg","flags/HN.svg","flags/HR.svg","flags/HT.svg","flags/HU.svg","flags/ID.svg","flags/IE.svg",
  "flags/IL.svg","flags/IN.svg","flags/IQ.svg","flags/IR.svg","flags/IS.svg","flags/IT.svg","flags/JM.svg","flags/JO.svg","flags/JP.svg","flags/KE.svg",
  "flags/KG.svg","flags/KH.svg","flags/KI.svg","flags/KM.svg","flags/KN.svg","flags/KP.svg","flags/KR.svg","flags/KW.svg","flags/KZ.svg","flags/LA.svg",
  "flags/LB.svg","flags/LC.svg","flags/LI.svg","flags/LK.svg","flags/LR.svg","flags/LS.svg","flags/LT.svg","flags/LU.svg","flags/LV.svg","flags/LY.svg",
  "flags/MA.svg","flags/MC.svg","flags/MD.svg","flags/ME.svg","flags/MG.svg","flags/MH.svg","flags/MK.svg","flags/ML.svg","flags/MM.svg","flags/MN.svg",
  "flags/MR.svg","flags/MT.svg","flags/MU.svg","flags/MV.svg","flags/MW.svg","flags/MX.svg","flags/MY.svg","flags/MZ.svg","flags/NA.svg","flags/NC.svg",
  "flags/NE.svg","flags/NG.svg","flags/NI.svg","flags/NL.svg","flags/NO.svg","flags/NP.svg","flags/NR.svg","flags/NZ.svg","flags/OM.svg","flags/PA.svg",
  "flags/PE.svg","flags/PG.svg","flags/PH.svg","flags/PK.svg","flags/PL.svg","flags/PR.svg","flags/PS.svg","flags/PT.svg","flags/PW.svg","flags/PY.svg",
  "flags/QA.svg","flags/RO.svg","flags/RS.svg","flags/RU.svg","flags/RW.svg","flags/SA.svg","flags/SB.svg","flags/SC.svg","flags/SD.svg","flags/SE.svg",
  "flags/SG.svg","flags/SI.svg","flags/SK.svg","flags/SL.svg","flags/SM.svg","flags/SN.svg","flags/SO.svg","flags/SR.svg","flags/SS.svg","flags/ST.svg",
  "flags/SV.svg","flags/SY.svg","flags/SZ.svg","flags/TD.svg","flags/TG.svg","flags/TH.svg","flags/TJ.svg","flags/TL.svg","flags/TM.svg","flags/TN.svg",
  "flags/TO.svg","flags/TR.svg","flags/TT.svg","flags/TV.svg","flags/TW.svg","flags/TZ.svg","flags/UA.svg","flags/UG.svg","flags/US.svg","flags/UY.svg",
  "flags/UZ.svg","flags/VA.svg","flags/VC.svg","flags/VE.svg","flags/VN.svg","flags/VU.svg","flags/WS.svg","flags/XK.svg","flags/YE.svg","flags/ZA.svg",
  "flags/ZM.svg","flags/ZW.svg",
];
// END fichiers

// Installation : les pages, scripts, polices et frontières d'abord (indispensables), puis les
// drapeaux, chacun à part (un drapeau qui échoue sera pris plus tard, au moment où il servira).
// cache:"reload" évite de reprendre une ancienne version gardée par le cache HTTP du navigateur.
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(url => new Request(url, { cache: "reload" })));
    await Promise.allSettled(FLAGS.map(url => cache.add(new Request(url, { cache: "reload" }))));
    await self.skipWaiting();
  })());
});

// Activation : on efface les caches des versions précédentes.
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("geo-quizz-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Les fichiers du site seulement. Les pages appellent leurs fichiers avec « ?v=<commit> » : ce
// suffixe est ignoré pour retrouver un fichier dans le cache, qui ne contient qu'une version.
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  event.respondWith(VERSION === "dev" ? networkFirst(req) : cacheFirst(req));
});

async function cacheFirst(req) {
  const hit = await (await caches.open(CACHE)).match(req, { ignoreSearch: true });
  return hit || fetchAndKeep(req);
}
async function networkFirst(req) {
  try { return await fetchAndKeep(req); }
  catch (err) {
    const hit = await (await caches.open(CACHE)).match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}
// va chercher le fichier sur le réseau et le garde (une licence ouverte, un drapeau manqué…)
async function fetchAndKeep(req) {
  const res = await fetch(req);
  if (res.ok && res.type === "basic") (await caches.open(CACHE)).put(req, res.clone());
  return res;
}
