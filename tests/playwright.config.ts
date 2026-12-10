import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

export default defineConfig({
  testDir: "./specs",
  // Run every test in parallel, not just the tests inside one file.
  fullyParallel: true,
  // A committed test.only would silently skip the rest of the suite on CI.
  forbidOnly: !!process.env.CI,
  // Retries only in CI: they hide flaky tests locally, which is where you want to see them.
  retries: process.env.CI ? 2 : 0,
  // CI gets a fixed, small worker count so the shared demo database is not overloaded.
  // Locally Playwright uses half the CPU cores.
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    // Overridden in CI, where the app is reached through another host name (see jenkins/).
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    storageState: path.join(__dirname, ".auth", "user.json"),
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  globalSetup: "./global-setup.ts",
});
