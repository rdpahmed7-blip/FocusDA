import { useMemo, useState } from "react";
import { usePrediction } from "../../hooks/usePrediction.js";
import { formatAmount } from "../../utils/format.js";
import { emptyInputs, inputValues } from "../../utils/predictions.js";
import { ChartCard } from "../charts/ChartCard.jsx";
import { localSpec } from "../charts/chartSpec.js";
import { Button } from "../ui/Button.jsx";
import { ErrorBanner } from "../ui/ErrorBanner.jsx";
import { Icon } from "../ui/Icon.jsx";
import { FormulaBar } from "./FormulaBar.jsx";
import { LookupUpload } from "./LookupUpload.jsx";
import { PredictionInputs } from "./PredictionInputs.jsx";
import { PredictionResult } from "./PredictionResult.jsx";
import { PredictionWait } from "./PredictionWait.jsx";

const MIN_SCENARIOS = 2;

const scenarioLetter = (index) => String.fromCharCode(65 + index);

/** "B is Rs. 35,500 higher (+7.4%).", compared with scenario A */
function differenceText(value, base, letter, unit) {
  const change = value - base;
  if (change === 0) return `${letter} is the same as A.`;
  const amount = formatAmount(Math.abs(change), unit);
  const direction = change > 0 ? "higher" : "lower";
  if (base === 0) return `${letter} is ${amount} ${direction}.`;
  const percent = (change / Math.abs(base)) * 100;
  return `${letter} is ${amount} ${direction} (${percent > 0 ? "+" : ""}${percent.toFixed(1)}%).`;
}

function ScenarioChart({ values, label, unit }) {
  const spec = useMemo(
    () =>
      localSpec({
        type: "column",
        title: `Predicted ${label}`,
        xTitle: "Scenario",
        yTitle: label,
        unit,
        trace: {
          labels: values.map((_, index) => `Scenario ${scenarioLetter(index)}`),
          values,
        },
      }),
    [values, label, unit]
  );
  return <ChartCard spec={spec} />;
}

function Comparison({ predictions, analysis, unit }) {
  const values = useMemo(() => predictions.map(({ prediction }) => prediction), [predictions]);
  const [base, ...others] = values;
  return (
    <section className="stack content-enter" aria-label="Comparison result">
      {predictions.map((result, index) => (
        <PredictionResult
          key={index}
          title={`Scenario ${scenarioLetter(index)}`}
          result={result}
          unit={unit}
        />
      ))}
      {analysis.task === "regression" ? (
        <>
          {others.map((value, index) => (
            <p key={index} className="difference">
              {differenceText(value, base, scenarioLetter(index + 1), unit)}
            </p>
          ))}
          <ScenarioChart values={values} label={analysis.label} unit={unit} />
        </>
      ) : null}
    </section>
  );
}

export function WhatIfTab({ analysis, unit, onPredicted }) {
  const { id, columns, inputs } = analysis;
  const [scenarios, setScenarios] = useState(() => Array(MIN_SCENARIOS).fill(emptyInputs(inputs)));
  const [formula, setFormula] = useState({ target: inputs[0], text: "" });
  const { running, paused, error, result, send, retry } = usePrediction(
    id,
    "predict/what-if",
    onPredicted
  );
  const expression = formula.text.trim();
  const computed = expression ? formula.target : undefined;

  const handleSubmit = (event) => {
    event.preventDefault();
    send({
      body: {
        scenarios: scenarios.map((values) => inputValues(values, columns, computed)),
        formulas: expression ? { [formula.target]: expression } : {},
      },
    });
  };

  const replaceScenario = (position, values) =>
    setScenarios(scenarios.map((item, index) => (index === position ? values : item)));

  return (
    <div className={result || running ? "result-columns" : undefined}>
      <form className="stack" onSubmit={handleSubmit}>
        <div className="scenario-grid">
          {scenarios.map((values, index) => (
            <fieldset key={index} className="card">
              <legend>Scenario {scenarioLetter(index)}</legend>
              <PredictionInputs
                values={values}
                columns={columns}
                computed={computed}
                onChange={(next) => replaceScenario(index, next)}
              />
              {scenarios.length > MIN_SCENARIOS ? (
                <Button
                  variant="secondary"
                  onClick={() => setScenarios(scenarios.filter((_, item) => item !== index))}
                >
                  Remove scenario {scenarioLetter(index)}
                </Button>
              ) : null}
            </fieldset>
          ))}
        </div>
        <details className="card">
          <summary>Set an input with a formula (optional)</summary>
          <FormulaBar analysisId={id} inputs={inputs} formula={formula} onChange={setFormula} />
          <LookupUpload analysisId={id} />
        </details>
        <div className="button-row">
          <Button type="submit" loading={running} disabled={paused}>
            Compare
          </Button>
          <Button
            variant="secondary"
            // Scenarios are named with one letter each.
            disabled={scenarios.length === 26}
            onClick={() => setScenarios([...scenarios, scenarios.at(-1)])}
          >
            <Icon name="plus" />
            Add scenario
          </Button>
        </div>
        <ErrorBanner error={error} />
      </form>
      {running ? <PredictionWait onRetry={retry} /> : null}
      {result ? (
        <Comparison predictions={result.predictions} analysis={analysis} unit={unit} />
      ) : null}
    </div>
  );
}
