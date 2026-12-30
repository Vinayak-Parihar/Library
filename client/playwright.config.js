// Browser tests: accessibility (axe), keyboard use and responsive layout.
// Needs MySQL/MariaDB; they use a throwaway database (see server/tests/uiServer.js).
//   npm run test:ui
// Phone emulation (touch and mobile viewport), for the phone sizes only:
//   UI_DEVICE="iPhone 14" npm run test:ui -- layout.spec.js -g "390x844|360x740|430x932"
import { defineConfig, devices } from "@playwright/test";

const PORT = process.env.UI_PORT || "4200";
const device = process.env.UI_DEVICE ? devices[process.env.UI_DEVICE] : null;

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  globalSetup: "./tests/global-setup.js",
  workers: 1, // the tests share one database
  timeout: 60000,
  // On GitHub each failure is also written on the run page, with the test name and reason
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...device,
    browserName: process.env.UI_BROWSER || device?.defaultBrowserType || "chromium",
    reducedMotion: "reduce",
    // The offline-page service worker hides requests from page.route() in WebKit
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run build && node ../server/tests/uiServer.js",
    url: `http://localhost:${PORT}`,
    timeout: 180000,
    reuseExistingServer: false,
  },
});
