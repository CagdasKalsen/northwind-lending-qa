import { test, expect, APIRequestContext } from "@playwright/test";
import { query, closePool } from "../db/client";
import { buildApplication, submitApplication } from "../data/applications";
import { LoginPage } from "../pages/LoginPage";
import { ApplicationDetailPage } from "../pages/ApplicationDetailPage";

// One applicant per bureau profile (db/init/03-bureau-profiles.sql).
// The national ID chooses the bureau report; the password is the same for all demo customers.
const PASSWORD = "Test1234";
const PROFILES = {
  ofacHit: { fullName: "Olive Hart", email: "olive@mail.com", nationalId: "NW-800-000-001" },
  highScore: { fullName: "Marcus Bell", email: "marcus@mail.com", nationalId: "NW-800-000-002" },
  lowScore: { fullName: "Ruth Keller", email: "ruth@mail.com", nationalId: "NW-800-000-003" },
  thinFile: { fullName: "Tomas Varga", email: "tomas@mail.com", nationalId: "NW-800-000-004" },
  slowBureau: { fullName: "Ines Duarte", email: "ines@mail.com", nationalId: "NW-800-000-005" },
} as const;

type Profile = (typeof PROFILES)[keyof typeof PROFILES];

// The form uses the session cookie, so sign in on this request context first.
async function signIn(request: APIRequestContext, profile: Profile) {
  const response = await request.post("/login", {
    form: { email: profile.email, password: PASSWORD },
  });
  expect(response.ok(), "sign-in should succeed").toBe(true);
}

// Signs in as the profile's customer, submits a valid application and returns its id.
async function submitForProfile(request: APIRequestContext, profile: Profile) {
  await signIn(request, profile);
  const input = buildApplication({
    fullName: profile.fullName,
    nationalId: profile.nationalId,
    amount: 1000,
    termMonths: 12,
  });
  return submitApplication(request, input);
}

// Reads the application and its credit summary. A missing summary gives nulls (LEFT JOIN).
async function readDecision(applicationId: string) {
  const rows = await query<{ status: string; score: number | null; ofac_hit: boolean | null }>(
    `SELECT l.status, c.score, c.ofac_hit
       FROM loan_applications l
       LEFT JOIN credit_report_summary c ON c.application_id = l.id
      WHERE l.id = $1`,
    [applicationId],
  );
  expect(rows).toHaveLength(1);
  return rows[0];
}

test.afterAll(async () => {
  await closePool();
});

test("an OFAC hit is never approved, even with a good score", { tag: "@smoke" }, async ({ request }) => {
  const submitted = await submitForProfile(request, PROFILES.ofacHit);

  const decision = await readDecision(submitted.id);
  expect(decision.score).toBe(700);
  expect(decision.ofac_hit).toBe(true);
  expect(decision.status).toBe("MANUAL_REVIEW");
  expect(decision.status).not.toBe("APPROVED");
});

test("a high score with a clean file is approved", { tag: "@smoke" }, async ({ request }) => {
  const submitted = await submitForProfile(request, PROFILES.highScore);

  const decision = await readDecision(submitted.id);
  expect(decision.score).toBe(780);
  expect(decision.ofac_hit).toBe(false);
  expect(decision.status).toBe("APPROVED");
});

test("a low score is declined", async ({ request }) => {
  const submitted = await submitForProfile(request, PROFILES.lowScore);

  const decision = await readDecision(submitted.id);
  expect(decision.score).toBe(520);
  expect(decision.status).toBe("DECLINED");
});

test("a thin file with no score goes to manual review", async ({ request }) => {
  const submitted = await submitForProfile(request, PROFILES.thinFile);

  const decision = await readDecision(submitted.id);
  expect(decision.score).toBeNull();
  expect(decision.ofac_hit).toBe(false);
  expect(decision.status).toBe("MANUAL_REVIEW");
});

test("a bureau that is too slow leaves the application in manual review with no credit report", async ({
  request,
}) => {
  const submitted = await submitForProfile(request, PROFILES.slowBureau);

  const decision = await readDecision(submitted.id);
  expect(decision.status).toBe("MANUAL_REVIEW");
  expect(decision.score).toBeNull();
  expect(decision.ofac_hit).toBeNull(); // no summary row exists
});

test("the OFAC hit is visible to the customer on the application page", async ({
  request,
  browser,
}, testInfo) => {
  const submitted = await submitForProfile(request, PROFILES.ofacHit);

  // A separate browser context, so this customer's session does not mix with the default one.
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  try {
    const page = await context.newPage();
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(PROFILES.ofacHit.email, PASSWORD);
    await page.waitForURL("/dashboard");

    const detail = new ApplicationDetailPage(page);
    await detail.goto(submitted.id);

    await expect(page.getByTestId("credit-score")).toHaveText("700");
    await expect(detail.fieldValue("OFAC check")).toHaveText("Hit: manual review");
  } finally {
    await context.close();
  }
});
