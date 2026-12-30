import { useEffect, useMemo, useState } from "react";
import { ChartCard } from "../../components/charts/ChartCard.jsx";
import { ChartOptions } from "../../components/charts/ChartOptions.jsx";
import { valueFormat } from "../../components/charts/chartSpec.js";
import { chartFullName, chartTypeName } from "../../components/charts/chartText.js";
import { ExportButtons } from "../../components/charts/ExportButtons.jsx";
import { Button, ButtonLink } from "../../components/ui/Button.jsx";
import { Drawer } from "../../components/ui/Drawer.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { Menu } from "../../components/ui/Menu.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { Tabs } from "../../components/ui/Tabs.jsx";
import { AttributePanel } from "../../components/workspace/AttributePanel.jsx";
import { AxisSlots } from "../../components/workspace/AxisSlots.jsx";
import { messages } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";
import { axesOf, columnsAfterDrop } from "../../utils/chartAxes.js";

const MAX_SELECTED = 2;
const DEFAULT_GRANULARITY = "month";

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

/** The views of an analysis, kept while the page is open, and the one on screen. */
function useViews() {
  const { analysis, updateAnalysis } = useActiveAnalysis();
  const [first] = useState(() => savedView(analysis));
  const { views = [first], current = 0 } = analysis.dashboard ?? {};

  const store = (nextViews, nextCurrent) =>
    updateAnalysis(analysis.id, {
      dashboard: { views: nextViews, current: nextCurrent },
      chart_options: nextViews[nextCurrent],
    });

  return {
    views,
    current,
    view: views[current],
    open: (index) => store(views, index),
    add: () => store([...views, newView(analysis.columns, [])], views.length),
    change: (view) => store(views.with(current, view), current),
  };
}

/** Ask the server for the chart of a view; an answer to an older view is dropped. */
function useChart(analysisId, view) {
  const request = useApi();
  const [state, setState] = useState({ chart: null, error: null, view: null });
  const isEmpty = view.columns.length === 0;

  useEffect(() => {
    if (isEmpty) return undefined;
    let current = true;
    request(`/analyses/${analysisId}/chart`, { method: "POST", body: view })
      .then((chart) => current && setState({ chart, error: null, view }))
      .catch((error) => current && setState({ chart: null, error, view }));
    return () => {
      current = false;
    };
  }, [request, analysisId, view, isEmpty]);

  if (isEmpty) return { chart: null, error: null, loading: false };
  return { ...state, loading: state.view !== view };
}

function ChartActions({ chart, onType, onNewView }) {
  const { error, run } = useAction();
  return (
    <>
      <div className="chart-actions">
        <Menu label="Change chart" disabled={!chart}>
          {chart?.allowed_types.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={type === chart.spec.type}
              onClick={() => onType(type)}
            >
              {chartTypeName(type)}
            </button>
          ))}
        </Menu>
        <ExportButtons spec={chart?.spec} run={run} />
        <Button variant="secondary" onClick={onNewView}>
          <Icon name="plus" />
          New view
        </Button>
      </div>
      <ErrorBanner error={error} />
    </>
  );
}

function RecommendedBadge({ chart }) {
  if (chart.spec.type !== chart.recommended_type) return null;
  return (
    <span className="chip chip-mint">Recommended: {chartFullName(chart.spec.type)}</span>
  );
}

function DashboardStep() {
  const { analysis } = useActiveAnalysis();
  const { views, current, view, open, add, change } = useViews();
  const [panelOpen, setPanelOpen] = useState(false);
  const { chart, error, loading } = useChart(analysis.id, view);
  const slow = useSlowWait(loading);

  const columns = useMemo(
    () => analysis.columns.filter(({ type }) => type !== "free_text"),
    [analysis.columns]
  );
  const typeOf = (name) => columns.find((column) => column.name === name)?.type;
  const hasDate = view.columns.some((name) => typeOf(name) === "date");

  const select = (selected) => change(newView(columns, selected));
  const setOptions = (changes) =>
    change({ ...view, options: { ...view.options, ...changes } });
  const toggle = (name) =>
    select(
      view.columns.includes(name)
        ? view.columns.filter((column) => column !== name)
        : [...view.columns, name].slice(-MAX_SELECTED)
    );
  const drop = (axis, name) => {
    // Text dragged from elsewhere on the page is not an attribute.
    if (typeOf(name)) select(columnsAfterDrop(view.columns, typeOf, axis, name));
  };

  const panel = (
    <AttributePanel
      columns={columns}
      selected={view.columns}
      onToggle={toggle}
      granularity={hasDate ? (view.options.granularity ?? DEFAULT_GRANULARITY) : null}
      onGroup={(granularity) => setOptions({ granularity })}
    />
  );
  const slots = <AxisSlots axes={axesOf(view.columns, typeOf)} onDrop={drop} />;

  return (
    <div className="dashboard">
      <aside className="attribute-panel" aria-label="Attributes">
        <h2>Attributes</h2>
        {panel}
      </aside>
      <div className="dashboard-main">
        <div className="attribute-toggle">
          <Button variant="secondary" onClick={() => setPanelOpen(true)}>
            <Icon name="sliders" />
            Attributes
          </Button>
        </div>
        <Drawer open={panelOpen} label="Attributes" side="left" onClose={() => setPanelOpen(false)}>
          {panel}
        </Drawer>
        <ChartActions
          chart={chart}
          onType={(type) => change({ ...view, type })}
          onNewView={add}
        />
        <Tabs
          label="Views"
          tabs={views.map((_, index) => ({ id: index, label: `View ${index + 1}` }))}
          current={current}
          onChange={open}
        >
          <div className="stack">
            <ErrorBanner error={error} />
            {slow ? <Spinner label="Drawing your chart." /> : null}
            {chart ? (
              <>
                <ChartCard
                  spec={chart.spec}
                  badge={<RecommendedBadge chart={chart} />}
                  canExport={false}
                >
                  {slots}
                </ChartCard>
                <ChartOptions
                  spec={chart.spec}
                  options={{ ...chart.spec.options, ...view.options }}
                  hasDate={hasDate}
                  onChange={setOptions}
                />
              </>
            ) : (
              <section className="card">
                {slots}
                {view.columns.length === 0 ? (
                  <p className="canvas-empty">{messages.empty_states.dashboard}</p>
                ) : null}
              </section>
            )}
            <div>
              <ButtonLink to="/workspace/predict">Continue to prediction</ButtonLink>
            </div>
          </div>
        </Tabs>
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <StepTemplate title="Dashboard" needs="hasData">
      <DashboardStep />
    </StepTemplate>
  );
}
