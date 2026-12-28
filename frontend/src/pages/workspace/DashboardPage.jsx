import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import { apiRequest } from "../../api/client.js";
import { ChartCard } from "../../components/charts/ChartCard.jsx";
import { ChartOptions } from "../../components/charts/ChartOptions.jsx";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";

export function DashboardPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const { activeAnalysis, hasData } = useActiveAnalysis();

  const [selectedCols, setSelectedCols] = useState([]);
  const [chartType, setChartType] = useState(null);
  const [options, setOptions] = useState({
    format: "number",
    decimals: 2,
    sort: "none",
    legend_position: "top",
    labels: false,
    totals: false,
  });
  const [chartData, setChartData] = useState(null);
  const [savedViews, setSavedViews] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const columns = (activeAnalysis?.columns || []).filter((c) => c.type !== "free_text");

  const fetchChart = useCallback(
    async (cols, typeOverride, opts) => {
      if (!activeAnalysis?.id || cols.length === 0) return;
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest(`/api/v1/analyses/${activeAnalysis.id}/chart`, {
          method: "POST",
          accessToken: session?.access_token,
          body: {
            columns: cols,
            type: typeOverride || null,
            options: opts,
          },
        });
        setChartData(res);
        setChartType(res.spec?.type || res.recommended_type);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [activeAnalysis?.id, session?.access_token]
  );

  useEffect(() => {
    if (!hasData || columns.length === 0 || selectedCols.length > 0) return;
    const cat = columns.find((c) => c.type === "category");
    const num = columns.find((c) => c.type === "number");
    const initial = cat && num ? [cat.name, num.name] : [columns[0].name];
    setSelectedCols(initial);
    fetchChart(initial, null, options);
  }, [hasData, columns, selectedCols.length, fetchChart, options]);

  if (!hasData) {
    return (
      <StepTemplate title="Dashboard" subtitle={messages.ui.step_locked}>
        <div className="banner banner-warn" role="alert">
          {messages.ui.step_locked}.{" "}
          <Link to="/workspace">Go to Upload & clean</Link>
        </div>
      </StepTemplate>
    );
  }

  const toggleColumn = (colName) => {
    let next;
    if (selectedCols.includes(colName)) {
      next = selectedCols.filter((c) => c !== colName);
    } else if (selectedCols.length >= 2) {
      next = [selectedCols[1], colName];
    } else {
      next = [...selectedCols, colName];
    }
    setSelectedCols(next);
    if (next.length > 0) {
      fetchChart(next, null, options);
    }
  };

  const handleSaveView = () => {
    if (!chartData?.spec) return;
    setSavedViews((prev) => [
      ...prev,
      {
        id: `${Date.now()}`,
        label: chartData.spec.title || selectedCols.join(" vs "),
        cols: selectedCols,
        type: chartType,
        options,
      },
    ]);
  };

  return (
    <StepTemplate
      title="Dashboard"
      subtitle="Select 1 or 2 attributes to explore your data."
    >
      <div className="dashboard-toolbar">
        <button
          type="button"
          className="btn btn-secondary drawer-toggle"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen((v) => !v)}
        >
          {drawerOpen ? "Hide attributes" : "Attributes"}
        </button>

        {savedViews.length > 0 ? (
          <div className="view-tabs" role="tablist" aria-label="Saved chart views">
            {savedViews.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                className="btn btn-secondary"
                onClick={() => {
                  setSelectedCols(v.cols);
                  setOptions(v.options);
                  fetchChart(v.cols, v.type, v.options);
                }}
              >
                {v.label}
              </button>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          className="btn btn-secondary"
          disabled={!chartData?.spec}
          onClick={handleSaveView}
        >
          Save view tab
        </button>
      </div>

      <div className="dashboard-layout">
        <aside className={`attribute-drawer ${drawerOpen ? "attribute-drawer-open" : ""}`}>
          <h2 className="section-heading">Attributes</h2>
          <ul className="attribute-list">
            {columns.map((col) => {
              const active = selectedCols.includes(col.name);
              return (
                <li key={col.name}>
                  <button
                    type="button"
                    className={`attribute-btn ${active ? "attribute-btn-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => toggleColumn(col.name)}
                  >
                    <span>{col.name}</span>
                    <span className="chip chip-mint">{col.type}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="dashboard-main">
          {error ? (
            <div className="banner banner-error" role="alert">
              {error}
            </div>
          ) : null}

          {loading ? <p className="status-text">Building chart...</p> : null}

          {chartData?.spec ? (
            <>
              <ChartCard
                spec={chartData.spec}
                isRecommended={chartType === chartData.recommended_type}
              />
              <ChartOptions
                allowedTypes={chartData.allowed_types || []}
                options={{ ...options, type: chartType }}
                onTypeChange={(nextType) => fetchChart(selectedCols, nextType, options)}
                onOptionsChange={(nextOpts) => {
                  setOptions(nextOpts);
                  fetchChart(selectedCols, chartType, nextOpts);
                }}
              />
            </>
          ) : (
            <p className="muted-text">Select one or two columns to render a chart.</p>
          )}
        </div>
      </div>

      <div className="step-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate("/workspace/predict")}
        >
          Continue to prediction
        </button>
      </div>
    </StepTemplate>
  );
}
