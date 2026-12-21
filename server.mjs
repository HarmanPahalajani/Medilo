import { spawn } from "node:child_process";
import net from "node:net";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const INTERNAL_HOST = "127.0.0.1";
const INTERNAL_PORT = 4000;
const PUBLIC_PORT = Number(process.env.PORT || process.env.DEFAULT_APP_PORT || 3000);
const ROOT = process.cwd();

function waitForLoopbackPort(port, host, timeoutMs = 25_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolveReady, rejectReady) => {
    const attempt = () => {
      const socket = net.createConnection({ port, host });
      socket.once("connect", () => {
        socket.end();
        resolveReady();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > deadline) {
          rejectReady(new Error(`Timed out waiting for internal API on ${host}:${port}`));
          return;
        }
        setTimeout(attempt, 150);
      });
    };
    attempt();
  });
}

function resolveScript(relPath) {
  const candidates = [
    resolve(ROOT, "node_modules", relPath),
    resolve(ROOT, "backend/node_modules", relPath),
    resolve(ROOT, "frontend/node_modules", relPath),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error(`Could not locate ${relPath} in node_modules`);
}

async function main() {
  const tsxEntry = resolveScript("tsx/dist/cli.mjs");
  const nextEntry = resolveScript("next/dist/bin/next");

  const apiEnv = {
    ...process.env,
    NODE_ENV: process.env.NODE_ENV || "production",
  };

  console.log(`[supervisor] starting internal Fastify API on ${INTERNAL_HOST}:${INTERNAL_PORT}`);
  const apiChild = spawn(process.execPath, [tsxEntry, "src/server.ts"], {
    cwd: resolve(ROOT, "backend"),
    env: apiEnv,
    stdio: "inherit",
  });

  let shuttingDown = false;
  let webChild = null;

  const shutdown = (signal, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[supervisor] shutting down (${signal})`);
    if (webChild && !webChild.killed) webChild.kill("SIGTERM");
    if (!apiChild.killed) apiChild.kill("SIGTERM");
    setTimeout(() => process.exit(exitCode), 500).unref();
  };

  process.once("SIGINT", () => shutdown("SIGINT", 0));
  process.once("SIGTERM", () => shutdown("SIGTERM", 0));

  apiChild.once("exit", (code) => {
    if (!shuttingDown) {
      console.error(`[supervisor] internal API exited unexpectedly with code ${code ?? 1}`);
      shutdown("api-exit", code ?? 1);
    }
  });

  await waitForLoopbackPort(INTERNAL_PORT, INTERNAL_HOST);

  console.log(`[supervisor] starting Next.js web server on 0.0.0.0:${PUBLIC_PORT}`);
  webChild = spawn(process.execPath, [nextEntry, "start", "-H", "0.0.0.0", "-p", String(PUBLIC_PORT)], {
    cwd: resolve(ROOT, "frontend"),
    env: {
      ...process.env,
      NODE_ENV: process.env.NODE_ENV || "production",
      PORT: String(PUBLIC_PORT),
    },
    stdio: "inherit",
  });

  webChild.once("exit", (code) => {
    if (!shuttingDown) {
      console.error(`[supervisor] Next.js server exited unexpectedly with code ${code ?? 1}`);
      shutdown("web-exit", code ?? 1);
    }
  });
}

main().catch((err) => {
  console.error("[supervisor] failed to start:", err);
  process.exit(1);
});
