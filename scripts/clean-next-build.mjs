import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const nextDir = resolve("frontend/.next");

function removeIfExists(target) {
  if (existsSync(target)) {
    rmSync(target, { recursive: true, force: true });
    console.log(`[clean-build] removed ${target}`);
  }
}

function removeSourceMaps(dir) {
  if (!existsSync(dir)) return 0;
  let count = 0;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      count += removeSourceMaps(full);
    } else if (full.endsWith(".map")) {
      rmSync(full, { force: true });
      count++;
    }
  }
  return count;
}

removeIfExists(join(nextDir, "cache"));
removeIfExists(join(nextDir, "dev"));
const removedMaps = removeSourceMaps(nextDir);
console.log(`[clean-build] removed ${removedMaps} source map files from frontend/.next`);
