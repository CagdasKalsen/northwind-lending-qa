import { test, expect } from "@playwright/test";
import { query, closePool } from "../db/client";
import { buildApplication, submitApplication } from "../data/applications";

// Each worker opens its own connection pool. Close it when the file's tests finish.
test.afterAll(async () => {
  await closePool();
});

test("a submitted application is stored with the values the customer entered", { tag: "@smoke" }, async ({ request }) => {
  // Arrange: fixed values, so the assertions below know what to expect.
  const input = buildApplication({ amount: 5000, termMonths: 24 });

  // Act: create the application through the app's form, as the browser does.
  const submitted = await submitApplication(request, input);

  // Assert: read the row straight from the database.
  const rows = await query<{ amount_requested: string; term_months: number; status: string }>(
    "SELECT amount_requested, term_months, status FROM loan_applications WHERE id = $1",
    [submitted.id],
  );

  expect(rows).toHaveLength(1);
  // NUMERIC comes back from pg as a string ("5000.00"), so convert before comparing.
  expect(Number(rows[0].amount_requested)).toBe(input.amount);
  expect(rows[0].term_months).toBe(input.termMonths);
  // Alex's national ID has no bureau profile, so the default clean report applies and the rule approves.
  expect(rows[0].status).toBe("APPROVED");
});
