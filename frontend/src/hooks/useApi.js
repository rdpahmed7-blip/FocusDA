import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../state/auth.jsx";

/** Return a request function that carries the signed-in user's token. */
export function useApi() {
  const { session } = useAuth();
  const accessToken = session.access_token;
  return useCallback(
    (path, options) => apiRequest(path, { ...options, accessToken }),
    [accessToken]
  );
}

/** Load one address when the page opens; `reload` asks again and keeps the old data on screen. */
export function useLoad(path) {
  const request = useApi();
  const [state, setState] = useState({ data: null, error: null });

  const reload = useCallback(async () => {
    try {
      setState({ data: await request(path), error: null });
    } catch (error) {
      setState((current) => ({ ...current, error }));
    }
  }, [request, path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
