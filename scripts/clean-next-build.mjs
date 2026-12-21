import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const nextDir = resolve("frontend/.next");
const rootNodeModules = resolve("node_modules");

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

// Remove cross-libc musl/wasm optional binaries when glibc (-gnu) siblings are present,
// plus sharp/@img image optimizer packages (next.config.ts sets images: { unoptimized: true }).
if (process.platform === "linux") {
  const crossLibcPairs = [
    ["@next/swc-linux-x64-musl", "@next/swc-linux-x64-gnu"],
    ["@rolldown/binding-linux-x64-musl", "@rolldown/binding-linux-x64-gnu"],
    ["lightningcss-linux-x64-musl", "lightningcss-linux-x64-gnu"],
    ["@tailwindcss/oxide-linux-x64-musl", "@tailwindcss/oxide-linux-x64-gnu"],
    ["@tailwindcss/oxide-wasm32-wasi", "@tailwindcss/oxide-linux-x64-gnu"],
  ];
  for (const [unusedPkg, requiredSibling] of crossLibcPairs) {
    if (existsSync(join(rootNodeModules, requiredSibling))) {
      removeIfExists(join(rootNodeModules, unusedPkg));
    }
  }

  for (const pkg of [
    "@next/safe-image-optimization",
    "@next/safe-image-optimization-linux-x64-gnu",
    "@next/safe-image-optimization-linux-x64-musl",
    "sharp",
    "@img",
    "@dimforge",
  ]) {
    removeIfExists(join(rootNodeModules, pkg));
  }
}

// Remove non-runtime docs, raw source, unused WebGPU/examples, and large .d.ts declarations after build.
const nonRuntimePaths = [
  "three/examples",
  "three/src",
  "three/build/three.webgpu.js",
  "three/build/three.nodes.js",
  "three/build/three.tsl.js",
  "next/dist/docs",
  "next/dist/bundle-analyzer",
  "lucide-react/dynamicIconImports.d.ts",
  "lucide-react/dynamicIconImports.d.mts",
  "lucide-react/dynamic.d.ts",
  "lucide-react/dynamic.d.mts",
];
for (const rel of nonRuntimePaths) {
  removeIfExists(join(rootNodeModules, rel));
}
