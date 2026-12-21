import type { AppConfig } from "../config/env";
import type { Database } from "../db/client";
import type { createAuthGuards } from "../lib/auth-guards";
import type { AssistantService } from "../services/assistantService";
import type { ProviderSearchService } from "../services/openStreetMapService";

export interface RouteDeps {
  db: Database;
  config: AppConfig;
  guards: ReturnType<typeof createAuthGuards>;
  assistant: AssistantService;
  providerSearch: ProviderSearchService;
}
