// Joue une partie dans chacun des modes et des régions, dans un vrai navigateur.
import { test, expect } from "@playwright/test";

// Ordre fixé pour des tests reproductibles : France, Allemagne, Italie, puis le reste.
const FIRST = ["250", "276", "380"];

// Pose une partie enregistrée avant le chargement (une seule fois par onglet, pour que reload la garde).
async function seed(page, { kind = "pays", set = "europe", order } = {}) {
  await page.addInitScript(([state]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("geo-quizz", JSON.stringify(state));   // SAVE_KEY de index.html
  }, [{ set, kind, order: order ?? FIRST, idx: 0, found: [], skipped: [], errors: 0, hint: 0, elapsed: 0 }]);
}

async function open(page) {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("/");
  await expect(page.locator("#load")).toBeHidden();
  // sur téléphone, la page s'ouvre sur l'écran de départ : la carte ne se dessine qu'en jouant
  if (!(await page.locator("#start").isVisible())) await expect(page.locator("path.land").first()).toBeAttached();
  return errors;
}

// Écran de téléphone : avec le profil iPhone (projet iphone), on garde son écran ; sinon (Chrome,
// Safari de bureau), on réduit la fenêtre à la taille donnée.
const phone = async (page, width, height) => {
  if (page.viewportSize().width > 500) await page.setViewportSize({ width, height });
};

// Le rectangle de la silhouette (mode Formes), une fois dessinée : WebKit la dessine un peu plus tard.
const silBox = async page => {
  await expect(page.locator("#shape path.sil")).toBeVisible();
  return page.locator("#shape path.sil").boundingBox();
};

const answer = async (page, text) => {
  await page.fill("#answer", text);
  await page.press("#answer", "Enter");
};

// Le pays à deviner, lu dans la page (crochet de test en lecture seule).
const current = page => page.evaluate(() => window.__geoQuiz.current());

// Le pays à deviner est-il visible au premier plan quelque part sur la carte ?
// Balaye une grille de points sur la carte : si un calque le recouvre, aucun point ne le touche.
// (Le centre de son rectangle ne suffit pas toujours : la France des données inclut l'outre-mer.)
// On réessaie jusqu'à 4 s : sous la charge des tests en parallèle, l'animation de zoom peut finir tard.
async function targetIsOnTop(page) {
  const found = () => page.evaluate(() => {
    const f = document.getElementById("fig").getBoundingClientRect();
    const bottom = Math.min(f.bottom, innerHeight);
    // les micro-États (Vatican, Monaco) font 1 ou 2 px : la grille les rate, on teste aussi leur centre
    for (const t of document.querySelectorAll("path.target")) {
      const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x > f.left && x < f.right && y > f.top && y < bottom && document.elementFromPoint(x, y) === t) return true;
    }
    for (let x = f.left + 4; x < f.right; x += 12)
      for (let y = f.top + 4; y < bottom; y += 12)
        if (document.elementFromPoint(x, y)?.classList.contains("target")) return true;
    return false;
  });
  for (const t0 = Date.now(); Date.now() - t0 < 4000; await page.waitForTimeout(200)) if (await found()) return true;
  return found();
}

test("la page se charge sans erreur et le chronomètre tourne", async ({ page }) => {
  const errors = await open(page);
  await expect(page.locator("#s-left")).toHaveText("47");
  await expect(page.locator("#region")).toHaveValue("europe");
  expect(await page.locator("path.land").count()).toBeGreaterThan(40);
  await expect(page.locator("#s-time")).not.toHaveText("0:00", { timeout: 3000 });
  expect(errors).toEqual([]);
});

test("la page ne demande rien à un autre site, et la police est la sienne", async ({ page }) => {
  const outside = [];
  page.on("request", r => { if (!r.url().startsWith("http://localhost")) outside.push(r.url()); });
  await seed(page);
  await open(page);
  await page.evaluate(() => document.fonts.ready);
  expect(outside).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check('16px "Hanken Grotesk"') && [...document.fonts].some(f => f.family.includes("Hanken") && f.status === "loaded"))).toBe(true);
});

// Compte les dessins complets de la carte : drawMap() remplace le groupe racine de #map.
const countDraws = page => page.addInitScript(() => {
  window.__draws = 0;
  document.addEventListener("DOMContentLoaded", () => new MutationObserver(ms => {
    for (const m of ms) window.__draws += [...m.addedNodes].filter(n => n.tagName === "g").length;
  }).observe(document.getElementById("map"), { childList: true }));
});

test("la carte n'est dessinée qu'une fois au chargement, et redessinée si la fenêtre change de largeur", async ({ page }) => {
  await countDraws(page);
  await seed(page, { kind: "shape" });
  await open(page);
  await expect(page.locator("#shape path.sil")).toBeVisible();
  await page.waitForTimeout(500);   // laisse passer le premier appel de l'observateur de taille
  expect(await page.evaluate(() => window.__draws)).toBe(1);
  await page.setViewportSize({ width: 1100, height: 860 });
  await expect.poll(() => page.evaluate(() => window.__draws)).toBe(2);
});

test("téléphone : « Jouer » dessine la carte une seule fois", { tag: "@phone" }, async ({ page }) => {
  await countDraws(page);
  await phone(page, 390, 844);
  await open(page);
  await page.click("#play");
  await expect(page.locator("path.land").first()).toBeAttached();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__draws)).toBe(1);
});

test("mode Pays : le pays en rose est visible, bonne et mauvaise réponses", async ({ page }) => {
  await seed(page);
  await open(page);
  await expect(page.locator("#shape")).toBeHidden();
  await expect(page.locator("#flag")).toBeHidden();
  expect(await targetIsOnTop(page)).toBe(true);

  await answer(page, "Allemagne");
  await expect(page.locator("#fb")).toHaveText("Non, ce n'est pas Allemagne. Réessayez.");
  await expect(page.locator("#s-err")).toHaveText("1");
  await expect(page.locator("#prompt")).toHaveText("Pays 1 sur 3");

  await answer(page, "france");
  await expect(page.locator("#fb")).toHaveText("Oui, c'est France !");
  await expect(page.locator("#s-found")).toHaveText("1");
  await expect(page.locator("#prompt")).toHaveText("Pays 2 sur 3");
  expect((await current(page)).name).toBe("Allemagne");
});

test("mode Capitales : invite, nom local accepté, messages ciblés", async ({ page }) => {
  await seed(page, { kind: "cap" });
  await open(page);
  await expect(page.locator("#title")).toHaveText("Quelle est cette capitale ?");
  await expect(page.locator("#prompt")).toHaveText("France");
  await expect(page.locator("#sub")).toHaveText("Quelle est sa capitale ? (1 sur 3)");
  expect(await targetIsOnTop(page)).toBe(true);

  await answer(page, "France");
  await expect(page.locator("#fb")).toContainText("on cherche sa capitale");
  await answer(page, "Berlin");
  await expect(page.locator("#fb")).toHaveText("Non, Berlin est la capitale de Allemagne. Réessayez.");
  await answer(page, "Paris");
  await expect(page.locator("#fb")).toHaveText("Oui, la capitale de France est Paris !");
  await expect(page.locator("#prompt")).toHaveText("Allemagne");
});

test("mode Formes : silhouette seule, sans outils de zoom, 44 pays", async ({ page }) => {
  await seed(page, { kind: "shape" });
  await open(page);
  await expect(page.locator("#shape")).toBeVisible();
  await expect(page.locator(".tools")).toBeHidden();
  await expect(page.locator("#region option:checked")).toHaveText("Europe (44)");
  const box = await silBox(page);
  expect(box.width).toBeGreaterThan(150);
  expect(box.height).toBeGreaterThan(150);

  await answer(page, "France");
  await expect(page.locator("#s-found")).toHaveText("1");
  await expect(page.locator("#prompt")).toHaveText("Forme 2 sur 3");
});

test("mode Drapeaux : le bon drapeau est chargé, puis le suivant", async ({ page }) => {
  await seed(page, { kind: "flag" });
  await open(page);
  const img = page.locator("#flag-img");
  await expect(page.locator("#flag")).toBeVisible();
  await expect(img).toHaveAttribute("src", "flags/FR.svg");
  await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);

  await answer(page, "France");
  await expect(img).toHaveAttribute("src", "flags/DE.svg");
  await expect(page.locator("#prompt")).toHaveText("Drapeau 2 sur 3");
});

test("revenir au mode Pays après Formes et Drapeaux réaffiche la carte", async ({ page }) => {
  await seed(page, { kind: "flag" });
  await open(page);
  await page.click("#kind-shape");
  await page.click("#kind-pays");
  await expect(page.locator("#shape")).toBeHidden();
  await expect(page.locator("#flag")).toBeHidden();
  await expect(page.locator(".tools")).toBeVisible();
  expect(await targetIsOnTop(page)).toBe(true);
});

test("la croix vide le champ et y laisse le curseur", async ({ page }) => {
  await seed(page);
  await open(page);
  await expect(page.locator("#clear")).toBeHidden();       // champ vide : pas de croix
  await page.fill("#answer", "Atlantide");
  await expect(page.locator("#clear")).toBeVisible();
  await page.click("#clear");
  await expect(page.locator("#answer")).toHaveValue("");
  await expect(page.locator("#answer")).toBeFocused();
  await expect(page.locator("#clear")).toBeHidden();
});

test("meilleurs scores : une partie terminée est classée, le bilan donne son rang, la page la montre", async ({ page }) => {
  await seed(page);
  await open(page);
  await answer(page, "Atlantide");                                   // une erreur
  for (let i = 0; i < 3; i++) await answer(page, (await current(page)).name);
  await expect(page.locator("#end .best")).toHaveText("Premier score enregistré pour cette région et ce mode.");
  // deuxième partie, sans erreur : nouveau record. La page enregistre sa partie en la quittant :
  // la nouvelle est donc posée au début du chargement suivant.
  await page.addInitScript(() => {
    if (sessionStorage.getItem("second")) return;
    if (!sessionStorage.getItem("first-done")) return;
    sessionStorage.setItem("second", "1");
    localStorage.setItem("geo-quizz", JSON.stringify({ set: "europe", kind: "pays", order: ["250", "276", "380"], idx: 0, found: [], skipped: [], errors: 0, hint: 0, elapsed: 0 }));
  });
  await page.evaluate(() => sessionStorage.setItem("first-done", "1"));
  await page.reload();
  await expect(page.locator("#prompt")).toHaveText("Pays 1 sur 3");
  for (let i = 0; i < 3; i++) await answer(page, (await current(page)).name);
  await expect(page.locator("#end .best")).toHaveText("Nouveau record !");
  await page.reload();                                                // le bilan retrouve son rang après un rechargement
  await expect(page.locator("#end .best")).toHaveText("Nouveau record !");
  await page.click("#to-scores");
  await expect(page).toHaveURL(/scores\.html\?last=.+#europe%7Cpays$/);
  await expect(page.locator(".region-scores h2")).toHaveText(["Europe"]);
  await expect(page.locator(".region-scores h3")).toHaveText(["Pays"]);
  const rows = page.locator(".scores-table tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toHaveClass("last");                      // la partie qui vient de finir
  await expect(rows.nth(0).locator("td").nth(1)).toHaveText("3 / 3 (100 %)");
  await expect(rows.nth(0).locator("td").nth(2)).toHaveText("0");
  await expect(rows.nth(1).locator("td").nth(2)).toHaveText("1");
  page.once("dialog", d => d.accept());
  await page.click("#reset");
  await expect(page.locator(".empty")).toBeVisible();
  await page.click("text=‹ Retour au jeu");
  await expect(page.locator("#end")).toBeVisible();                   // la partie terminée est toujours là
});

test("le trophée de la barre du haut mène aux scores, sans faire passer la barre sur deux lignes en 1000 px", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  const errors = await open(page);
  const bar = await page.locator(".topbar").boundingBox();
  const link = page.getByRole("link", { name: "Meilleurs scores" });
  const box = await link.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
  expect(bar.height).toBeLessThan(80);   // une seule ligne
  await link.click();
  await expect(page.locator("h1")).toHaveText("Meilleurs scores");
  await expect(page.locator(".empty")).toBeVisible();   // la page a fini de s'afficher
  expect(errors).toEqual([]);                            // sans ancre dans l'adresse, pas d'erreur
});

test("téléphone : l'écran de départ mène aux meilleurs scores", { tag: "@phone" }, async ({ page }) => {
  await phone(page, 390, 844);
  const errors = await open(page);
  await page.click(".start-scores a");
  await expect(page.locator("h1")).toHaveText("Meilleurs scores");
  await expect(page.locator(".empty")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("Indice puis Passer", async ({ page }) => {
  await seed(page);
  await open(page);
  await page.click("#hint");
  await expect(page.locator("#fb")).toHaveText("Indice : sa capitale est Paris.");
  await page.click("#hint");
  await expect(page.locator("#fb")).toContainText("commence par « Fr »");
  await page.click("#skip");
  await expect(page.locator("#fb")).toHaveText("C'était France.");
  await expect(page.locator("#s-left")).toHaveText("2");
  await expect(page.locator("#s-found")).toHaveText("0");
});

test("changer de mode lance une nouvelle partie", async ({ page }) => {
  await seed(page);
  await open(page);
  await answer(page, "France");
  await expect(page.locator("#s-found")).toHaveText("1");
  await page.click("#kind-cap");
  await expect(page.locator("#s-found")).toHaveText("0");
  await expect(page.locator("#s-left")).toHaveText("47");
  await expect(page.locator("#kind-cap")).toHaveAttribute("aria-pressed", "true");
});

test("la partie reprend après un rechargement", async ({ page }) => {
  await seed(page);
  await open(page);
  await answer(page, "France");
  await expect(page.locator("#s-found")).toHaveText("1");
  await page.reload();
  await expect(page.locator("#load")).toBeHidden();
  await expect(page.locator("#s-found")).toHaveText("1");
  await expect(page.locator("#prompt")).toHaveText("Pays 2 sur 3");
});

test("une partie complète sur l'UE en mode Drapeaux se termine sans faute", async ({ page }) => {
  await open(page);
  await page.click("#kind-flag");
  await page.selectOption("#region", "eu");
  for (let i = 0; i < 27; i++) await answer(page, (await current(page)).name);
  const end = page.locator("#end");
  await expect(end).toBeVisible();
  await expect(end).toContainText("Sans faute !");
  await expect(end).toContainText("27 pays trouvés sur 27 (100 %), 0 erreur");
  const t = await page.locator("#s-time").textContent();
  await page.waitForTimeout(1300);
  await expect(page.locator("#s-time")).toHaveText(t); // chronomètre arrêté
  await expect(page.locator("#answer")).toBeDisabled();
});

test("téléphone : l'écran de départ choisit la région et le mode, « ‹ » y revient, « Reprendre » reprend", { tag: "@phone" }, async ({ page }) => {
  await phone(page, 390, 844);
  await seed(page, { order: ["250", "380", "578"] });
  await open(page);
  await expect(page.locator("#start")).toBeVisible();
  await expect(page.locator("#fig")).toBeHidden();
  await expect(page.locator("#resume")).toBeHidden();             // rien de joué encore
  await expect(page.locator("#play")).toHaveText("Jouer : Europe, Pays");
  await page.click('#start-regions [data-set="france"]');
  await expect(page.locator("#play")).toHaveText("Jouer : France, Nom");
  await page.click('#start-kinds [data-pick="dpref"]');
  await expect(page.locator("#play")).toHaveText("Jouer : France, Préfectures");
  await page.click('#start-regions [data-set="europe"]');          // le mode équivalent suit la région
  await expect(page.locator("#play")).toHaveText("Jouer : Europe, Capitales");
  await page.click('#start-kinds [data-pick="pays"]');
  await page.click("#play");
  await expect(page.locator("#start")).toBeHidden();
  await expect(page.locator("#ctx-region")).toHaveText("Europe");
  await expect(page.locator("#ctx-mode")).toHaveText("Pays");
  await expect(page.locator("#pill-n")).toHaveText(/^0 \/ \d+$/);
  expect(await targetIsOnTop(page)).toBe(true);
  await answer(page, (await current(page)).name);
  await expect(page.locator("#pill-n")).toHaveText(/^1 \//);
  await page.click("#back");
  await expect(page.locator("#start")).toBeVisible();
  await expect(page.locator("#resume")).toContainText("Reprendre : Europe, Pays (1 /");
  await page.click("#resume");
  await expect(page.locator("#pill-n")).toHaveText(/^1 \//);
  expect(await targetIsOnTop(page)).toBe(true);
});

// Bug vu sur iPhone : après une partie finie, « Jouer » était désactivé (il porte la classe .submit,
// comme « Valider », que la fin de partie désactive). Deux façons de revenir à l'écran de départ.
for (const way of ["meilleurs scores puis retour au jeu", "bouton ‹"]) {
  test(`téléphone : après une partie finie, ${way}, « Jouer » lance l'Afrique`, { tag: "@phone" }, async ({ page }) => {
    await phone(page, 390, 844);
    // une partie entamée : la France et l'Allemagne trouvées, reste l'Italie
    await page.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("geo-quizz", JSON.stringify({ set: "europe", kind: "pays", order: ["250", "276", "380"], idx: 2, found: ["250", "276"], skipped: [], errors: 0, hint: 0, elapsed: 0 }));
    });
    const errors = await open(page);
    await page.click("#resume");
    await answer(page, "Italie");
    await expect(page.locator("#end")).toBeVisible();
    if (way === "bouton ‹") await page.click("#back");
    else {
      await page.click("#to-scores");
      await expect(page.locator("h1")).toHaveText("Meilleurs scores");
      await page.click("text=‹ Retour au jeu");
    }
    await expect(page.locator("#start")).toBeVisible();
    await page.click('#start-regions [data-set="africa"]');
    await expect(page.locator("#play")).toHaveText("Jouer : Afrique, Pays");
    await expect(page.locator("#play")).toBeEnabled();
    await page.click("#play");
    await expect(page.locator("#start")).toBeHidden();
    await expect(page.locator("#ctx-region")).toHaveText("Afrique");
    await expect(page.locator("#pill-n")).toHaveText(/^0 \/ \d+$/);
    await expect(page.locator("#form .submit")).toBeEnabled();      // « Valider » se réactive
    // la carte est dessinée, un pays en rose (l'ordre est tiré au hasard : il peut s'agir d'une petite île)
    await expect(page.locator("path.target").first()).toBeAttached();
    expect(errors).toEqual([]);
  });
}

test("aucun défilement horizontal sur téléphone, au départ et dans chaque mode", { tag: "@phone" }, async ({ page }) => {
  await phone(page, 375, 760);
  await open(page);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow(), "départ").toBeLessThanOrEqual(0);
  const kinds = await page.locator("#start-kinds [data-pick]").evaluateAll(bs => bs.map(b => b.dataset.pick));
  expect(kinds).toEqual(["pays", "cap", "shape", "flag", "where"]);
  for (const kind of kinds) {
    await page.click(`#start-kinds [data-pick="${kind}"]`);
    await page.click("#play");
    await expect(page.locator("#fig")).toBeVisible();
    expect(await overflow(), kind).toBeLessThanOrEqual(0);
    await page.click("#back");
  }
});

test("téléphone : le champ sous la carte, au-dessus d'Indice et des statistiques, tout tient dans l'écran, le clavier se referme après une bonne réponse", { tag: "@phone" }, async ({ page }) => {
  await phone(page, 390, 844);
  await seed(page, { order: ["250", "380", "578"] });
  await open(page);
  await page.click("#play");
  await expect(page.locator("#fig")).toBeVisible();
  const input = await page.locator("#answer").boundingBox();
  const fig = await page.locator("#fig").boundingBox();
  expect(input.y).toBeGreaterThan(fig.y + fig.height);         // le champ est sous la carte
  const hint = await page.locator("#hint").boundingBox(), stats = await page.locator(".score").boundingBox();
  expect(input.y + input.height).toBeLessThanOrEqual(hint.y);   // au-dessus d'Indice et Passer
  expect(hint.y + hint.height).toBeLessThanOrEqual(stats.y);    // eux-mêmes au-dessus des statistiques
  expect(input.y + input.height).toBeLessThanOrEqual(page.viewportSize().height);   // et la carte comme le champ tiennent dans l'écran
  expect(await targetIsOnTop(page)).toBe(true);
  await page.evaluate(() => { window.__redraws = 0; new MutationObserver(() => window.__redraws++).observe(document.getElementById("map"), { childList: true }); });
  await page.focus("#answer");
  await answer(page, "Atlantide");
  await expect(page.locator("#fig #fb")).toHaveText("Ce n'est pas ça. Réessayez.");   // le message est sur la carte
  expect(await page.evaluate(() => document.activeElement.id)).toBe("answer");        // erreur : le clavier reste ouvert
  for (let i = 0; i < 2; i++) {
    await page.focus("#answer");
    await answer(page, (await current(page)).name);
    expect(await page.evaluate(() => document.activeElement.id)).not.toBe("answer");  // bonne réponse : il se referme
  }
  await expect(page.locator("#s-found")).toHaveText("2");
  expect((await page.locator("#fig").boundingBox()).y).toBe(fig.y);          // la carte n'a pas bougé
  expect(await page.evaluate(() => window.__redraws)).toBe(0);              // ni été redessinée
  expect(await targetIsOnTop(page)).toBe(true);
});

test("téléphone : Indice n'ouvre pas le clavier, et ne le ferme pas si le joueur tapait", { tag: "@phone" }, async ({ page }) => {
  await phone(page, 390, 844);
  await seed(page);
  await open(page);
  await page.click("#play");
  await expect(page.locator("#fig")).toBeVisible();
  const focused = () => page.evaluate(() => document.activeElement.id);
  await page.click("#hint");
  await expect(page.locator("#fig #fb")).toContainText("Indice :");
  expect(await focused()).not.toBe("answer");                      // clavier fermé : il le reste
  await page.focus("#answer");
  await page.keyboard.type("Fra");
  await page.click("#hint");
  await expect(page.locator("#fig #fb")).toContainText("Indice :");
  expect(await focused()).toBe("answer");                          // clavier ouvert : il le reste,
  await expect(page.locator("#answer")).toHaveValue("Fra");        // avec ce qui était tapé
});

test("le numéro de version s'affiche, sur ordinateur comme sur l'écran de départ du téléphone", async ({ page }) => {
  await open(page);
  const version = page.locator("aside .credits summary .version");
  await expect(version).toHaveText("version dev");                  // la publication y met la date et le commit
  await expect(version).toBeVisible();
  await phone(page, 390, 844);
  await page.reload();
  const start = page.locator("#start .credits summary .version");
  await expect(start).toBeVisible();
  const box = await start.boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
});

// Un point de l'écran où le pays d'id donné est au premier plan (le centre de son rectangle
// peut tomber ailleurs, comme pour la France avec l'outre-mer). On préfère un point bien à
// l'intérieur, entouré du même pays à 3 px : sur une côte, WebKit arrondit les coordonnées du clic
// autrement que elementFromPoint, et le clic tomberait dans la mer.
async function pointOn(page, id) {
  const p = await page.evaluate(id => {
    const f = document.getElementById("fig").getBoundingClientRect();
    const on = (x, y) => { const el = document.elementFromPoint(x, y); return el?.classList.contains("land") && el.__data__?.item?.id === id; };
    let edge = null;
    for (let x = f.left + 4; x < f.right; x += 6)
      for (let y = f.top + 4; y < Math.min(f.bottom, innerHeight); y += 6) {
        if (!on(x, y)) continue;
        if (on(x - 3, y) && on(x + 3, y) && on(x, y - 3) && on(x, y + 3)) return { x: Math.round(x), y: Math.round(y) };
        edge ??= { x, y };
      }
    return edge;
  }, id);
  expect(p, `pays ${id} introuvable à l'écran`).not.toBeNull();
  return p;
}
const zoomScale = page => page.evaluate(() => d3.zoomTransform(document.getElementById("map")).k);

test("mode Localiser : cliquer le bon pays, sans aide visuelle au départ", async ({ page }) => {
  await seed(page, { kind: "where" });
  await open(page);
  await expect(page.locator("#title")).toHaveText("Où est ce pays ?");
  await expect(page.locator("#prompt")).toHaveText("France");
  await expect(page.locator("#sub")).toHaveText("Cliquez sur ce pays sur la carte (1 sur 3)");
  await expect(page.locator("#form")).toBeHidden();
  await expect(page.locator("path.target")).toHaveCount(0);   // pas de pays en rose
  await page.waitForTimeout(900);
  expect(await zoomScale(page)).toBe(1);                      // vue d'ensemble

  const de = await pointOn(page, "276");
  await page.mouse.click(de.x, de.y);
  await expect(page.locator("#fb")).toHaveText("Non, ça c'est Allemagne. Réessayez.");
  await expect(page.locator("#s-err")).toHaveText("1");
  await expect(page.locator("#prompt")).toHaveText("France");

  const fr = await pointOn(page, "250");
  await page.mouse.click(fr.x, fr.y);
  await expect(page.locator("#fb")).toHaveText("Oui, c'est bien France !");
  await expect(page.locator("#s-found")).toHaveText("1");
  await expect(page.locator("#prompt")).toHaveText("Allemagne");
});

test("mode Localiser : le 1er indice rapproche la carte, le 2e montre le pays", async ({ page }) => {
  await seed(page, { kind: "where", order: ["380", "250", "276"] });   // Italie d'abord
  await open(page);
  await page.click("#hint");
  await expect(page.locator("#fb")).toHaveText("Indice : la carte se rapproche de sa région.");
  await expect(page.locator("path.target")).toHaveCount(0);
  await expect.poll(() => zoomScale(page)).toBeGreaterThan(1);
  await page.click("#hint");
  await expect(page.locator("#fb")).toHaveText("Indice : il clignote en rose sur la carte.");
  await expect(page.locator("path.target")).toHaveCount(1);
  expect(await targetIsOnTop(page)).toBe(true);
  // pays suivant : retour à la vue d'ensemble, plus de pays en rose
  await page.click("#skip");
  await expect(page.locator("#fb")).toHaveText("C'était Italie.");
  await expect(page.locator("path.target")).toHaveCount(0);
  await expect.poll(() => zoomScale(page)).toBe(1);
});

test("mode Localiser : le bouton Recentrer ne trahit pas le pays", async ({ page }) => {
  await seed(page, { kind: "where" });
  await open(page);
  await page.click("#zin");
  await expect.poll(() => zoomScale(page)).toBeGreaterThan(1);
  await page.click("#zfocus");
  await expect.poll(() => zoomScale(page)).toBe(1);
});

test("le menu Région liste les continents avec leur nombre de pays", async ({ page }) => {
  await open(page);
  const opts = await page.locator("#region option").allTextContents();
  expect(opts).toEqual(["Europe (47)", "Union européenne (27)", "Afrique (55)", "Asie (49)",
    "Amérique du Nord (25)", "Amérique du Sud (13)", "Océanie (14)", "Monde (201)", "France (départements) (101)", "États-Unis (États) (56)",
    "Fleuves du monde (46)"]);
});

test("passer en Afrique : nouvelle partie, carte de l'Afrique, pays visible", async ({ page }) => {
  const errors = await open(page);
  await page.selectOption("#region", "africa");
  await expect(page.locator("#s-left")).toHaveText("55");
  await expect(page.locator("#s-found")).toHaveText("0");
  const c = await current(page);
  expect(c.continents).toContain("af");
  expect(await targetIsOnTop(page)).toBe(true);
  await answer(page, c.name);
  await expect(page.locator("#s-found")).toHaveText("1");
  // la région choisie survit au rechargement
  await page.reload();
  await expect(page.locator("#load")).toBeHidden();
  await expect(page.locator("#region")).toHaveValue("africa");
  await expect(page.locator("#s-found")).toHaveText("1");
  expect(errors).toEqual([]);
});

test("Monde : 201 pays sur la carte, et le Brésil se devine", async ({ page }) => {
  await seed(page, { set: "world", order: ["076", "156", "036"] });
  await open(page);
  await expect(page.locator("#region")).toHaveValue("world");
  expect(await targetIsOnTop(page)).toBe(true);
  await answer(page, "Bresil");
  await expect(page.locator("#fb")).toHaveText("Oui, c'est Brésil !");
});

test("mode Formes hors d'Europe : la silhouette des États-Unis", async ({ page }) => {
  await seed(page, { kind: "shape", set: "namerica", order: ["840", "124", "484"] });
  await open(page);
  const box = await silBox(page);
  expect(box.width).toBeGreaterThan(150);
  expect(box.height).toBeGreaterThan(100);
  await answer(page, "États-Unis");
  await expect(page.locator("#prompt")).toHaveText("Forme 2 sur 3");
});

test("mode Localiser en Amérique du Sud : cliquer le Chili", async ({ page }) => {
  await seed(page, { kind: "where", set: "samerica", order: ["152", "032", "076"] });
  await open(page);
  await expect(page.locator("#prompt")).toHaveText("Chili");
  const ar = await pointOn(page, "032");
  await page.mouse.click(ar.x, ar.y);
  await expect(page.locator("#fb")).toHaveText("Non, ça c'est Argentine. Réessayez.");
  const cl = await pointOn(page, "152");
  await page.mouse.click(cl.x, cl.y);
  await expect(page.locator("#fb")).toHaveText("Oui, c'est bien Chili !");
});

test("Kiribati : la carte va aux îles Gilbert et un cercle signale l'archipel", async ({ page }) => {
  await seed(page, { set: "oceania", order: ["296", "036", "554"] });
  await open(page);
  await page.waitForTimeout(1200);   // fin du zoom
  await expect(page.locator("circle.ring")).toHaveCount(1);
  // le cercle est à l'écran, autour des îles Gilbert (Tarawa), pas au milieu du Pacifique
  const ring = await page.locator("circle.ring").boundingBox();
  const fig = await page.locator("#fig").boundingBox();
  expect(ring.x).toBeGreaterThan(fig.x);
  expect(ring.x + ring.width).toBeLessThan(fig.x + fig.width);
  const visibles = await page.evaluate(() => {
    const t = [...document.querySelectorAll("path.target")].map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
    return t.length;
  });
  expect(visibles).toBeGreaterThan(0);
  await expect(page.locator("path.target.dot").first()).toBeAttached();   // contour rose sur les îlots
});

// ---------- départements ----------
test("passer à la France : modes des départements, 101 départements, nom ou numéro acceptés", async ({ page }) => {
  const errors = await open(page);
  await page.click("#kind-cap");
  await page.selectOption("#region", "france");
  await expect(page.locator("#kinds button")).toHaveText(["Nom", "Numéro", "Préfectures", "Formes", "Localiser"]);
  await expect(page.locator("#kind-dpref")).toHaveAttribute("aria-pressed", "true");   // Capitales → Préfectures
  await page.click("#kind-dnom");
  await expect(page.locator("#s-left")).toHaveText("101");
  await expect(page.locator("path.target").first()).toBeAttached();
  expect(await targetIsOnTop(page)).toBe(true);
  const d = await current(page);
  await answer(page, d.code);
  await expect(page.locator("#fb")).toHaveText(`Oui : ${d.name} (${d.code}) !`);
  const d2 = await current(page);
  await answer(page, d2.name);
  await expect(page.locator("#s-found")).toHaveText("2");
  expect(errors).toEqual([]);
});

test("mode Numéro puis Préfectures sur des départements choisis", async ({ page }) => {
  await seed(page, { set: "france", kind: "dnum", order: ["D33", "D2A", "D75"] });
  await open(page);
  await expect(page.locator("#prompt")).toHaveText("Gironde");
  await answer(page, "Gironde");
  await expect(page.locator("#fb")).toHaveText("C'est un nom de département : on cherche son numéro. Réessayez.");
  await answer(page, "33");
  await expect(page.locator("#fb")).toHaveText("Oui, Gironde porte le numéro 33 !");
  await page.click("#hint");
  await expect(page.locator("#fb")).toHaveText("Indice : c'est l'un des deux départements de Corse.");
  await answer(page, "2a");
  await expect(page.locator("#prompt")).toHaveText("Paris");
  await page.click("#kind-dpref");
  await expect(page.locator("#title")).toHaveText("Quelle est cette préfecture ?");
});

test("mode Localiser : cliquer la Gironde, puis Mayotte dans son encart", async ({ page }) => {
  await seed(page, { set: "france", kind: "dwhere", order: ["D33", "D976", "D75"] });
  await open(page);
  await expect(page.locator("#prompt")).toHaveText("Gironde (33)");
  const landes = await pointOn(page, "D40");
  await page.mouse.click(landes.x, landes.y);
  await expect(page.locator("#fb")).toHaveText("Non, ça c'est Landes (40). Réessayez.");
  const gironde = await pointOn(page, "D33");
  await page.mouse.click(gironde.x, gironde.y);
  await expect(page.locator("#fb")).toHaveText("Oui, c'est bien Gironde !");
  // Mayotte est dans un encart : visible sans zoom, même après l'indice qui rapproche la carte
  await page.click("#hint");
  await page.waitForTimeout(900);
  expect(await zoomScale(page)).toBe(1);
  const mayotte = await pointOn(page, "D976");
  await page.mouse.click(mayotte.x, mayotte.y);
  await expect(page.locator("#s-found")).toHaveText("2");
});

test("Formes d'un département, et retour à l'Europe avec le mode équivalent", async ({ page }) => {
  await seed(page, { set: "france", kind: "dshape", order: ["D29", "D33"] });
  await open(page);
  const box = await silBox(page);
  expect(box.width).toBeGreaterThan(150);
  await answer(page, "Finistère");
  await expect(page.locator("#prompt")).toHaveText("Forme 2 sur 2");
  await page.selectOption("#region", "europe");
  await expect(page.locator("#kind-shape")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#s-left")).toHaveText("44");
  await expect(page.locator("#shape path.sil")).toBeVisible();
});

test("une partie de départements reprend après un rechargement", async ({ page }) => {
  await seed(page, { set: "france", kind: "dnom", order: ["D33", "D69", "D13"] });
  await open(page);
  await answer(page, "33");
  await page.reload();
  await expect(page.locator("#load")).toBeHidden();
  await expect(page.locator("#region")).toHaveValue("france");
  await expect(page.locator("#kind-dnom")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#prompt")).toHaveText("Département 2 sur 3");
  expect((await current(page)).name).toBe("Rhône");
});

test("passer aux États-Unis : modes des États, 56 entités, français ou anglais", async ({ page }) => {
  const errors = await open(page);
  await page.click("#kind-cap");
  await page.selectOption("#region", "usa");
  await expect(page.locator("#kinds button")).toHaveText(["Nom", "Capitales", "Formes", "Localiser"]);
  await expect(page.locator("#kind-ucap")).toHaveAttribute("aria-pressed", "true");
  await page.click("#kind-unom");
  await expect(page.locator("#s-left")).toHaveText("56");
  await expect(page.locator("path.target").first()).toBeAttached();
  expect(await targetIsOnTop(page)).toBe(true);
  const s = await current(page);
  await answer(page, s.alt[0] || s.name);
  await expect(page.locator("#s-found")).toHaveText("1");
  expect(errors).toEqual([]);
});

test("États-Unis, mode Capitales : messages ciblés et variantes acceptées", async ({ page }) => {
  await seed(page, { set: "usa", kind: "ucap", order: ["U48", "U22", "U72"] });
  await open(page);
  await expect(page.locator("#prompt")).toHaveText("Texas");
  await answer(page, "Texas");
  await expect(page.locator("#fb")).toHaveText("C'est un nom d'État : on cherche sa capitale. Réessayez.");
  await answer(page, "Austin");
  await expect(page.locator("#fb")).toHaveText("Oui, la capitale de Texas est Austin !");
  await answer(page, "Baton Rouge");
  await expect(page.locator("#prompt")).toHaveText("Porto Rico (territoire)");
  await expect(page.locator("#s-found")).toHaveText("2");
});

test("États-Unis, mode Localiser : l'Alaska et Guam se cliquent dans leurs encarts, sans zoom", async ({ page }) => {
  await seed(page, { set: "usa", kind: "uwhere", order: ["U06", "U02", "U66", "U48"] });
  await open(page);
  await expect(page.locator("#prompt")).toHaveText("Californie");
  const nevada = await pointOn(page, "U32");
  await page.mouse.click(nevada.x, nevada.y);
  await expect(page.locator("#fb")).toHaveText("Non, ça c'est Nevada. Réessayez.");
  const cal = await pointOn(page, "U06");
  await page.mouse.click(cal.x, cal.y);
  await expect(page.locator("#prompt")).toHaveText("Alaska");
  await page.click("#hint");
  await page.waitForTimeout(900);
  expect(await zoomScale(page)).toBe(1);
  const ak = await pointOn(page, "U02");
  await page.mouse.click(ak.x, ak.y);
  await expect(page.locator("#prompt")).toHaveText("Guam (territoire)");
  const guam = await pointOn(page, "U66");
  await page.mouse.click(guam.x, guam.y);
  await expect(page.locator("#s-found")).toHaveText("3");
});

test("États-Unis, mode Localiser : un encart minuscule (Mariannes du Nord) se clique en entier", async ({ page }) => {
  await seed(page, { set: "usa", kind: "uwhere", order: ["U69", "U60"] });
  await open(page);
  const rects = page.locator("rect.inset");
  await expect(rects).toHaveCount(7);
  await rects.nth(6).click({ position: { x: 4, y: 4 } });   // Samoa : mauvaise réponse
  await expect(page.locator("#fb")).toHaveText("Non, ça c'est Samoa américaines. Réessayez.");
  await rects.nth(5).click({ position: { x: 4, y: 4 } });
  await expect(page.locator("#prompt")).toHaveText("Samoa américaines (territoire)");
});

test("États-Unis : la forme du Texas, puis retour en France avec le mode Formes", async ({ page }) => {
  await seed(page, { set: "usa", kind: "ushape", order: ["U48", "U06"] });
  await open(page);
  const box = await silBox(page);
  expect(box.width).toBeGreaterThan(150);
  await answer(page, "Texas");
  await expect(page.locator("#prompt")).toHaveText("Forme 2 sur 2");
  await page.selectOption("#region", "france");
  await expect(page.locator("#kind-dshape")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#s-left")).toHaveText("101");
});

// Un point de la carte où le clic atteint ce fleuve : son trait de clic (path.hit), invisible et plus
// épais que le fleuve, est au premier plan. Coordonnées entières : dans WebKit, un clic à une position
// fractionnaire n'atteint pas toujours l'élément que elementFromPoint y trouve.
async function pointOnRiver(page, id) {
  const p = await page.evaluate(id => {
    const f = document.getElementById("fig").getBoundingClientRect();
    for (let x = Math.round(f.left) + 4; x < f.right; x += 4)
      for (let y = Math.round(f.top) + 4; y < Math.min(f.bottom, innerHeight); y += 4) {
        const el = document.elementFromPoint(x, y);
        if (el?.classList.contains("hit") && el.__data__?.item?.id === id) return { x, y };
      }
    return null;
  }, id);
  expect(p, `fleuve ${id} introuvable à l'écran`).not.toBeNull();
  return p;
}
// le fleuve en rose est-il dessiné, et dans la carte ?
async function riverShown(page) {
  const t = page.locator("path.river.target");
  await expect(t).toHaveCount(1);
  const r = await t.boundingBox(), f = await page.locator("#fig").boundingBox();
  return r.width + r.height > 20 && r.x < f.x + f.width && r.x + r.width > f.x && r.y < f.y + f.height && r.y + r.height > f.y;
}

test("passer aux fleuves : modes Nom et Localiser, carte des pays en décor, fleuve en rose", async ({ page }) => {
  const errors = await open(page);
  await page.click("#kind-cap");
  await page.selectOption("#region", "rworld");
  await expect(page.locator("#kinds button")).toHaveText(["Nom", "Localiser"]);
  await expect(page.locator("#kind-rnom")).toHaveAttribute("aria-pressed", "true");   // Capitales → Nom
  await expect(page.locator("#s-left")).toHaveText("46");
  await expect(page.locator("#title")).toHaveText("Quel est ce fleuve ?");
  await expect(page.locator("path.river")).toHaveCount(46);
  await expect(page.locator("path.decor").first()).toBeVisible();   // les pays, en décor
  expect(await riverShown(page)).toBe(true);
  const r = await current(page);
  await answer(page, r.alt[0] || r.name);
  await expect(page.locator("#s-found")).toHaveText("1");
  expect(errors).toEqual([]);
});

test("fleuves : même projection que le Monde, la carte est redessinée avec les fleuves", async ({ page }) => {
  await seed(page, { set: "world", kind: "pays", order: ["818", "566"] });
  await open(page);
  await expect(page.locator("path.river")).toHaveCount(0);
  await page.selectOption("#region", "rworld");
  await expect(page.locator("path.river")).toHaveCount(46);
  await expect(page.locator("#s-left")).toHaveText("46");
  await page.selectOption("#region", "world");
  await expect(page.locator("path.river")).toHaveCount(0);
});

test("fleuves, mode Nom : indices, nom local, Passer", async ({ page }) => {
  await seed(page, { set: "rworld", kind: "rnom", order: ["Rrhin", "Rpo", "Rseine"] });
  await open(page);
  await expect(page.locator("#prompt")).toHaveText("Fleuve 1 sur 3");
  await answer(page, "Danube");
  await expect(page.locator("#fb")).toHaveText("Non, ce n'est pas Danube. Réessayez.");
  await page.click("#hint");
  await expect(page.locator("#fb")).toHaveText("Indice : pays traversés : Suisse, Liechtenstein, Autriche, Allemagne, France, Pays-Bas.");
  await answer(page, "Rhein");
  await expect(page.locator("#fb")).toHaveText("Oui, c'est Rhin !");
  await page.click("#hint");
  await page.click("#hint");
  await expect(page.locator("#fb")).toHaveText("Indice : embouchure : la mer Adriatique, son nom commence par « P ».");
  await page.click("#skip");
  await expect(page.locator("#fb")).toHaveText("C'était Pô.");
  await expect(page.locator("#s-found")).toHaveText("1");
  expect(await riverShown(page)).toBe(true);
});

test("fleuves, mode Localiser : un clic près du trait suffit, le 2e indice montre le fleuve", async ({ page }) => {
  await seed(page, { set: "rworld", kind: "rwhere", order: ["Rloire", "Rdanube", "Rvolga"] });
  await open(page);
  await expect(page.locator("#prompt")).toHaveText("Loire");
  await expect(page.locator("#form")).toBeHidden();
  await expect(page.locator("path.target")).toHaveCount(0);
  const seine = await pointOnRiver(page, "Rseine");
  await page.mouse.click(seine.x, seine.y);
  await expect(page.locator("#fb")).toHaveText("Non, ça c'est Seine. Réessayez.");
  const loire = await pointOnRiver(page, "Rloire");
  await page.mouse.click(loire.x, loire.y);
  await expect(page.locator("#fb")).toHaveText("Oui, c'est bien Loire !");
  await page.click("#hint");
  await page.click("#hint");
  await expect(page.locator("#fb")).toHaveText("Indice : le fleuve clignote en rose sur la carte.");
  expect(await riverShown(page)).toBe(true);
  await page.waitForTimeout(900);   // fin du zoom vers le fleuve
  const danube = await pointOnRiver(page, "Rdanube");
  await page.mouse.click(danube.x, danube.y);
  await expect(page.locator("#s-found")).toHaveText("2");
  // survol d'un fleuve trouvé : son nom et son embouchure (après le retour à la vue d'ensemble ; la
  // partie continue, sinon le bilan couvrirait le bas de la carte)
  await page.waitForTimeout(900);
  const l2 = await pointOnRiver(page, "Rloire");
  await page.mouse.move(l2.x, l2.y, { steps: 4 });
  await expect(page.locator("#tip")).toHaveText("Loire · se jette dans l'océan Atlantique");
});

test("téléphone : les fleuves sur l'écran de départ", { tag: "@phone" }, async ({ page }) => {
  await phone(page, 390, 844);
  await open(page);
  await page.click('#start-regions [data-set="rworld"]');
  await expect(page.locator('#start-regions [data-set="rworld"]')).toContainText("46 fleuves");
  await expect(page.locator("#start-kinds button")).toHaveText(["Nom", "Localiser"]);
  await page.click("#play");
  await expect(page.locator("path.river").first()).toBeAttached();
  expect(await riverShown(page)).toBe(true);
});
