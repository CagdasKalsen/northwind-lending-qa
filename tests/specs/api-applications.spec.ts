import { test, expect } from "@playwright/test";
import { loginForToken, bearer, expectApplicationShape } from "../api/helpers";

// Seed data (db/init/02-seed.sql): Priya Shah owns application 5. Alex owns applications 1-4.
const PRIYA_APPLICATION_ID = 5;

test.describe("GET /api/applications", () => {
  test("returns the signed-in customer's applications in the API shape", async ({ request }) => {
    const token = await loginForToken(request);

    const response = await request.get("/api/applications", { headers: bearer(token) });

    expect(response.status()).toBe(200);
    const items = await response.json();
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeGreaterThan(0);
    items.forEach(expectApplicationShape);
  });

  test("does not include another customer's applications", async ({ request }) => {
    const token = await loginForToken(request, "priya@mail.com");

    const response = await request.get("/api/applications", { headers: bearer(token) });
    const ids = (await response.json()).map((item: { id: number }) => item.id);

    expect(ids).toContain(PRIYA_APPLICATION_ID);
    expect(ids).not.toContain(1); // Alex's first application
  });
});

test.describe("GET /api/applications/:id", () => {
  test("returns the application for its owner", async ({ request }) => {
    const token = await loginForToken(request, "priya@mail.com");

    const response = await request.get(`/api/applications/${PRIYA_APPLICATION_ID}`, {
      headers: bearer(token),
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expectApplicationShape(body);
    expect(body).toMatchObject({ id: PRIYA_APPLICATION_ID, amountRequested: 8000, termMonths: 36 });
  });

  test("another customer's application returns 404, the same as a missing one", async ({ request }) => {
    const token = await loginForToken(request); // Alex, not Priya

    const other = await request.get(`/api/applications/${PRIYA_APPLICATION_ID}`, { headers: bearer(token) });
    const missing = await request.get("/api/applications/999999", { headers: bearer(token) });

    expect(other.status()).toBe(404);
    expect(missing.status()).toBe(404);
    expect(await other.json()).toEqual(await missing.json());
  });

  test("a non-numeric id returns 404", async ({ request }) => {
    const token = await loginForToken(request);

    const response = await request.get("/api/applications/abc", { headers: bearer(token) });

    expect(response.status()).toBe(404);
  });
});

test.describe("POST /api/applications", () => {
  test("creates an application and returns 201 with a Location header", { tag: "@smoke" }, async ({ request }) => {
    const token = await loginForToken(request);

    const response = await request.post("/api/applications", {
      headers: bearer(token),
      data: { amountRequested: 3000, termMonths: 36 },
    });

    expect(response.status()).toBe(201);
    const location = response.headers()["location"];
    expect(location).toMatch(/^\/api\/applications\/\d+$/);

    const created = await response.json();
    expectApplicationShape(created);
    expect(created).toMatchObject({ amountRequested: 3000, termMonths: 36, status: "SUBMITTED" });

    // The new application can be read back and matches what was returned.
    const detail = await request.get(location, { headers: bearer(token) });
    expect(detail.status()).toBe(200);
    expect(await detail.json()).toEqual(created);
  });

  const invalidBodies = [
    { name: "amount as a string", data: { amountRequested: "2000", termMonths: 24 }, field: "amountRequested" },
    { name: "amount below the minimum", data: { amountRequested: 100, termMonths: 24 }, field: "amountRequested" },
    { name: "amount above the maximum", data: { amountRequested: 30000, termMonths: 24 }, field: "amountRequested" },
    { name: "amount with cents", data: { amountRequested: 2000.5, termMonths: 24 }, field: "amountRequested" },
    { name: "term not in the list", data: { amountRequested: 2000, termMonths: 18 }, field: "termMonths" },
    { name: "missing term", data: { amountRequested: 2000 }, field: "termMonths" },
  ];

  for (const { name, data, field } of invalidBodies) {
    test(`rejects ${name} with 400 and names the field`, async ({ request }) => {
      const token = await loginForToken(request);

      const response = await request.post("/api/applications", { headers: bearer(token), data });

      expect(response.status()).toBe(400);
      const body = await response.json();
      expect(body.error).toBe("Validation failed");
      expect(Object.keys(body.fields)).toEqual([field]);
    });
  }

  test("requires a token", async ({ request }) => {
    const response = await request.post("/api/applications", {
      data: { amountRequested: 2000, termMonths: 24 },
    });

    expect(response.status()).toBe(401);
  });
});

test.describe("unknown API routes", () => {
  test("return a JSON 404", async ({ request }) => {
    const response = await request.get("/api/does-not-exist");

    expect(response.status()).toBe(404);
    expect(response.headers()["content-type"]).toContain("application/json");
    expect(await response.json()).toEqual({ error: "Not found" });
  });
});
