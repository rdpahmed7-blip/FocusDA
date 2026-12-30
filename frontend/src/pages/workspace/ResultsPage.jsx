import { useMemo } from "react";
import { ChartCard } from "../../components/charts/ChartCard.jsx";
import { localSpec } from "../../components/charts/chartSpec.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { ConfusionMatrix } from "../../components/workspace/ConfusionMatrix.jsx";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";
import { columnUnit } from "../../utils/columns.js";
import { formatAmount, formatPercent } from "../../utils/format.js";

const MODEL_NAMES = {
  linear: "Linear regression",
  logistic: "Logistic regression",
  tree: "Decision tree",
  knn: "K-nearest neighbours",
  forest: "Random forest",
};

function actualVsPredicted({ label, metrics }, unit) {
  const pairs = metrics.actual_vs_predicted;
  const actual = pairs.map(([value]) => value);
  const range = [Math.min(...actual), Math.max(...actual)];
  return localSpec({
    type: "scatter",
    title: "Actual vs predicted",
    xTitle: `Actual ${label}`,
    yTitle: `Predicted ${label}`,
    unit,
    trace: {
      x: actual,
      y: pairs.map(([, predicted]) => predicted),
      trendline: { x: range, y: range },
      trendline_name: "Perfect prediction",
    },
  });
}

function WhatItMeans({ analysis, children }) {
  const skipped = analysis.skipped_models ?? [];
  return (
    <section className="card">
      <h2>What it means</h2>
      <div className="stack-small">
        <p>
          Predicting <strong>{analysis.label}</strong> with{" "}
          <strong>{MODEL_NAMES[analysis.model_name]}</strong>, the best of the models tested.
          {skipped.length > 0
            ? ` Not tested in the time available: ${skipped.map((name) => MODEL_NAMES[name]).join(", ")}.`
            : null}
        </p>
        <p>{children}</p>
        <p>Check accuracy or R-squared before relying on predictions.</p>
      </div>
    </section>
  );
}

function RegressionResult({ analysis }) {
  const { r2, rmse } = analysis.metrics.test_metrics;
  const unit = columnUnit(analysis.columns, analysis.label);
  const spec = useMemo(() => actualVsPredicted(analysis, unit), [analysis, unit]);
  return (
    <>
      <div className="stat-grid">
        <StatCard label="R-squared" value={r2}>
          <p className="helper-text">
            How much of the change in {analysis.label} the model explains.
          </p>
        </StatCard>
        <StatCard label="RMSE" value={rmse} format={(value) => formatAmount(value, unit)}>
          <p className="helper-text">The typical size of error.</p>
        </StatCard>
      </div>
      <div className="result-columns">
        <ChartCard spec={spec} />
        <WhatItMeans analysis={analysis}>
          The closer the points are to the dashed line, the closer the predictions are to the actual
          values.
        </WhatItMeans>
      </div>
    </>
  );
}

function ClassificationResult({ analysis }) {
  const metrics = analysis.metrics.test_metrics;
  return (
    <>
      <div className="stat-grid">
        <StatCard label="Accuracy" value={metrics.accuracy} format={formatPercent}>
          <p className="helper-text">The share of correct predictions.</p>
        </StatCard>
        <StatCard label="Precision" value={metrics.precision_macro}>
          <p className="helper-text">
            How often a predicted class is right, averaged over the classes.
          </p>
        </StatCard>
        <StatCard label="Recall" value={metrics.recall_macro}>
          <p className="helper-text">
            How much of each class the model finds, averaged over the classes.
          </p>
        </StatCard>
      </div>
      <div className="result-columns">
        <ConfusionMatrix labels={metrics.labels} counts={metrics.confusion_matrix} />
        <WhatItMeans analysis={analysis}>
          Each row of the matrix is the actual class and each column the predicted one.
        </WhatItMeans>
      </div>
    </>
  );
}

const RESULTS = { regression: RegressionResult, classification: ClassificationResult };

function ResultsStep() {
  const { analysis } = useActiveAnalysis();
  const Result = RESULTS[analysis.task];
  return (
    <div className="stack">
      {analysis.metrics.warnings.map((warning) => (
        <Banner key={warning} tone="warning" dismissible>
          {warning}
        </Banner>
      ))}
      <Result analysis={analysis} />
      <div>
        <ButtonLink to="/workspace/predictions">Make predictions</ButtonLink>
      </div>
    </div>
  );
}

export function ResultsPage() {
  return (
    <StepTemplate title="Results" needs="isTrained">
      <ResultsStep />
    </StepTemplate>
  );
}
