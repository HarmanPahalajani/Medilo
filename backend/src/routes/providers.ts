import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  providerDirectorySearchSchema,
  providerSearchSchema,
  slugSchema,
} from "@swasthya/shared";
import { notFound } from "../lib/errors";
import { buildPaginationMeta, sendData } from "../lib/http";
import { parseInput } from "../lib/validate";
import {
  getProviderBySlug,
  listCatalog,
  searchProviders,
} from "../repositories/providerRepository";
import type { RouteDeps } from "./deps";

const slugParams = z.object({ slug: slugSchema });

export function registerProviderRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, providerSearch } = deps;

  app.get("/api/v1/catalog", async (_request, reply) => {
    const catalog = await listCatalog(db);
    return sendData(reply, catalog);
  });

  app.get("/api/v1/providers", async (request, reply) => {
    const input = parseInput(providerDirectorySearchSchema, request.query);
    const result = await searchProviders(db, input);
    return sendData(
      reply,
      result.items,
      buildPaginationMeta(input.page, input.pageSize, result.total),
    );
  });

  app.post(
    "/api/v1/providers/search",
    { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = parseInput(providerSearchSchema, request.body);
      const result = await providerSearch.search(input);
      return sendData(
        reply,
        result.items,
        {
          ...buildPaginationMeta(input.page, input.pageSize, result.total),
          source: result.source,
        },
      );
    },
  );

  app.get("/api/v1/providers/:slug", async (request, reply) => {
    const { slug } = parseInput(slugParams, request.params);
    const provider = await getProviderBySlug(db, slug);
    if (!provider) throw notFound("Provider not found.");
    return sendData(reply, provider);
  });
}
