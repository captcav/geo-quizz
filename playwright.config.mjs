import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout : sert jeu/ en local et joue dans le Chrome installé (pas de téléchargement).
// La page charge D3 et topojson-client depuis jsDelivr : une connexion réseau est nécessaire.
export default defineConfig({
  testDir: "test/e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    channel: "chrome",
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 860 },
  },
  webServer: {
    command: "python3 -m http.server 4173 -d jeu",
    url: "http://localhost:4173",
    reuseExistingServer: true,
  },
});
