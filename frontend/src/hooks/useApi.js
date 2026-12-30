import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api/client.js";
import { useAuth } from "../state/auth.jsx";

const SESSION_OVER = new Set(["INVALID_TOKEN", "SESSION_EXPIRED"]);

/** Return a request function that carries the signed-in user's token. */
export function useApi() {
  const { session, endSession } = useAuth();
  const accessToken = session.access_token;
  return useCallback(
    async (path, options) => {
      try {
        return await apiRequest(path, { ...options, accessToken });
      } catch (error) {
        if (SESSION_OVER.has(error.code)) endSession();
        throw error;
      }
    },
    [accessToken, endSession]
  );
}

/** Load one address when the page opens; `reload` or a new `version` asks again, old data stays. */
export function useLoad(path, version) {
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
  }, [reload, version]);

  return { ...state, reload };
}
