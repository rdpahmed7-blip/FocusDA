import wordmark from "../../assets/wordmark.png";
import { site } from "../../content/site.js";

export function LogoMark({ size = 32, className = "" }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 392 392" aria-hidden="true">
      <rect width="392" height="392" rx="92" fill="var(--color-navy)" />
      <rect x="88" y="82" width="56" height="226" rx="16" fill="var(--color-white)" />
      <rect x="160" y="82" width="150" height="54" rx="16" fill="var(--color-mint)" />
      <rect x="160" y="168" width="102" height="54" rx="16" fill="var(--color-mint)" />
      <circle className="logo-dot" cx="184" cy="280" r="28" fill="var(--color-gold)" />
    </svg>
  );
}

/** Full logo, the same everywhere; `plate` puts it on white for navy surfaces. */
export function Logo({ plate = false }) {
  return (
    <span className={`logo ${plate ? "logo-plate" : ""}`}>
      <LogoMark />
      <img src={wordmark} alt={site.brand.name} width="110" height="20" />
    </span>
  );
}
