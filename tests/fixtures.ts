import { test as base, expect } from "@playwright/test";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";

type Application = { id: string; nationalId: string };

type Pages = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  application: Application;
};

// Random three-digit group, so every test gets its own national ID (NW-###-###-###).
const threeDigits = () => String(Math.floor(100 + Math.random() * 900));

export const test = base.extend<Pages>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
  application: async ({ request }, use) => {
    const nationalId = `NW-${threeDigits()}-${threeDigits()}-${threeDigits()}`;

    const response = await request.post("/apply", {
      form: {
        full_name: "Fixture Applicant",
        national_id: nationalId,
        date_of_birth: "1990-10-10",
        amount: 2000,
        term_months: 24,
      },
    });

    const match = response.url().match(/\/applications\/(\d+)/);
    if (!match) {
      throw new Error(
        `Application was not created. Final URL: ${response.url()}, status: ${response.status()}`,
      );
    }

    await use({ id: match[1], nationalId });
  },
});

export { expect };
