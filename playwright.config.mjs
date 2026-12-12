import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout : sert public/ en local (la page ne charge rien d'un autre site).
// Trois navigateurs :
//   chrome  : toute la suite ; en local le Chrome installé, en intégration continue (CI) le Chromium de Playwright ;
//   safari  : toute la suite dans WebKit, le moteur de Safari ;
//   iphone  : les tests marqués @phone, dans WebKit avec un profil d'iPhone (écran, tactile, navigateur mobile).
// WebKit se télécharge une fois : npx playwright install webkit.
export default defineConfig({
  testDir: "test/e2e",
  timeout: 30_000,
  fullyParallel: true,
  // une nouvelle tentative en CI : une animation de zoom en retard sous la charge ne doit pas bloquer la publication
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  // service worker bloqué : sinon chaque test lui ferait télécharger tous les drapeaux. Le test du jeu
  // hors ligne (pwa.spec.mjs) l'autorise.
  use: { baseURL: "http://localhost:4173", serviceWorkers: "block" },
  projects: [
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome", viewport: { width: 1280, height: 860 } } },
    { name: "safari", use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 860 } } },
    { name: "iphone", use: { ...devices["iPhone 15"] }, grep: /@phone/ },
  ],
  webServer: {
    command: "python3 -m http.server 4173 -d public",
    url: "http://localhost:4173",
    reuseExistingServer: true,
  },
});
