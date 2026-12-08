import { test as base, expect } from "@playwright/test";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ApplicationDetailPage } from "./pages/ApplicationDetailPage";

type Application = {
  id: string;
  nationalId: string;
  amount: number;
  termMonths: number;
};

type Pages = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  application: Application;
  applicationDetailPage: ApplicationDetailPage;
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
  applicationDetailPage: async ({ page }, use) => {
    await use(new ApplicationDetailPage(page));
  },
  application: async ({ request }, use) => {
    const nationalId = `NW-${threeDigits()}-${threeDigits()}-${threeDigits()}`;
    const amount = 2000;
    const termMonths = 24;

    const response = await request.post("/apply", {
      form: {
        full_name: "Fixture Applicant",
        national_id: nationalId,
        date_of_birth: "1990-10-10",
        amount,
        term_months: termMonths,
      },
    });

    const match = response.url().match(/\/applications\/(\d+)/);
    if (!match) {
      throw new Error(
        `Application was not created. Final URL: ${response.url()}, status: ${response.status()}`,
      );
    }

    await use({ id: match[1], nationalId, amount, termMonths });
  },
});

export { expect };
