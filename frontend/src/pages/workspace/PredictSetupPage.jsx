import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { makeIdempotencyKey } from "../../api/client.js";
import { Button } from "../../components/ui/Button.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { SelectField } from "../../components/ui/Field.jsx";
import { ProgressBar } from "../../components/ui/ProgressBar.jsx";
import { RangeEditor } from "../../components/workspace/RangeEditor.jsx";
import { messages, plansConfig } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";
import { formatNumber } from "../../utils/format.js";
import { rangesError } from "../../utils/validation.js";

const TASK_NAMES = {
  regression: "Regression (number)",
  classification: "Classification (category)",
};

const isTrainable = ({ type }) => type === "number" || type === "category";

function detectTask({ type, unique_count: distinct }) {
  const isClass =
    type === "category" || distinct <= plansConfig.limits.classification_max_unique_numeric;
  return isClass ? "classification" : "regression";
}

/** An unexpected server fault gets the training message; other errors explain themselves. */
function trainingError(error) {
  return error?.status >= 500 ? { message: messages.status.TRAINING_FAILED } : error;
}

function rangeName({ min, max }) {
  if (min === "") return `Up to ${formatNumber(max)}`;
  if (max === "") return `From ${formatNumber(min)}`;
  return `${formatNumber(min)}–${formatNumber(max)}`;
}

function toRangePayload(range) {
  const bound = (value) => (value === "" ? null : Number(value));
  return { label: rangeName(range), min: bound(range.min), max: bound(range.max) };
}

function InputChecklist({ columns, isChecked, onToggle, onToggleAll }) {
  const usableNames = columns.filter(isTrainable).map(({ name }) => name);
  const allChecked = usableNames.every(isChecked);
  return (
    <fieldset className="checklist">
      <legend>Which attributes should the model use?</legend>
      <label className="check-field check-all">
        <input
          type="checkbox"
          checked={allChecked}
          onChange={() => onToggleAll(allChecked ? [] : usableNames)}
        />
        Select all
      </label>
      {columns.map((column) => {
        const usable = isTrainable(column);
        return (
          <label key={column.name} className="check-field">
            <input
              type="checkbox"
              disabled={!usable}
              checked={usable && isChecked(column.name)}
              onChange={() => onToggle(column.name)}
            />
            <span>
              {column.name}
              {usable ? null : (
                <span className="helper-text"> {messages.ui.dates_dashboard_only}</span>
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

function PredictSetupStep() {
  const navigate = useNavigate();
  const { session, refreshMe } = useAuth();
  const { analysis, updateAnalysis } = useActiveAnalysis();
  const request = useApi();
  const { running, error, run } = useAction();

  const candidates = analysis.columns.filter(isTrainable);
  const [label, setLabel] = useState(analysis.label ?? "");
  const [inputs, setInputs] = useState(analysis.inputs ?? candidates.map(({ name }) => name));
  const [ranges, setRanges] = useState([]);

  const labelColumn = candidates.find(({ name }) => name === label);
  const task = labelColumn && detectTask(labelColumn);
  const chosenInputs = inputs.filter((name) => name !== label);
  const filledRanges =
    task === "regression" ? ranges.filter(({ min, max }) => min !== "" || max !== "") : [];
  const rangeProblem = rangesError(filledRanges);

  const toggleInput = (name) =>
    setInputs((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name]
    );

  const train = (event) => {
    event.preventDefault();
    run(async () => {
      const setup = {
        label,
        inputs: chosenInputs,
        ranges: filledRanges.map(toRangePayload),
      };
      const result = await request(`/analyses/${analysis.id}/train`, {
        method: "POST",
        headers: { "Idempotency-Key": makeIdempotencyKey("train") },
        body: setup,
      });
      updateAnalysis(analysis.id, { ...setup, ...result });
      await refreshMe(session).catch(() => null);
      navigate("/workspace/results");
    });
  };

  return (
    <form className="stack panel" onSubmit={train}>
      {running ? (
        <div className="panel-overlay">
          <ProgressBar label={messages.status.TRAINING} />
        </div>
      ) : null}
      <div className="two-columns">
        <section className="card">
          <h2>What do you want to predict?</h2>
          <SelectField
            label="Label (output)"
            placeholder="Choose a column"
            options={candidates.map(({ name }) => ({ value: name, label: name }))}
            value={label}
            required
            onChange={(event) => setLabel(event.target.value)}
          />
          <InputChecklist
            columns={analysis.columns.filter(
              ({ name, type }) => name !== label && type !== "free_text"
            )}
            isChecked={(name) => inputs.includes(name)}
            onToggle={toggleInput}
            onToggleAll={setInputs}
          />
        </section>
        <section className="card">
          <p className="task-badge" role="status">
            Task detected
            {task ? (
              // The key restarts the fade when the task changes.
              <span key={task} className="chip chip-mint badge-fade">
                {TASK_NAMES[task]}
              </span>
            ) : null}
          </p>
          {task === "regression" ? (
            <RangeEditor ranges={ranges} error={rangeProblem} onChange={setRanges} />
          ) : null}
        </section>
      </div>
      <ErrorBanner error={trainingError(error)} />
      <div className="button-row">
        <Button
          type="submit"
          loading={running}
          disabled={!label || chosenInputs.length === 0 || Boolean(rangeProblem)}
        >
          Train model
        </Button>
        <span className="helper-text">Usually under a minute</span>
      </div>
    </form>
  );
}

export function PredictSetupPage() {
  return (
    <StepTemplate title="Predict setup" needs="hasData">
      <PredictSetupStep />
    </StepTemplate>
  );
}
