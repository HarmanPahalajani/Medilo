import type { FastifyRequest } from "fastify";
import { describe, expect, it } from "vitest";
import { getClientIp } from "../src/lib/http";

function fakeRequest(
  headers: Record<string, string | string[] | undefined>,
  ip = "10.0.0.5",
): FastifyRequest {
  return { headers, ip } as unknown as FastifyRequest;
}

describe("getClientIp (rightmost X-Forwarded-For hop)", () => {
  it("returns a single IP when only one hop is present", () => {
    expect(getClientIp(fakeRequest({ "x-forwarded-for": "203.0.113.10" }))).toBe("203.0.113.10");
  });

  it("ignores spoofed leading client IPs and picks the rightmost hop", () => {
    expect(
      getClientIp(fakeRequest({ "x-forwarded-for": "198.51.100.1, 203.0.113.99" })),
    ).toBe("203.0.113.99");
  });

  it("handles array header values and trailing whitespace/commas", () => {
    expect(
      getClientIp(
        fakeRequest({
          "x-forwarded-for": ["192.0.2.1, 198.51.100.2", " 203.0.113.77 , "],
        }),
      ),
    ).toBe("203.0.113.77");
  });

  it("falls back to request.ip when header is missing or blank", () => {
    expect(getClientIp(fakeRequest({}, "198.51.100.42"))).toBe("198.51.100.42");
    expect(getClientIp(fakeRequest({ "x-forwarded-for": " , " }, "198.51.100.42"))).toBe(
      "198.51.100.42",
    );
  });

  it("falls back to 127.0.0.1 when neither header nor request.ip is set", () => {
    expect(getClientIp(fakeRequest({}, ""))).toBe("127.0.0.1");
  });
});
