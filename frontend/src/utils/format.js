const MINUTE_MS = 60_000;
const WHOLE_RUPEES_FROM = 1000;

const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** 23 Dec 2026 */
export function formatDate(value) {
  const date = new Date(value);
  return `${date.getDate()} ${monthFormat.format(date)} ${date.getFullYear()}`;
}

/** Today 10:12, Yesterday, or 23 Dec 2026 */
export function formatRecentDate(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return `Today ${timeFormat.format(date)}`;
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return formatDate(date);
}

function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

/** 2 h 41 min, or null when the time has passed */
export function formatTimeLeft(until) {
  const milliseconds = new Date(until).getTime() - Date.now();
  if (milliseconds <= 0) return null;
  return formatMinutes(Math.max(1, Math.floor(milliseconds / MINUTE_MS)));
}

/** 482,000 with up to two decimals only when the value has them */
export function formatNumber(value, decimals = 2) {
  return Number(value).toLocaleString("en-US", { maximumFractionDigits: decimals });
}

/** Rs. 482,000 for rupee columns, 482,000 for others; paisa only matter in small amounts */
export function formatAmount(value, unit) {
  if (!unit) return formatNumber(value);
  return `${unit} ${formatNumber(value, Math.abs(value) >= WHOLE_RUPEES_FROM ? 0 : 2)}`;
}

/** 14 MB, or 320 KB below one megabyte */
export function formatFileSize(bytes) {
  const megabytes = bytes / 1024 ** 2;
  return megabytes >= 1
    ? `${formatNumber(megabytes, 1)} MB`
    : `${formatNumber(Math.max(1, bytes / 1024), 0)} KB`;
}

export const firstName = (name) => name.trim().split(/\s+/)[0];

export function fillText(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
}

/** 88% from the share 0.88 */
export function formatPercent(share) {
  return `${formatNumber(share * 100, 1)}%`;
}

/** 3 h 20 min since a moment in the past */
export function formatWaiting(since) {
  return formatMinutes(Math.max(0, Math.floor((Date.now() - new Date(since)) / MINUTE_MS)));
}
