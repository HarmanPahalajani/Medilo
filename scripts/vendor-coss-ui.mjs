import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Vendors two small components from the official coss UI registry (formerly Origin UI).
// https://coss.com/ui — registry endpoint https://coss.com/ui/r/<name>.json
const outDir = join(process.cwd(), "frontend", "src", "components", "coss");
mkdirSync(outDir, { recursive: true });

for (const name of ["alert", "spinner"]) {
  const response = await fetch(`https://coss.com/ui/r/${name}.json`);
  if (!response.ok) throw new Error(`Failed to fetch @coss/${name}: ${response.status}`);
  const json = await response.json();
  let content = json.files[0].content.replaceAll(
    "@/registry/default/lib/utils",
    "@/lib/utils",
  );
  const header = `// Vendored from coss UI (https://coss.com/ui, formerly Origin UI), registry item "@coss/${name}".\n// Only the import alias was rewritten for this project. See ./README.md.\n`;
  writeFileSync(join(outDir, `${name}.tsx`), header + content, "utf8");
  console.log(`wrote coss/${name}.tsx (${content.length} chars)`);
}
