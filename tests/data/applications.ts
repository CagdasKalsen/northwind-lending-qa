import { APIRequestContext } from "@playwright/test";
import { DEMO_ACCOUNT } from "./accounts";

export type ApplicationInput = {
  fullName: string;
  nationalId: string;
  dateOfBirth: string;
  amount: number;
  termMonths: number;
};

export type SubmittedApplication = ApplicationInput & { id: string };

// Business rules the application enforces. Same values as app/src/server.js.
const MIN_AMOUNT = 500;
const MAX_AMOUNT = 25000;
const TERMS = [12, 24, 36, 48];
const MIN_AGE_YEARS = 18;

const APPLY_PATH = "/apply";
// A successful submit redirects to /applications/<id>?submitted=1.
const APPLICATION_URL = /\/applications\/(\d+)/;

// Random helpers. Every generated value stays inside the app's rules, so the form accepts it.
const randomInt = (min: number, max: number) => Math.floor(min + Math.random() * (max - min + 1));
const pick = <T>(items: T[]) => items[randomInt(0, items.length - 1)];
function randomDateOfBirth() {
  // Born between 1950-01-01 and one day before the applicant's 18th birthday today.
  // Picking a random year is not enough: in the current year, some dates are still under 18.
  const earliest = Date.UTC(1950, 0, 1);
  const latest = new Date();
  latest.setUTCFullYear(latest.getUTCFullYear() - MIN_AGE_YEARS);
  latest.setUTCDate(latest.getUTCDate() - 1);
  const stamp = earliest + Math.random() * (latest.getTime() - earliest);
  return new Date(stamp).toISOString().slice(0, 10);
}

// Builds valid application data for the signed-in customer. The national ID and name must be
// the account's own, because the app rejects an application with someone else's national ID.
// Pass overrides for the fields a test cares about, e.g. buildApplication({ amount: 5000 }).
export function buildApplication(overrides: Partial<ApplicationInput> = {}): ApplicationInput {
  return {
    fullName: DEMO_ACCOUNT.fullName,
    nationalId: DEMO_ACCOUNT.nationalId,
    dateOfBirth: randomDateOfBirth(),
    amount: randomInt(MIN_AMOUNT, MAX_AMOUNT),
    termMonths: pick(TERMS),
    ...overrides,
  };
}

// Submits the application form through the API and returns the new application's ID.
// A validation error keeps the user on /apply, so the URL check catches it.
export async function submitApplication(
  request: APIRequestContext,
  input: ApplicationInput,
): Promise<SubmittedApplication> {
  const response = await request.post(APPLY_PATH, {
    form: {
      full_name: input.fullName,
      national_id: input.nationalId,
      date_of_birth: input.dateOfBirth,
      amount: input.amount,
      term_months: input.termMonths,
    },
  });

  const match = response.url().match(APPLICATION_URL);
  if (!response.ok() || !match) {
    throw new Error(
      `Application was not created. Final URL: ${response.url()}, status: ${response.status()}`,
    );
  }

  return { ...input, id: match[1] };
}
