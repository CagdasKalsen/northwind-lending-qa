import { test as base, expect } from "@playwright/test";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ApplicationDetailPage } from "./pages/ApplicationDetailPage";
import { SubmittedApplication, buildApplication, submitApplication } from "./data/applications";

type Pages = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  applicationDetailPage: ApplicationDetailPage;
  application: SubmittedApplication;
};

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
    await use(await submitApplication(request, buildApplication()));
  },
});

export { expect };
