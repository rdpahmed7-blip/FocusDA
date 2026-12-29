import { useState } from "react";
import { makeIdempotencyKey } from "../api/client.js";
import { useAuth } from "../state/auth.jsx";
import { useAction } from "./useAction.js";
import { useApi } from "./useApi.js";

/** Send one charged request of an analysis, keep its result and refresh the tokens left. */
export function usePrediction(analysisId, path) {
  const request = useApi();
  const { session, refreshMe } = useAuth();
  const { running, error, run } = useAction();
  const [result, setResult] = useState(null);

  const send = (options) =>
    run(async () => {
      setResult(null);
      const answer = await request(`/analyses/${analysisId}/${path}`, {
        method: "POST",
        headers: { "Idempotency-Key": makeIdempotencyKey("predict") },
        ...options,
      });
      setResult(answer);
      await refreshMe(session).catch(() => null);
    });

  return { running, error, result, send };
}
