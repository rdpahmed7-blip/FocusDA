import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const tokensPath = path.resolve(scriptDir, "../../shared/design/tokens.json");
const outputPath = path.resolve(scriptDir, "../src/styles/tokens.css");

function toKebab(value) {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

const tokens = JSON.parse(fs.readFileSync(tokensPath, "utf8"));
const lines = [
  "/* Generated from shared/design/tokens.json by scripts/generate-tokens.mjs. Do not edit. */",
  ":root {",
];

for (const [name, value] of Object.entries(tokens.colors)) {
  lines.push(`  --color-${toKebab(name)}: ${value};`);
}

tokens.chartColors.forEach((value, index) => {
  lines.push(`  --color-chart-${index + 1}: ${value};`);
});

lines.push(`  --font-family: ${tokens.typography.fontFamily};`);
for (const [name, spec] of Object.entries(tokens.typography)) {
  if (name === "fontFamily") continue;
  const key = toKebab(name);
  lines.push(`  --text-${key}-size: ${spec.size};`);
  lines.push(`  --text-${key}-line-height: ${spec.lineHeight};`);
  lines.push(`  --text-${key}-weight: ${spec.weight};`);
}

for (const [name, value] of Object.entries(tokens.spacing)) {
  lines.push(`  --space-${name}: ${value};`);
}

for (const [name, value] of Object.entries(tokens.radius)) {
  lines.push(`  --radius-${toKebab(name)}: ${value};`);
}

for (const [name, value] of Object.entries(tokens.layout)) {
  lines.push(`  --layout-${toKebab(name)}: ${value};`);
}

for (const [name, value] of Object.entries(tokens.breakpoints)) {
  lines.push(`  --breakpoint-${toKebab(name)}: ${value};`);
}

lines.push("}");
lines.push("");

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, lines.join("\n"), "utf8");
