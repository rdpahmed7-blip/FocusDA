import { useEffect, useRef } from "react";
import { Icon } from "./Icon.jsx";

/** Side panel on the native dialog element, which traps focus and closes with Esc. */
export function Drawer({ open, label, side = "right", wide = false, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`drawer drawer-${side} ${wide ? "drawer-wide" : ""}`}
      aria-label={label}
      onClose={(event) => {
        // A dialog opened from the drawer sends its own close event through here.
        if (event.target === ref.current) onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="drawer-body">
        <div className="drawer-head">
          {wide ? <h2>{label}</h2> : null}
          <button
            type="button"
            className="icon-button drawer-close"
            aria-label={`Close ${label.toLowerCase()}`}
            onClick={onClose}
          >
            <Icon name="close" size={24} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
