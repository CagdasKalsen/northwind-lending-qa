import { test, expect } from "@playwright/test";
// Same env vars and defaults as app/src/server.js, read on the test side.
// Importing server.js would start the web server, so the test does not import it.
const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@northwind.test";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "demo-password";
test("user can sign in with valid credentials", async ({ page }) => {
  const email = page.getByLabel("Email");
  const password = page.getByLabel("Password");
  const signIn = page.getByRole("button", { name: "Sign in" });

  await page.goto("/login");
  await email.fill(DEMO_EMAIL);
  await password.fill(DEMO_PASSWORD);
  await signIn.click();

  await expect(page).toHaveURL("/dashboard");
});
