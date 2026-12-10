import { test, expect } from "../fixtures";
import { DEMO_ACCOUNT } from "../data/accounts";

// The login test must start signed out, otherwise it would already be on the dashboard.
test.use({ storageState: { cookies: [], origins: [] } });

test("user can sign in with valid credentials", { tag: "@smoke" }, async ({
  page,
  loginPage,
  dashboardPage,
}) => {
  await loginPage.goto();
  await loginPage.login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);

  await expect(page).toHaveURL("/dashboard");
  await expect(dashboardPage.welcomeHeading).toBeVisible();
});
