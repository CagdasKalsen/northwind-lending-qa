import { test, expect } from "../fixtures";

// Formats an amount the way the app shows it (USD, two decimals).
const usd = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

test("submitted application shows its national ID, amount and term", { tag: "@smoke" }, async ({
  applicationDetailPage,
  application,
}) => {
  await applicationDetailPage.goto(application.id);

  await expect(applicationDetailPage.heading).toHaveText(/Application NW-\d{5}/);
  await expect(applicationDetailPage.fieldValue("National ID")).toHaveText(application.nationalId);
  await expect(applicationDetailPage.fieldValue("Amount requested")).toHaveText(
    usd(application.amount),
  );
  await expect(applicationDetailPage.fieldValue("Term")).toHaveText(
    `${application.termMonths} months`,
  );
});
