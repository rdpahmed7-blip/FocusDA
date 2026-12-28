import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import { apiRequest } from "../../api/client.js";
import { RetentionBar } from "../../components/workspace/RetentionBar.jsx";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { ReportTemplate } from "../../templates/page/ReportTemplate.jsx";

export function ResultsPage() {
  const { session } = useAuth();
  const { activeAnalysis, isTrained, trainResults, setTrainResults } = useActiveAnalysis();
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!activeAnalysis?.id || !isTrained || trainResults) return;
    setLoading(true);
    apiRequest(`/api/v1/analyses/${activeAnalysis.id}/results`, {
      accessToken: session?.access_token,
    })
      .then((res) => setTrainResults(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [activeAnalysis?.id, isTrained, trainResults, session?.access_token, setTrainResults]);

  if (!isTrained) {
    return (
      <ReportTemplate title="Results" subtitle={messages.ui.step_locked}>
        <div className="banner banner-warn" role="alert">
          {messages.ui.step_locked}. <Link to="/workspace/predict">Go to Predict setup</Link>
        </div>
      </ReportTemplate>
    );
  }

  const data = trainResults || activeAnalysis;
  const task = data?.task || "regression";
  const modelName = data?.model_name || data?.model || "Model";
  const testMetrics = data?.metrics?.test_metrics || {};
  const skipped = data?.skipped_models || [];
  const rowCount = activeAnalysis?.cleaning_report?.usable_rows;

  const handleExportReport = async () => {
    setExporting(true);
    try {
      const res = await apiRequest(`/api/v1/analyses/${activeAnalysis.id}/report`, {
        method: "POST",
        accessToken: session?.access_token,
        body: { title: `FocusDA Report - ${activeAnalysis.label || "Analysis"}`, format: "markdown" },
      });
      const blob = new Blob([res.content || ""], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "focusda-report.md";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <ReportTemplate
      title="Results"
      subtitle={`Best model: ${modelName.replaceAll("_", " ")} (${task})`}
    >
      {rowCount && rowCount < 100 ? (
        <div className="banner banner-warn" role="status">
          {messages.status.SMALL_DATASET.replace("{row_count}", String(rowCount))}
        </div>
      ) : null}

      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}

      {loading ? <p className="status-text">Loading results...</p> : null}

      <div className="surface-card">
        {task === "regression" ? (
          <div className="metrics-grid">
            <div className="stat-card">
              <span className="stat-label">R-squared</span>
              <strong className="stat-value">
                {testMetrics.r2 !== undefined ? Number(testMetrics.r2).toFixed(2) : "—"}
              </strong>
              <span className="muted-text">Higher is better (up to 1.00).</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">RMSE</span>
              <strong className="stat-value">
                {testMetrics.rmse !== undefined ? Number(testMetrics.rmse).toFixed(2) : "—"}
              </strong>
              <span className="muted-text">Average prediction error in label units.</span>
            </div>
          </div>
        ) : (
          <div className="classification-results">
            <div className="metrics-grid">
              <div className="stat-card">
                <span className="stat-label">Accuracy</span>
                <strong className="stat-value">
                  {testMetrics.accuracy !== undefined
                    ? `${Math.round(Number(testMetrics.accuracy) * 100)}%`
                    : "—"}
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Precision</span>
                <strong className="stat-value">
                  {testMetrics.precision !== undefined
                    ? Number(testMetrics.precision).toFixed(2)
                    : "—"}
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Recall</span>
                <strong className="stat-value">
                  {testMetrics.recall !== undefined ? Number(testMetrics.recall).toFixed(2) : "—"}
                </strong>
              </div>
            </div>

            {Array.isArray(testMetrics.confusion_matrix) ? (
              <div className="confusion-wrap">
                <h2 className="section-heading">Confusion matrix</h2>
                <p className="muted-text">Rows: actual · Columns: predicted</p>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Actual \ Predicted</th>
                        {(testMetrics.labels || []).map((lbl) => (
                          <th key={lbl}>{lbl}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {testMetrics.confusion_matrix.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <th>{(testMetrics.labels || [])[rIdx] ?? rIdx}</th>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {skipped.length > 0 ? (
          <p className="muted-text">
            Skipped due to 60-second time budget: {skipped.join(", ")}.
          </p>
        ) : null}

        <div className="step-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={exporting}
            onClick={handleExportReport}
          >
            {exporting ? "Exporting..." : "Export report"}
          </button>
        </div>
      </div>

      <RetentionBar actionLabel="Make predictions" actionTo="/workspace/predictions" />
    </ReportTemplate>
  );
}
