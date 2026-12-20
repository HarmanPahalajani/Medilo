import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/env";
import { createDatabase } from "../src/db/client";
import { runMigrations } from "../src/db/migrate";
import { createOpenStreetMapProviderSearch } from "../src/services/openStreetMapService";

describe("OpenStreetMap provider search", () => {
  it("uses the fallback Overpass endpoint when the configured one is unavailable", async () => {
    const handle = createDatabase("memory://");
    const requests: string[] = [];
    const primaryUrl = "https://overpass.primary.test/api/interpreter";
    const fallbackUrl = "https://overpass.openstreetmap.fr/api/interpreter";
    const fetcher: typeof fetch = async (input) => {
      const url = String(input);
      requests.push(url);

      if (url.startsWith("https://nominatim.test/")) {
        return new Response(
          JSON.stringify([
            {
              lat: "26.9124",
              lon: "75.7873",
              name: "Jaipur",
              display_name: "Jaipur, Rajasthan, India",
              address: { city: "Jaipur", state: "Rajasthan" },
            },
          ]),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (url === primaryUrl) {
        return new Response("Service unavailable", { status: 502 });
      }

      if (url === fallbackUrl) {
        return new Response(
          JSON.stringify({
            elements: [
              {
                type: "node",
                id: 12345,
                lat: 26.9124,
                lon: 75.7873,
                tags: { name: "Mapped Hospital", amenity: "hospital" },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      throw new Error(`Unexpected request URL: ${url}`);
    };

    try {
      await runMigrations(handle.db);
      const search = createOpenStreetMapProviderSearch(
        handle.db,
        loadConfig({
          NODE_ENV: "test",
          JWT_SECRET: "test-secret-that-is-long-enough-for-hs256-signing",
          OSM_NOMINATIM_URL: "https://nominatim.test",
          OSM_OVERPASS_URL: primaryUrl,
        }),
        { fetcher },
      );

      const result = await search.search({
        city: "Jaipur",
        page: 1,
        pageSize: 9,
        radiusKm: 10,
        sort: "relevance",
      });

      expect(result.items.map((item) => item.name)).toEqual(["Mapped Hospital"]);
      expect(result.source.status).toBe("live");
      expect(requests).toContain(primaryUrl);
      expect(requests).toContain(fallbackUrl);
    } finally {
      await handle.close();
    }
  });
});
