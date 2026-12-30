import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon.jsx";

/** Button that opens a short list of buttons or links given as children. */
export function Menu({ label, icon, className = "btn btn-secondary", disabled = false, children }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      className="menu"
      ref={ref}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        ref.current.querySelector("button").focus();
      }}
    >
      <button
        type="button"
        className={className}
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {icon ? <Icon name={icon} /> : null}
        {label}
        <Icon name="chevron" />
      </button>
      {open ? (
        <div className="menu-list" onClick={() => setOpen(false)}>
          {children}
        </div>
      ) : null}
    </div>
  );
}
