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
const env = loadEnv("production", frontendDir, "VITE_");
const siteUrl = (env.VITE_SITE_URL || "").replace(/\/+$/, "");

// Written here because only the build knows the two addresses that the app may talk to.
const services = [env.VITE_API_BASE_URL, env.VITE_SUPABASE_URL]
  .filter(Boolean)
  .map((url) => new URL(url).origin);
const securityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  // Charts and React set styles on elements.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${services.join(" ")}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");
const template = fs
  .readFileSync(path.join(distDir, "index.html"), "utf8")
  .replace(
    /<meta charset="UTF-8" \/>/,
    (tag) => `${tag}\n    <meta http-equiv="Content-Security-Policy" content="${securityPolicy}" />`
  );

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
