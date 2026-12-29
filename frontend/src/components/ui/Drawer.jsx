import { useEffect, useRef } from "react";
import { Icon } from "./Icon.jsx";

/** Side panel on the native dialog element, which traps focus and closes with Esc. */
export function Drawer({ open, label, side = "right", onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`drawer drawer-${side}`}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="drawer-body">
        <button
          type="button"
          className="icon-button drawer-close"
          aria-label={`Close ${label.toLowerCase()}`}
          onClick={onClose}
        >
          <Icon name="close" size={24} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
