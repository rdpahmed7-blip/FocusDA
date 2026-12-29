import { useEffect, useMemo, useState } from "react";
import { ChartCard } from "../../components/charts/ChartCard.jsx";
import { ChartOptions } from "../../components/charts/ChartOptions.jsx";
import { valueFormat } from "../../components/charts/chartSpec.js";
import { chartFullName, chartTypeName } from "../../components/charts/chartText.js";
import { Button, ButtonLink } from "../../components/ui/Button.jsx";
import { Drawer } from "../../components/ui/Drawer.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { AttributeList } from "../../components/workspace/AttributeList.jsx";
import { useApi } from "../../hooks/useApi.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";

const MAX_SELECTED = 2;

/** Start with a trend when there is one to show, otherwise with a comparison. */
function firstSelection(columns) {
  const nameOf = (type) => columns.find((column) => column.type === type)?.name;
  const number = nameOf("number");
  const group = nameOf("date") ?? nameOf("category");
  return [number && group, number ?? nameOf("category")].filter(Boolean);
}

/** View of newly chosen attributes: recommended chart, and rupees for amounts in rupees. */
function newView(columns, selected) {
  const chosen = selected.map((name) => columns.find((column) => column.name === name));
  const measure = chosen.findLast(({ type }) => type === "number");
  return {
    columns: selected,
    type: null,
    options: { format: valueFormat(measure?.unit) },
  };
}

function savedView({ columns, chart_options: saved }) {
  return saved?.columns ? saved : newView(columns, firstSelection(columns));
}

/** Ask the server for the chart of a view; an answer to an older view is dropped. */
function useChart(analysisId, view) {
  const request = useApi();
  const [state, setState] = useState({ chart: null, error: null, view: null });

  useEffect(() => {
    if (view.columns.length === 0) return undefined;
    let current = true;
    request(`/analyses/${analysisId}/chart`, { method: "POST", body: view })
      .then((chart) => current && setState({ chart, error: null, view }))
      .catch((error) => current && setState({ chart: null, error, view }));
    return () => {
      current = false;
    };
  }, [request, analysisId, view]);

  return { ...state, loading: state.view !== view };
}

function axesText({ x_title: x, y_title: y }) {
  return [x && `X: ${x}`, y && `Y: ${y}`].filter(Boolean).join(" · ");
}

function ChartTypes({ chart, onSelect }) {
  return (
    <div className="chart-types" role="group" aria-label="Change chart">
      <span>Change chart:</span>
      {chart.allowed_types.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={type === chart.spec.type}
          onClick={() => onSelect(type)}
        >
          {chartTypeName(type)}
        </button>
      ))}
    </div>
  );
}

function SavedViews({ views, onOpen, onSave, canSave }) {
  return (
    <div className="saved-views">
      {views.map((item, index) => (
        <Button key={index} variant="secondary" onClick={() => onOpen(item.view)}>
          {item.title}
        </Button>
      ))}
      <Button variant="secondary" disabled={!canSave} onClick={onSave}>
        <Icon name="plus" />
        Save this view
      </Button>
    </div>
  );
}

function DashboardStep() {
  const { analysis, updateAnalysis } = useActiveAnalysis();
  const [view, setView] = useState(() => savedView(analysis));
  const [panelOpen, setPanelOpen] = useState(false);
  const { chart, error, loading } = useChart(analysis.id, view);
  const slow = useSlowWait(loading);

  const columns = useMemo(
    () => analysis.columns.filter(({ type }) => type !== "free_text"),
    [analysis.columns]
  );
  const hasDate = columns.some(
    ({ name, type }) => type === "date" && view.columns.includes(name)
  );
  const views = analysis.views ?? [];

  const show = (next) => {
    setView(next);
    updateAnalysis(analysis.id, { chart_options: next });
  };

  const toggleColumn = (name) => {
    const selected = view.columns.includes(name)
      ? view.columns.filter((column) => column !== name)
      : [...view.columns, name].slice(-MAX_SELECTED);
    show(newView(columns, selected));
  };

  const attributes = (
    <AttributeList columns={columns} selected={view.columns} onToggle={toggleColumn} />
  );

  return (
    <div className="dashboard">
      <aside className="card attribute-panel">
        <h2>Attributes</h2>
        {attributes}
      </aside>
      <div className="stack">
        <div className="attribute-toggle">
          <Button variant="secondary" onClick={() => setPanelOpen(true)}>
            <Icon name="sliders" />
            Attributes
          </Button>
        </div>
        <Drawer open={panelOpen} label="Attributes" side="left" onClose={() => setPanelOpen(false)}>
          {attributes}
        </Drawer>
        <SavedViews
          views={views}
          canSave={Boolean(chart)}
          onOpen={show}
          onSave={() =>
            updateAnalysis(analysis.id, { views: [...views, { title: chart.spec.title, view }] })
          }
        />
        {view.columns.length === 0 ? <p>Choose one or two attributes.</p> : null}
        <ErrorBanner error={error} />
        {slow ? <Spinner label="Drawing your chart." /> : null}
        {chart && view.columns.length > 0 ? (
          <>
            <ChartCard
              spec={chart.spec}
              axes={axesText(chart.spec)}
              badge={
                chart.spec.type === chart.recommended_type ? (
                  <span className="chip chip-mint">
                    Recommended: {chartFullName(chart.spec.type)}
                  </span>
                ) : null
              }
            />
            <ChartTypes chart={chart} onSelect={(type) => show({ ...view, type })} />
            <ChartOptions
              spec={chart.spec}
              options={{ ...chart.spec.options, ...view.options }}
              hasDate={hasDate}
              onChange={(changes) =>
                show({ ...view, options: { ...view.options, ...changes } })
              }
            />
          </>
        ) : null}
        <div>
          <ButtonLink to="/workspace/predict">Continue to prediction</ButtonLink>
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <StepTemplate title="Dashboard" manual="dashboard" needs="hasData">
      <DashboardStep />
    </StepTemplate>
  );
}
