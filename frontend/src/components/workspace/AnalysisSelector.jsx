import { useNavigate } from "react-router-dom";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";

export function AnalysisSelector() {
  const navigate = useNavigate();
  const { analyses, activeId, selectAnalysis, setActiveAnalysis } = useActiveAnalysis();

  if (analyses.length === 0) return null;

  return (
    <div className="analysis-selector">
      <label htmlFor="analysis-select" className="field-label">
        Active analysis
      </label>
      <div className="analysis-selector-controls">
        <select
          id="analysis-select"
          className="field-input"
          value={activeId || ""}
          onChange={(e) => selectAnalysis(e.target.value)}
        >
          {analyses.map((item) => {
            const label = item.label || item.columns?.[0]?.name || "Dataset";
            const created = item.created_at
              ? new Date(item.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "";
            return (
              <option key={item.id} value={item.id}>
                {label} ({item.status || "ready"} {created})
              </option>
            );
          })}
        </select>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setActiveAnalysis(null);
            navigate("/workspace");
          }}
        >
          New upload
        </button>
      </div>
    </div>
  );
}
