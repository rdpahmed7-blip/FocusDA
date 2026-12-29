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
import { formatAmount, formatNumber, formatPercent } from "../../utils/format.js";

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

function RegressionResult({ analysis }) {
  const { r2, rmse } = analysis.metrics.test_metrics;
  const unit = columnUnit(analysis.columns, analysis.label);
  const spec = useMemo(() => actualVsPredicted(analysis, unit), [analysis, unit]);
  return (
    <>
      <div className="two-columns">
        <StatCard
          large
          label="R-squared"
          value={formatNumber(r2)}
          note={`How much of the change in ${analysis.label} the model explains.`}
        />
        <StatCard
          large
          label="RMSE"
          value={formatAmount(rmse, unit)}
          note="The typical size of error."
        />
      </div>
      <ChartCard spec={spec} />
    </>
  );
}

function ClassificationResult({ analysis }) {
  const metrics = analysis.metrics.test_metrics;
  return (
    <>
      <div className="stat-grid">
        <StatCard
          large
          label="Accuracy"
          value={formatPercent(metrics.accuracy)}
          note="The share of correct predictions."
        />
        <StatCard
          large
          label="Precision"
          value={formatNumber(metrics.precision_macro)}
          note="How often a predicted class is right, averaged over the classes."
        />
        <StatCard
          large
          label="Recall"
          value={formatNumber(metrics.recall_macro)}
          note="How much of each class the model finds, averaged over the classes."
        />
      </div>
      <ConfusionMatrix labels={metrics.labels} counts={metrics.confusion_matrix} />
    </>
  );
}

const RESULTS = { regression: RegressionResult, classification: ClassificationResult };

function ResultsStep() {
  const { analysis } = useActiveAnalysis();
  const Result = RESULTS[analysis.task];
  const skipped = analysis.skipped_models ?? [];
  return (
    <div className="stack">
      {analysis.metrics.warnings.map((warning) => (
        <Banner key={warning} tone="warning" dismissible>
          {warning}
        </Banner>
      ))}
      <p>
        Predicting <strong>{analysis.label}</strong> with{" "}
        <strong>{MODEL_NAMES[analysis.model_name]}</strong>, the best of the models tested.
        {skipped.length > 0
          ? ` Not tested in the time available: ${skipped.map((name) => MODEL_NAMES[name]).join(", ")}.`
          : null}
      </p>
      <Result analysis={analysis} />
      <div>
        <ButtonLink to="/workspace/predictions">Make predictions</ButtonLink>
      </div>
    </div>
  );
}

export function ResultsPage() {
  return (
    <StepTemplate title="Results" manual="results" needs="isTrained">
      <ResultsStep />
    </StepTemplate>
  );
}
