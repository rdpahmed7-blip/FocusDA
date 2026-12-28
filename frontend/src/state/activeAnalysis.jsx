import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api/client.js";
import { useAuth } from "./auth.jsx";

const ActiveAnalysisContext = createContext(null);

export function ActiveAnalysisProvider({ children }) {
  const { session } = useAuth();
  const accessToken = session?.access_token || "";

  const [analyses, setAnalyses] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeAnalysis, setActiveAnalysisState] = useState(null);
  const [trainResults, setTrainResults] = useState(null);
  const [loadingAnalyses, setLoadingAnalyses] = useState(false);

  const refreshAnalyses = useCallback(async () => {
    if (!accessToken) return [];
    setLoadingAnalyses(true);
    try {
      const list = await apiRequest("/api/v1/analyses/active", { accessToken });
      const rows = Array.isArray(list) ? list : [];
      setAnalyses(rows);
      if (rows.length > 0) {
        setActiveId((prev) => {
          const match = rows.find((r) => r.id === prev);
          return match ? prev : rows[0].id;
        });
        setActiveAnalysisState((prev) => {
          if (prev && rows.some((r) => r.id === prev.id)) return prev;
          return rows[0];
        });
      }
      return rows;
    } catch {
      return [];
    } finally {
      setLoadingAnalyses(false);
    }
  }, [accessToken]);

  useEffect(() => {
    refreshAnalyses();
  }, [refreshAnalyses]);

  const selectAnalysis = useCallback(
    (id) => {
      setActiveId(id);
      const found = analyses.find((a) => a.id === id) || null;
      setActiveAnalysisState(found);
      setTrainResults(null);
    },
    [analyses]
  );

  const setActiveAnalysis = useCallback((analysis) => {
    if (!analysis) {
      setActiveId(null);
      setActiveAnalysisState(null);
      setTrainResults(null);
      return;
    }
    const id = analysis.analysis_id || analysis.id;
    const normalized = { ...analysis, id };
    setActiveId(id);
    setActiveAnalysisState(normalized);
    setTrainResults(null);
    setAnalyses((prev) => {
      const rest = prev.filter((item) => item.id !== id);
      return [normalized, ...rest];
    });
  }, []);

  const updateActiveAnalysis = useCallback((patch) => {
    setActiveAnalysisState((prev) => (prev ? { ...prev, ...patch } : prev));
    setAnalyses((prev) =>
      prev.map((item) => (item.id === activeId ? { ...item, ...patch } : item))
    );
  }, [activeId]);

  const isExpired = useMemo(() => {
    if (!activeAnalysis?.expires_at) return false;
    return new Date(activeAnalysis.expires_at).getTime() <= Date.now();
  }, [activeAnalysis]);

  const hasData = Boolean(activeAnalysis && !isExpired);
  const isTrained = Boolean(
    hasData && (activeAnalysis?.status === "trained" || trainResults?.status === "trained")
  );

  const value = {
    analyses,
    activeId,
    activeAnalysis,
    trainResults,
    loadingAnalyses,
    hasData,
    isTrained,
    isExpired,
    refreshAnalyses,
    selectAnalysis,
    setActiveAnalysis,
    updateActiveAnalysis,
    setTrainResults,
  };

  return <ActiveAnalysisContext.Provider value={value}>{children}</ActiveAnalysisContext.Provider>;
}

export function useActiveAnalysis() {
  const ctx = useContext(ActiveAnalysisContext);
  if (!ctx) {
    throw new Error("useActiveAnalysis must be used inside ActiveAnalysisProvider.");
  }
  return ctx;
}
