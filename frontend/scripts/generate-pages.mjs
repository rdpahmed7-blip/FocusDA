import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(frontendDir, "dist");
const readShared = (file) =>
  JSON.parse(fs.readFileSync(path.join(frontendDir, "../shared", file), "utf8"));

const site = readShared("content/site.json");
const siteConfig = readShared("config/site.json");
const siteUrl = (loadEnv("production", frontendDir, "VITE_").VITE_SITE_URL || "").replace(/\/+$/, "");
const template = fs.readFileSync(path.join(distDir, "index.html"), "utf8");

const escapeHtml = (text) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function renderHead({ path: pagePath, meta }) {
  const title = escapeHtml(`${meta.title} | ${site.brand.name}`);
  const description = escapeHtml(meta.description);
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${site.brand.name}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${siteUrl}${pagePath}" />`,
    `<meta property="og:image" content="${siteUrl}/share.png" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ");
}

// Search engines and link previews read the head before any script runs.
const pages = Object.values(site).filter((entry) => entry.path && entry.meta);
for (const page of pages) {
  const html = template
    .replace(/<title>.*<\/title>\s*<meta name="description"[^>]*>/s, () => renderHead(page));
  const target = path.join(distDir, page.path, "index.html");
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html, "utf8");
}
console.log(`Wrote ${pages.length} static pages.`);

const { support_email: supportEmail, launch_date: launchDate, bank } = siteConfig;
const missing = Object.entries({ support_email: supportEmail, launch_date: launchDate, ...bank })
  .filter(([, value]) => !value)
  .map(([name]) => name);
if (missing.length > 0) {
  console.warn(`Set before launch in shared/config/site.json: ${missing.join(", ")}`);
}
if (!siteUrl) console.warn("VITE_SITE_URL is empty, so link previews have no full address.");
