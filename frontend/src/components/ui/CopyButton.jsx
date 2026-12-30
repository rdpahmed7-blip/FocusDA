import { useState } from "react";
import { Icon } from "./Icon.jsx";

const DONE_MS = 1500;

/** Small button that copies `text`; its icon confirms the copy for a moment. */
export function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), DONE_MS);
  };
  return (
    <button
      type="button"
      className="copy-button"
      aria-label={copied ? "Copied" : label}
      onClick={copy}
    >
      <Icon name={copied ? "check" : "copy"} size={16} />
    </button>
  );
}
