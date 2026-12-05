import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout : sert public/ en local et joue dans le Chrome installé (pas de téléchargement).
// En intégration continue (CI), Chromium de Playwright, installé par le workflow.
// La page charge D3 et topojson-client depuis jsDelivr : une connexion réseau est nécessaire.
export default defineConfig({
  testDir: "test/e2e",
  timeout: 30_000,
  fullyParallel: true,
  // une nouvelle tentative en CI : la page dépend de jsDelivr, un aléa réseau ne doit pas bloquer la publication
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    ...devices["Desktop Chrome"],
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1280, height: 860 },
  },
  webServer: {
    command: "python3 -m http.server 4173 -d public",
    url: "http://localhost:4173",
    reuseExistingServer: true,
  },
});
