import { useId, useLayoutEffect, useRef } from "react";
import { Icon } from "./Icon.jsx";

/** Dialog on the native element, which traps focus and closes with Esc. Mount it to open it. */
export function Dialog({ title, full = false, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();

  // Closing before React removes the element lets the browser return focus to the trigger.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog ${full ? "dialog-full" : ""}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
      {/* Last, so that focus starts on the first field or the safe button. */}
      <button type="button" className="icon-button dialog-close" aria-label="Close" onClick={onClose}>
        <Icon name="close" />
      </button>
    </dialog>
  );
}
