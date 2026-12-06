import { test, expect } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { DashboardPage } from "../pages/DashboardPage";
// Same env vars and defaults as app/src/server.js, read on the test side.
// Importing server.js would start the web server, so the test does not import it.
const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@northwind.test";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "demo-password";
test("user can sign in with valid credentials", async ({ page }) => {
  const loginPage = new LoginPage(page);
  const dashboardPage=new DashboardPage(page);

  await loginPage.goto();
  await loginPage.login(DEMO_EMAIL, DEMO_PASSWORD);

  await expect(page).toHaveURL("/dashboard");
  await expect(dashboardPage.welcomeHeading).toBeVisible();
});
