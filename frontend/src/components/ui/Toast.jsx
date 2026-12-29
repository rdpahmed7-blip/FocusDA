import { useEffect } from "react";

const HIDE_AFTER_MS = 4000;

/** Short confirmation that hides itself; `setMessage` is the state setter of its text. */
export function Toast({ message, setMessage }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(""), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [message, setMessage]);

  return (
    <div className="toast-area" role="status">
      {message ? (
        <p className="toast">
          {message}
        </p>
      ) : null}
    </div>
  );
}
