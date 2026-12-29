import { useState } from "react";
import { Icon } from "./Icon.jsx";

const ICONS = { error: "alert", warning: "alert", success: "check", info: "help" };

export function Banner({ tone = "info", fix, dismissible = false, children }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className={`banner banner-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon name={ICONS[tone]} />
      <div className="banner-body">
        {children}
        {fix ? <div className="banner-fix">{fix}</div> : null}
      </div>
      {dismissible ? (
        <button
          type="button"
          className="icon-button"
          aria-label="Dismiss"
          onClick={() => setOpen(false)}
        >
          <Icon name="close" />
        </button>
      ) : null}
    </div>
  );
}
