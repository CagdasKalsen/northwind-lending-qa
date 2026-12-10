import { test, expect } from "@playwright/test";
import { DEMO_ACCOUNT } from "../data/accounts";
import { loginForToken, bearer } from "../api/helpers";

test.describe("POST /api/auth/login", () => {
  test("valid credentials return a bearer token", { tag: "@smoke" }, async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      data: { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
    });

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({
      token: expect.any(String),
      tokenType: "Bearer",
      expiresIn: 3600,
    });
  });

  test("wrong password returns 401 with the same message as an unknown email", async ({ request }) => {
    const wrongPassword = await request.post("/api/auth/login", {
      data: { email: DEMO_ACCOUNT.email, password: "wrong-password" },
    });
    const unknownEmail = await request.post("/api/auth/login", {
      data: { email: "nobody@mail.com", password: DEMO_ACCOUNT.password },
    });

    expect(wrongPassword.status()).toBe(401);
    expect(unknownEmail.status()).toBe(401);
    // Same body for both, so the API does not reveal which emails exist.
    expect(await wrongPassword.json()).toEqual({ error: "Invalid email or password" });
    expect(await unknownEmail.json()).toEqual({ error: "Invalid email or password" });
  });

  test("missing email or password returns 400", async ({ request }) => {
    const response = await request.post("/api/auth/login", { data: { email: DEMO_ACCOUNT.email } });

    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ error: "Email and password are required" });
  });
});

test.describe("bearer token protection", () => {
  test("a request without a token returns 401", async ({ request }) => {
    const response = await request.get("/api/applications");

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: "Missing or invalid token" });
  });

  test("a token with a changed signature returns 401", async ({ request }) => {
    const token = await loginForToken(request);
    const tampered = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");

    const response = await request.get("/api/applications", { headers: bearer(tampered) });

    expect(response.status()).toBe(401);
  });

  test("a session cookie value is not accepted as a token", async ({ request }) => {
    const response = await request.get("/api/applications", { headers: bearer("1.deadbeef") });

    expect(response.status()).toBe(401);
  });
});
