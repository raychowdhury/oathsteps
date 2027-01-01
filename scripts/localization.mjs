#!/usr/bin/env node
/** Generate native String Catalogs from the shared UI catalog. CI checks for drift. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
const messages = JSON.parse(readFileSync(new URL("content/locales/bn-ui.json", root), "utf8"));
const strings = Object.fromEntries(Object.entries(messages).sort(([a], [b]) => a.localeCompare(b, "en")).map(([key, value]) => [key, {
  comment: "Bangla preview. Translation is not yet reviewed by a bilingual expert.",
  extractionState: "manual",
  localizations: { bn: { stringUnit: { state: "needs_review", value } } },
}]));
const output = JSON.stringify({ sourceLanguage: "en", strings, version: "1.0" }, null, 2) + "\n";
const destination = new URL("ios/OathSteps/Resources/Localizable.xcstrings", root);
if (process.argv.includes("--check")) {
  if (readFileSync(destination, "utf8") !== output) throw new Error("String Catalog is stale. Run node scripts/localization.mjs.");
} else {
  writeFileSync(destination, output);
  console.log(`Generated ${Object.keys(strings).length} messages in ${fileURLToPath(destination)}`);
}
