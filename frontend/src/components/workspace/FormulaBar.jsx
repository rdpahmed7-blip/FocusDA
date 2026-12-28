import { useEffect, useState } from "react";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";

export function FormulaBar({
  analysisId,
  value,
  onChange,
  targetInput,
  inputOptions = [],
  onTargetInputChange,
}) {
  const { session } = useAuth();
  const [validation, setValidation] = useState(null);
  const [validating, setValidating] = useState(false);
  const [showCatalogue, setShowCatalogue] = useState(false);
  const [catalogue, setCatalogue] = useState(null);

  useEffect(() => {
    setValidation(null);
  }, [value, targetInput]);

  const handleValidate = async () => {
    if (!analysisId || !value.trim()) return;
    setValidating(true);
    try {
      const res = await apiRequest(`/api/v1/analyses/${analysisId}/formulas/validate`, {
        method: "POST",
        accessToken: session?.access_token,
        body: { formula: value, target_input: targetInput || null },
      });
      setValidation(res);
    } catch (err) {
      setValidation({ valid: false, error: err.message, position: err.position });
    } finally {
      setValidating(false);
    }
  };

  const handleToggleCatalogue = async () => {
    const next = !showCatalogue;
    setShowCatalogue(next);
    if (next && !catalogue) {
      try {
        const res = await apiRequest("/api/v1/functions", {
          accessToken: session?.access_token,
        });
        setCatalogue(res?.functions || null);
      } catch {
        setCatalogue(null);
      }
    }
  };

  return (
    <div className="formula-bar">
      <div className="formula-bar-row">
        {inputOptions.length > 0 && onTargetInputChange ? (
          <div className="field-group formula-target-group">
            <label htmlFor="formula-target" className="field-label">
              Target input
            </label>
            <select
              id="formula-target"
              className="field-input"
              value={targetInput || ""}
              onChange={(e) => onTargetInputChange(e.target.value)}
            >
              {inputOptions.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="field-group formula-input-group">
          <label htmlFor="formula-expression" className="field-label">
            Formula
          </label>
          <input
            id="formula-expression"
            type="text"
            className={`field-input ${validation && !validation.valid ? "field-input-error" : ""}`}
            placeholder="e.g. =spend * VLOOKUP(tier, tier_rates, 2, FALSE)"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>

        <div className="formula-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={validating || !value.trim()}
            onClick={handleValidate}
          >
            {validating ? "Checking..." : "Validate"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            aria-expanded={showCatalogue}
            onClick={handleToggleCatalogue}
          >
            Functions
          </button>
        </div>
      </div>

      {validation ? (
        <div
          className={`banner ${validation.valid ? "banner-success" : "banner-error"}`}
          role={validation.valid ? "status" : "alert"}
        >
          {validation.valid
            ? `Valid formula (returns ${validation.result_type || "value"}).`
            : `${validation.error}${
                validation.position !== null && validation.position !== undefined
                  ? ` (at character ${validation.position})`
                  : ""
              }`}
        </div>
      ) : null}

      {showCatalogue && catalogue ? (
        <div className="formula-catalogue" role="region" aria-label="Supported functions">
          {Object.entries(catalogue).map(([group, names]) => (
            <div key={group} className="formula-group">
              <strong className="formula-group-title">{group}:</strong>{" "}
              <span>{names.join(", ")}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
