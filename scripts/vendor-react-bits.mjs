import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "frontend", "src", "components", "react-bits");
mkdirSync(outDir, { recursive: true });

const items = [
  ["SpotlightCard-TS-TW", "SpotlightCard.tsx"],
  ["ShinyText-TS-TW", "ShinyText.tsx"],
];

for (const [remote, local] of items) {
  const response = await fetch(`https://reactbits.dev/r/${remote}.json`);
  if (!response.ok) throw new Error(`Failed to fetch ${remote}: ${response.status}`);
  const json = await response.json();
  let content = json.files[0].content;
  // Attribution header + 'use client' (Next.js App Router).
  content = content.replace(/^'use client';\s*\n/, "");
  const header = `'use client';\n\n// Vendored unmodified (except this header) from React Bits (https://reactbits.dev)\n// registry item: ${remote} — MIT-style open source component library. See ./README.md.\n`;
  writeFileSync(join(outDir, local), header + content, "utf8");
  console.log(`wrote ${local} (${content.length} chars)`);
}
