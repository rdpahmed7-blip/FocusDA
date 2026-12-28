import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import { apiRequest, makeIdempotencyKey } from "../../api/client.js";
import { FormulaBar } from "../../components/workspace/FormulaBar.jsx";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { FormTemplate } from "../../templates/page/FormTemplate.jsx";

const TABS = [
  { id: "single", label: "Single" },
  { id: "batch", label: "Batch" },
  { id: "whatif", label: "What-if" },
];

function parseCsvPreview(csvText) {
  const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(",");
  const rows = lines.slice(1, 51).map((line) => line.split(","));
  return { headers, rows };
}

export function PredictionsPage() {
  const batchFileRef = useRef(null);
  const lookupFileRef = useRef(null);
  const { session, refreshMe } = useAuth();
  const { activeAnalysis, isTrained, isExpired } = useActiveAnalysis();

  const [activeTab, setActiveTab] = useState("single");

  const inputs = activeAnalysis?.inputs || [];
  const colMeta = Object.fromEntries(
    (activeAnalysis?.columns || []).map((c) => [c.name, c])
  );

  const initialScenario = () =>
    Object.fromEntries(inputs.map((col) => [col, ""]));

  // Single prediction state
  const [singleValues, setSingleValues] = useState(initialScenario);
  const [singleResult, setSingleResult] = useState(null);
  const [singleLoading, setSingleLoading] = useState(false);

  // Batch prediction state
  const [batchCsv, setBatchCsv] = useState("");
  const [batchPreview, setBatchPreview] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);

  // What-if state
  const [scenarios, setScenarios] = useState(() => [initialScenario(), initialScenario()]);
  const [formulaTarget, setFormulaTarget] = useState(() => inputs[0] || "");
  const [formulaExpr, setFormulaExpr] = useState("");
  const [lookupName, setLookupName] = useState("lookup_rates");
  const [lookupStatus, setLookupStatus] = useState(null);
  const [whatIfResults, setWhatIfResults] = useState(null);
  const [whatIfLoading, setWhatIfLoading] = useState(false);

  const [error, setError] = useState(null);

  if (isExpired) {
    return (
      <FormTemplate title="Predictions" subtitle={messages.ui.model_expired}>
        <div className="banner banner-warn" role="alert">
          {messages.ui.model_expired}.{" "}
          <Link className="btn btn-primary" to="/workspace">
            Start new analysis
          </Link>
        </div>
      </FormTemplate>
    );
  }

  if (!isTrained) {
    return (
      <FormTemplate title="Predictions" subtitle={messages.ui.step_locked}>
        <div className="banner banner-warn" role="alert">
          {messages.ui.step_locked}. <Link to="/workspace/predict">Go to Predict setup</Link>
        </div>
      </FormTemplate>
    );
  }

  const handleTabKeyDown = (e, idx) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveTab(TABS[(idx + 1) % TABS.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    }
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    setSingleLoading(true);
    setError(null);
    try {
      const payload = {};
      for (const col of inputs) {
        const raw = singleValues[col];
        payload[col] = colMeta[col]?.type === "number" && raw !== "" ? Number(raw) : raw;
      }
      const res = await apiRequest(`/api/v1/analyses/${activeAnalysis.id}/predict`, {
        method: "POST",
        accessToken: session?.access_token,
        headers: { "Idempotency-Key": makeIdempotencyKey("single") },
        body: { values: payload },
      });
      setSingleResult(res);
      if (session) await refreshMe(session);
    } catch (err) {
      setError({ message: err.message, fix: err.fix || "" });
    } finally {
      setSingleLoading(false);
    }
  };

  const handleBatchUpload = async (file) => {
    if (!file) return;
    setBatchLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const csvText = await apiRequest(`/api/v1/analyses/${activeAnalysis.id}/predict/batch`, {
        method: "POST",
        accessToken: session?.access_token,
        headers: { "Idempotency-Key": makeIdempotencyKey("batch") },
        body: formData,
        responseType: "text",
      });
      setBatchCsv(csvText);
      setBatchPreview(parseCsvPreview(csvText));
      if (session) await refreshMe(session);
    } catch (err) {
      setError({ message: err.message, fix: err.fix || "" });
    } finally {
      setBatchLoading(false);
    }
  };

  const handleLookupUpload = async (file) => {
    if (!file) return;
    setError(null);
    setLookupStatus(null);
    try {
      const formData = new FormData();
      formData.append("name", lookupName.trim());
      formData.append("file", file);
      const res = await apiRequest(`/api/v1/analyses/${activeAnalysis.id}/lookup-tables`, {
        method: "POST",
        accessToken: session?.access_token,
        headers: { "Idempotency-Key": makeIdempotencyKey("lookup") },
        body: formData,
      });
      setLookupStatus(`Uploaded lookup '${res.name}' (${res.row_count} rows).`);
      if (session) await refreshMe(session);
    } catch (err) {
      setError({ message: err.message, fix: err.fix || "" });
    }
  };

  const handleWhatIfSubmit = async (e) => {
    e.preventDefault();
    setWhatIfLoading(true);
    setError(null);
    try {
      const parsedScenarios = scenarios.map((sc) => {
        const row = {};
        for (const col of inputs) {
          const raw = sc[col];
          row[col] = colMeta[col]?.type === "number" && raw !== "" ? Number(raw) : raw;
        }
        return row;
      });
      const formulas =
        formulaExpr.trim() && formulaTarget ? { [formulaTarget]: formulaExpr.trim() } : {};
      const res = await apiRequest(`/api/v1/analyses/${activeAnalysis.id}/predict/what-if`, {
        method: "POST",
        accessToken: session?.access_token,
        headers: { "Idempotency-Key": makeIdempotencyKey("whatif") },
        body: { scenarios: parsedScenarios, formulas },
      });
      setWhatIfResults(res?.predictions || []);
      if (session) await refreshMe(session);
    } catch (err) {
      setError({ message: err.message, fix: err.fix || "" });
    } finally {
      setWhatIfLoading(false);
    }
  };

  const diffSummary = (() => {
    if (!whatIfResults || whatIfResults.length < 2) return null;
    const a = Number(whatIfResults[0]?.prediction);
    const b = Number(whatIfResults[1]?.prediction);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    const delta = b - a;
    const pct = a !== 0 ? (delta / Math.abs(a)) * 100 : 0;
    const dir = delta >= 0 ? "higher" : "lower";
    return `Scenario B is ${Math.abs(delta).toFixed(2)} ${dir} (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%)`;
  })();

  return (
    <FormTemplate title="Predictions" subtitle="Run single, batch, or what-if predictions.">
      <div className="tabs-bar" role="tablist" aria-label="Prediction modes">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`tab-btn ${activeTab === tab.id ? "tab-btn-active" : ""}`}
            onClick={() => {
              setActiveTab(tab.id);
              setError(null);
            }}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="banner banner-error" role="alert">
          <strong>{error.message}</strong>
          {error.fix ? <div className="banner-fix">{error.fix}</div> : null}
        </div>
      ) : null}

      {activeTab === "single" ? (
        <div role="tabpanel" id="panel-single" aria-labelledby="tab-single">
          <form onSubmit={handleSingleSubmit} className="single-predict-form">
            {inputs.map((col) => {
              const meta = colMeta[col];
              const isNum = meta?.type === "number";
              return (
                <div key={col} className="field-group">
                  <label htmlFor={`single-${col}`} className="field-label">
                    {col}
                  </label>
                  <input
                    id={`single-${col}`}
                    type={isNum ? "number" : "text"}
                    step={isNum ? "any" : undefined}
                    className="field-input"
                    required
                    value={singleValues[col] ?? ""}
                    onChange={(e) =>
                      setSingleValues((prev) => ({ ...prev, [col]: e.target.value }))
                    }
                  />
                </div>
              );
            })}
            <button type="submit" className="btn btn-primary" disabled={singleLoading}>
              {singleLoading ? "Predicting..." : "Predict"}
            </button>
          </form>

          {singleResult ? (
            <div className="result-card" role="status">
              <span className="stat-label">Prediction</span>
              <strong className="stat-value">{String(singleResult.prediction)}</strong>
              {singleResult.range_label ? (
                <span className="chip chip-mint">{singleResult.range_label}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === "batch" ? (
        <div role="tabpanel" id="panel-batch" aria-labelledby="tab-batch">
          <div className="batch-controls">
            <input
              ref={batchFileRef}
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              aria-label="Upload batch prediction file"
              onChange={(e) => handleBatchUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={batchLoading}
              onClick={() => batchFileRef.current?.click()}
            >
              {batchLoading ? "Running batch..." : "Upload CSV or Excel for batch predictions"}
            </button>
            {batchCsv ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const blob = new Blob([batchCsv], { type: "text/csv;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "predictions.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Download CSV
              </button>
            ) : null}
          </div>

          {batchPreview ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {batchPreview.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {batchPreview.rows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === "whatif" ? (
        <div role="tabpanel" id="panel-whatif" aria-labelledby="tab-whatif">
          <section className="lookup-upload-box" aria-label="Lookup table upload">
            <div className="field-group">
              <label htmlFor="lookup-name" className="field-label">
                Lookup table name (optional)
              </label>
              <input
                id="lookup-name"
                type="text"
                className="field-input"
                value={lookupName}
                onChange={(e) => setLookupName(e.target.value)}
              />
            </div>
            <input
              ref={lookupFileRef}
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              aria-label="Upload lookup table CSV"
              onChange={(e) => handleLookupUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => lookupFileRef.current?.click()}
            >
              Upload lookup CSV
            </button>
            {lookupStatus ? <span className="muted-text">{lookupStatus}</span> : null}
          </section>

          <FormulaBar
            analysisId={activeAnalysis.id}
            value={formulaExpr}
            onChange={setFormulaExpr}
            targetInput={formulaTarget}
            inputOptions={inputs}
            onTargetInputChange={setFormulaTarget}
          />

          <form onSubmit={handleWhatIfSubmit}>
            <div className="whatif-grid">
              {scenarios.map((sc, sIdx) => (
                <div key={sIdx} className="surface-card scenario-card">
                  <h2 className="section-heading">
                    Scenario {String.fromCharCode(65 + sIdx)}
                  </h2>
                  {inputs.map((col) => {
                    const isNum = colMeta[col]?.type === "number";
                    return (
                      <div key={col} className="field-group">
                        <label htmlFor={`sc-${sIdx}-${col}`} className="field-label">
                          {col}
                        </label>
                        <input
                          id={`sc-${sIdx}-${col}`}
                          type={isNum ? "number" : "text"}
                          step={isNum ? "any" : undefined}
                          className="field-input"
                          value={sc[col] ?? ""}
                          onChange={(e) =>
                            setScenarios((prev) =>
                              prev.map((item, i) =>
                                i === sIdx ? { ...item, [col]: e.target.value } : item
                              )
                            )
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="step-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setScenarios((prev) => [...prev, initialScenario()])}
              >
                + Add scenario
              </button>
              <button type="submit" className="btn btn-primary" disabled={whatIfLoading}>
                {whatIfLoading ? "Comparing..." : "Compare scenarios"}
              </button>
            </div>
          </form>

          {whatIfResults ? (
            <section className="whatif-results" aria-label="Scenario comparison results">
              <div className="whatif-grid">
                {whatIfResults.map((res, idx) => (
                  <div key={idx} className="result-card">
                    <span className="stat-label">
                      Scenario {String.fromCharCode(65 + idx)}
                    </span>
                    <strong className="stat-value">{String(res.prediction)}</strong>
                    {res.range_label ? (
                      <span className="chip chip-mint">{res.range_label}</span>
                    ) : null}
                  </div>
                ))}
              </div>
              {diffSummary ? (
                <div className="banner banner-info" role="status">
                  {diffSummary}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : null}
    </FormTemplate>
  );
}
