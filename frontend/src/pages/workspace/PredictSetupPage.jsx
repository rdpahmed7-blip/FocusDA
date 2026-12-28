import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import { apiRequest, makeIdempotencyKey } from "../../api/client.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";

function hasOverlappingRanges(ranges) {
  const valid = ranges
    .filter((r) => r.label.trim() && (r.min !== "" || r.max !== ""))
    .map((r) => ({
      min: r.min === "" ? -Infinity : Number(r.min),
      max: r.max === "" ? Infinity : Number(r.max),
    }))
    .sort((a, b) => a.min - b.min || a.max - b.max);

  for (let i = 0; i < valid.length - 1; i += 1) {
    if (valid[i].max > valid[i + 1].min) return true;
  }
  return false;
}

export function PredictSetupPage() {
  const navigate = useNavigate();
  const { session, refreshMe } = useAuth();
  const { activeAnalysis, hasData, updateActiveAnalysis, setTrainResults } = useActiveAnalysis();

  const allCols = activeAnalysis?.columns || [];
  const labelCandidates = allCols.filter((c) => c.type === "number" || c.type === "category");

  const [label, setLabel] = useState(() => labelCandidates[labelCandidates.length - 1]?.name || "");
  const [selectedInputs, setSelectedInputs] = useState(() =>
    labelCandidates
      .slice(0, -1)
      .map((c) => c.name)
  );
  const [ranges, setRanges] = useState([]);
  const [training, setTraining] = useState(false);
  const [error, setError] = useState(null);

  const selectedLabelCol = labelCandidates.find((c) => c.name === label);
  const taskType = useMemo(() => {
    if (!selectedLabelCol) return "regression";
    if (selectedLabelCol.type === "category") return "classification";
    if (selectedLabelCol.unique_count !== undefined && selectedLabelCol.unique_count <= 10) {
      return "classification";
    }
    return "regression";
  }, [selectedLabelCol]);

  if (!hasData) {
    return (
      <StepTemplate title="Predict setup" subtitle={messages.ui.step_locked}>
        <div className="banner banner-warn" role="alert">
          {messages.ui.step_locked}. <Link to="/workspace">Go to Upload & clean</Link>
        </div>
      </StepTemplate>
    );
  }

  const overlapError = taskType === "regression" && hasOverlappingRanges(ranges);

  const handleLabelChange = (nextLabel) => {
    setLabel(nextLabel);
    setSelectedInputs((prev) => prev.filter((c) => c !== nextLabel));
  };

  const toggleInput = (colName) => {
    setSelectedInputs((prev) =>
      prev.includes(colName) ? prev.filter((c) => c !== colName) : [...prev, colName]
    );
  };

  const handleTrain = async (e) => {
    e.preventDefault();
    if (overlapError || selectedInputs.length === 0) return;

    setTraining(true);
    setError(null);
    const cleanedRanges =
      taskType === "regression"
        ? ranges
            .filter((r) => r.label.trim())
            .map((r) => ({
              label: r.label.trim(),
              min: r.min === "" ? null : Number(r.min),
              max: r.max === "" ? null : Number(r.max),
            }))
        : [];

    try {
      const res = await apiRequest(`/api/v1/analyses/${activeAnalysis.id}/train`, {
        method: "POST",
        accessToken: session?.access_token,
        headers: { "Idempotency-Key": makeIdempotencyKey("train") },
        body: {
          label,
          inputs: selectedInputs,
          ranges: cleanedRanges,
        },
      });
      updateActiveAnalysis({
        status: "trained",
        label,
        inputs: selectedInputs,
        ranges: cleanedRanges,
        task: res.task,
        model_name: res.model_name,
        metrics: res.metrics,
        skipped_models: res.skipped_models,
      });
      setTrainResults(res);
      if (session) {
        await refreshMe(session);
      }
      navigate("/workspace/results");
    } catch (err) {
      setError({ message: err.message, fix: err.fix || "" });
    } finally {
      setTraining(false);
    }
  };

  return (
    <StepTemplate
      title="Predict setup"
      subtitle="Choose what to predict and which attributes the model should use."
    >
      <form onSubmit={handleTrain} className="predict-setup-grid">
        <div>
          <div className="field-group">
            <label htmlFor="label-select" className="field-label">
              1. What do you want to predict? (Label)
            </label>
            <select
              id="label-select"
              className="field-input"
              value={label}
              onChange={(e) => handleLabelChange(e.target.value)}
            >
              {labelCandidates.map((col) => (
                <option key={col.name} value={col.name}>
                  {col.name} ({col.type})
                </option>
              ))}
            </select>
          </div>

          <fieldset className="input-checklist">
            <legend className="field-label">2. Which attributes should the model use?</legend>
            {allCols
              .filter((c) => c.name !== label && c.type !== "free_text")
              .map((col) => {
                const isDate = col.type === "date";
                return (
                  <label
                    key={col.name}
                    className={`checkbox-label ${isDate ? "checkbox-disabled" : ""}`}
                  >
                    <input
                      type="checkbox"
                      disabled={isDate}
                      checked={!isDate && selectedInputs.includes(col.name)}
                      onChange={() => toggleInput(col.name)}
                    />
                    <span>{col.name}</span>
                    {isDate ? (
                      <span className="muted-text">{messages.ui.dates_dashboard_only}</span>
                    ) : null}
                  </label>
                );
              })}
          </fieldset>
        </div>

        <div>
          <div className="task-badge-row">
            <span className="field-label">Task detected:</span>
            <span className="chip chip-mint">
              {taskType === "classification"
                ? "Classification (category)"
                : "Regression (number)"}
            </span>
          </div>

          {taskType === "regression" ? (
            <section className="ranges-section" aria-label="Value ranges">
              <h2 className="section-heading">Value ranges (optional)</h2>
              {ranges.map((r, idx) => (
                <div key={idx} className="range-row">
                  <input
                    type="text"
                    className="field-input"
                    aria-label={`Range ${idx + 1} label`}
                    placeholder="Label"
                    value={r.label}
                    onChange={(e) =>
                      setRanges((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                      )
                    }
                  />
                  <input
                    type="number"
                    step="any"
                    className="field-input"
                    aria-label={`Range ${idx + 1} from`}
                    placeholder="From"
                    value={r.min}
                    onChange={(e) =>
                      setRanges((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, min: e.target.value } : item))
                      )
                    }
                  />
                  <input
                    type="number"
                    step="any"
                    className="field-input"
                    aria-label={`Range ${idx + 1} to`}
                    placeholder="To"
                    value={r.max}
                    onChange={(e) =>
                      setRanges((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, max: e.target.value } : item))
                      )
                    }
                  />
                </div>
              ))}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setRanges((prev) => [...prev, { label: "", min: "", max: "" }])}
              >
                + Add range
              </button>
              {overlapError ? (
                <div className="banner banner-error" role="alert">
                  {messages.ui.ranges_overlap}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        <div className="predict-submit-row">
          {training ? (
            <div className="banner banner-info" role="status">
              <p>{messages.status.TRAINING}</p>
              <div className="progress-track">
                <div className="progress-fill progress-indeterminate" />
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="banner banner-error" role="alert">
              <strong>{error.message}</strong>
              {error.fix ? <div className="banner-fix">{error.fix}</div> : null}
            </div>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={training || overlapError || selectedInputs.length === 0 || !label}
          >
            {training ? "Training..." : "Train model"}
          </button>
        </div>
      </form>
    </StepTemplate>
  );
}
