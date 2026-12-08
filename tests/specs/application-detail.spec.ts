import { test, expect } from "../fixtures";

// The application fixture submits 2000 USD over 24 months (see tests/fixtures.ts).
test("submitted application shows its national ID, amount and term", async ({
  page,
  application,
}) => {
  await page.goto(`/applications/${application.id}`);

  await expect(page.getByTestId("application-heading")).toHaveText(/Application NW-\d{5}/);
  await expect(page.getByText(application.nationalId, { exact: true })).toBeVisible();
  await expect(page.getByText("$2,000.00", { exact: true })).toBeVisible();
  await expect(page.getByText("24 months", { exact: true })).toBeVisible();
});
