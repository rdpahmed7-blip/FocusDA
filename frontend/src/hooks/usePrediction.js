import { useRef, useState } from "react";
import { makeIdempotencyKey } from "../api/client.js";
import { useAuth } from "../state/auth.jsx";
import { useAction } from "./useAction.js";
import { useApi } from "./useApi.js";

/**
 * Send one charged request of an analysis, keep its result and refresh the tokens left.
 * `onDone` is told about every answer.
 */
export function usePrediction(analysisId, path, onDone) {
  const request = useApi();
  const { session, refreshMe } = useAuth();
  const { running, paused, error, run } = useAction();
  const [result, setResult] = useState(null);
  const last = useRef(null);

  const start = (options) =>
    run(async () => {
      setResult(null);
      const controller = new AbortController();
      last.current = { options, controller };
      const answer = await request(`/analyses/${analysisId}/${path}`, {
        method: "POST",
        signal: controller.signal,
        ...options,
      });
      setResult(answer);
      onDone?.();
      await refreshMe(session).catch(() => null);
    });

  const send = (options) =>
    start({ headers: { "Idempotency-Key": makeIdempotencyKey("predict") }, ...options });

  /** Give up on the running request and send it again; its key keeps it from being charged twice. */
  const retry = () => {
    last.current.controller.abort();
    start(last.current.options);
  };

  return { running, paused, error, result, send, retry };
}
