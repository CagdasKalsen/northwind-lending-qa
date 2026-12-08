import { test, expect } from "../fixtures";

// Same env vars and defaults as app/src/server.js, read on the test side.
// Importing server.js would start the web server, so the test does not import it.
const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@northwind.test";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "demo-password";

// The login test must start signed out, otherwise it would already be on the dashboard.
test.use({ storageState: { cookies: [], origins: [] } });

test("user can sign in with valid credentials", async ({
  page,
  loginPage,
  dashboardPage,
}) => {
  await loginPage.goto();
  await loginPage.login(DEMO_EMAIL, DEMO_PASSWORD);

  await expect(page).toHaveURL("/dashboard");
  await expect(dashboardPage.welcomeHeading).toBeVisible();
});
