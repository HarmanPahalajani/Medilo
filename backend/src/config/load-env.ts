import { config as loadDotenv } from "dotenv";
import { fileURLToPath } from "node:url";

// Load the repository-root .env regardless of the workspace working directory.
const rootEnv = fileURLToPath(new URL("../../../.env", import.meta.url));
const rootEnvLocal = fileURLToPath(new URL("../../../.env.local", import.meta.url));

loadDotenv({ path: rootEnv, quiet: true });
loadDotenv({ path: rootEnvLocal, override: true, quiet: true });
