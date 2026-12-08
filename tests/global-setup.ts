import { FullConfig, chromium } from "@playwright/test";
import path from "node:path";
import { LoginPage } from "./pages/LoginPage";
import { DEMO_ACCOUNT } from "./data/accounts";

export default async function (config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL;
  const healthUrl = `${baseURL}/health/db`;

  let response: Response;
  try {
    response = await fetch(healthUrl);
  } catch (err) {
    throw new Error(
      `Application is not reachable at ${healthUrl}. Is it running? (docker compose up -d)`,
      { cause: err },
    );
  }

  if (!response.ok) {
    throw new Error(
      `Database health check failed at ${healthUrl}: HTTP ${response.status}`,
    );
  }

  const STORAGE_FILE = path.join(__dirname, ".auth", "user.json");

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);
    await page.waitForURL("/dashboard");
    await context.storageState({ path: STORAGE_FILE });
  } finally {
    await browser.close();
  }
}
