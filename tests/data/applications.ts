import { APIRequestContext } from "@playwright/test";

export type ApplicationInput = {
  fullName: string;
  nationalId: string;
  dateOfBirth: string;
  amount: number;
  termMonths: number;
};

export type SubmittedApplication = ApplicationInput & { id: string };

const APPLY_PATH = "/apply";
// A successful submit redirects to /applications/<id>?submitted=1.
const APPLICATION_URL = /\/applications\/(\d+)/;

const threeDigits = () => String(Math.floor(100 + Math.random() * 900));

// Builds valid application data. Every test gets a unique national ID.
// Pass overrides for the fields a test cares about, e.g. buildApplication({ amount: 5000 }).
export function buildApplication(overrides: Partial<ApplicationInput> = {}): ApplicationInput {
  return {
    fullName: "Test Applicant",
    nationalId: `NW-${threeDigits()}-${threeDigits()}-${threeDigits()}`,
    dateOfBirth: "1990-10-10",
    amount: 2000,
    termMonths: 24,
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
