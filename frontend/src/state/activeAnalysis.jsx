import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useApi } from "../hooks/useApi.js";
import { formatTimeLeft } from "../utils/format.js";

const CLOCK_REFRESH_MS = 30_000;

const ActiveAnalysisContext = createContext(null);

export function ActiveAnalysisProvider({ children }) {
  const request = useApi();
  const [analyses, setAnalyses] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [error, setError] = useState(null);
  const [, setTick] = useState(0);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const rows = await request("/analyses/active");
      setAnalyses(rows);
      setActiveId((current) =>
        rows.some((row) => row.id === current) ? current : (rows[0]?.id ?? null)
      );
    } catch (failure) {
      setError(failure);
    }
  }, [request]);

  useEffect(() => {
    // A renewed login token gives a new request function; the loaded analyses stay valid.
    if (analyses === null) reload();
  }, [analyses, reload]);

  useEffect(() => {
    const timer = setInterval(() => setTick((tick) => tick + 1), CLOCK_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const addAnalysis = useCallback(({ analysis_id: id, ...details }) => {
    const analysis = { ...details, id, status: "ready", created_at: new Date().toISOString() };
    setAnalyses((current) => [analysis, ...current]);
    setActiveId(id);
  }, []);

  const updateAnalysis = useCallback((id, changes) => {
    setAnalyses((current) =>
      current.map((item) => (item.id === id ? { ...item, ...changes } : item))
    );
  }, []);

  const analysis = analyses?.find((item) => item.id === activeId) ?? null;
  const timeLeft = analysis && formatTimeLeft(analysis.expires_at);

  const value = useMemo(
    () => ({
      analyses: analyses ?? [],
      loading: analyses === null,
      error,
      analysis,
      timeLeft,
      hasData: Boolean(timeLeft),
      isExpired: Boolean(analysis) && !timeLeft,
      isTrained: Boolean(timeLeft) && analysis.status === "trained",
      reload,
      selectAnalysis: setActiveId,
      addAnalysis,
      updateAnalysis,
    }),
    [analyses, error, analysis, timeLeft, reload, addAnalysis, updateAnalysis]
  );

  return <ActiveAnalysisContext.Provider value={value}>{children}</ActiveAnalysisContext.Provider>;
}

export function useActiveAnalysis() {
  const context = useContext(ActiveAnalysisContext);
  if (!context) throw new Error("useActiveAnalysis must be used inside ActiveAnalysisProvider.");
  return context;
}
