import { lazy, Suspense, useMemo, useState } from "react";
import { useAction } from "../../hooks/useAction.js";
import { site } from "../../content/site.js";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { Dialog } from "../ui/Dialog.jsx";
import { ErrorBanner } from "../ui/ErrorBanner.jsx";
import { Menu } from "../ui/Menu.jsx";
import { Spinner } from "../ui/Spinner.jsx";
import { chartSummary, chartTable } from "./chartText.js";

const Plot = lazy(() => import("./Plot.jsx"));

function ExportMenu({ spec, onExport }) {
  const save = (name) =>
    onExport(async () => (await import("./exportChart.js"))[name](spec));
  return (
    <Menu label="Export">
      <button type="button" onClick={() => save("exportImage")}>
        Image (PNG)
      </button>
      <button type="button" onClick={() => save("exportPdf")}>
        PDF
      </button>
    </Menu>
  );
}

/** One chart with its title, export menu, text summary and data table. */
export function ChartCard({ spec, badge, axes }) {
  const [fullScreen, setFullScreen] = useState(false);
  const { error, run } = useAction();
  const summary = useMemo(() => chartSummary(spec), [spec]);
  const data = useMemo(() => chartTable(spec), [spec]);
  const plot = (
    <Suspense fallback={<Spinner label={site.states.loading} />}>
      <Plot spec={spec} summary={summary} />
    </Suspense>
  );

  return (
    <section className="card chart-card">
      <div className="chart-head">
        <div>
          <h2>{spec.title}</h2>
          {axes ? <p className="helper-text">{axes}</p> : null}
        </div>
        {badge}
        <ExportMenu spec={spec} onExport={run} />
      </div>
      <ErrorBanner error={error} />
      {plot}
      <Button variant="secondary" className="full-screen-button" onClick={() => setFullScreen(true)}>
        View full screen
      </Button>
      <p className="helper-text">{summary}</p>
      <details className="chart-data">
        <summary>View data as a table</summary>
        <DataTable caption={spec.title} columns={data.columns} rows={data.rows} />
        {data.total > data.rows.length ? (
          <p className="helper-text">
            First {data.rows.length} of {data.total.toLocaleString("en-US")} rows.
          </p>
        ) : null}
      </details>
      {fullScreen ? (
        <Dialog title={spec.title} full onClose={() => setFullScreen(false)}>
          {plot}
        </Dialog>
      ) : null}
    </section>
  );
}
