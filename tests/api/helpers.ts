import { APIRequestContext, expect } from "@playwright/test";
import { DEMO_ACCOUNT } from "../data/accounts";

// Logs in through the API and returns a bearer token. Defaults to the demo customer.
export async function loginForToken(
  request: APIRequestContext,
  email = DEMO_ACCOUNT.email,
  password = DEMO_ACCOUNT.password,
): Promise<string> {
  const response = await request.post("/api/auth/login", { data: { email, password } });
  expect(response.status(), "login should succeed").toBe(200);
  const body = await response.json();
  return body.token;
}

export function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

// Schema check for one application in the API response: exact keys and value types.
export function expectApplicationShape(item: unknown) {
  expect(item).toEqual({
    id: expect.any(Number),
    reference: expect.stringMatching(/^NW-\d{5}$/),
    amountRequested: expect.any(Number),
    termMonths: expect.any(Number),
    status: expect.stringMatching(/^(SUBMITTED|MANUAL_REVIEW|APPROVED|DECLINED)$/),
    submittedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/),
  });
}
