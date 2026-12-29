import { useCallback, useState } from "react";

/** Run one user action at a time and keep its error for the page to show. */
export function useAction() {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(async (action) => {
    setRunning(true);
    setError(null);
    try {
      return await action();
    } catch (failure) {
      setError(failure);
      return undefined;
    } finally {
      setRunning(false);
    }
  }, []);

  return { running, error, setError, run };
}
