import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ApiErrorBody } from "@swasthya/shared";
import { createTestContext, type TestContext } from "./helpers";

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext({ rateLimit: true });
});

afterAll(async () => {
  await ctx.close();
});

describe("rate limiting", () => {
  it("limits repeated login attempts and returns the standard error envelope", async () => {
    let lastStatus = 0;
    let lastBody: ApiErrorBody | null = null;
    for (let attempt = 1; attempt <= 11; attempt += 1) {
      const response = await ctx.app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: "nobody@example.test", password: "WrongPassword!1" },
      });
      lastStatus = response.statusCode;
      lastBody = response.json() as ApiErrorBody;
    }
    expect(lastStatus).toBe(429);
    expect(lastBody?.error.code).toBe("RATE_LIMITED");
  });
});
