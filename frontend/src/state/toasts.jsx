import { createContext, useCallback, useContext, useEffect, useState } from "react";

const HIDE_AFTER_MS = 4000;
const FADE_MS = 200;
const MAX_TOASTS = 3;

const ToastContext = createContext(null);

function Toast({ id, message, onHidden }) {
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (held) return undefined;
    const timer = leaving
      ? setTimeout(() => onHidden(id), FADE_MS)
      : setTimeout(() => setLeaving(true), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [held, leaving, id, onHidden]);

  return (
    <p
      className={`toast ${leaving ? "toast-leaving" : ""}`}
      onPointerEnter={() => {
        setHeld(true);
        setLeaving(false);
      }}
      onPointerLeave={() => setHeld(false)}
    >
      {message}
    </p>
  );
}

/** Shows confirmations at the bottom of every page, so one survives the move to the next page. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback(
    (message) =>
      setToasts((current) => [...current, { id: crypto.randomUUID(), message }].slice(-MAX_TOASTS)),
    []
  );
  const remove = useCallback(
    (id) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    []
  );

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="toast-area" role="status">
        {toasts.map((toast) => (
          <Toast key={toast.id} {...toast} onHidden={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Return the function that shows a short confirmation. */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider.");
  return context;
}
