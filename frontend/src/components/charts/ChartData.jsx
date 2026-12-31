import { useMemo } from "react";
import { DataTable } from "../ui/DataTable.jsx";
import { chartSummary, chartTable } from "./chartText.js";

/** The chart in words, and its numbers as a table. */
export function ChartData({ spec, className = "" }) {
  const summary = useMemo(() => chartSummary(spec), [spec]);
  const data = useMemo(() => chartTable(spec), [spec]);
  return (
    <>
      <p className="helper-text">{summary}</p>
      <details className={`chart-data ${className}`}>
        <summary>View data as a table</summary>
        <DataTable caption={spec.title} columns={data.columns} rows={data.rows} />
        {data.total > data.rows.length ? (
          <p className="helper-text">
            First {data.rows.length} of {data.total.toLocaleString("en-US")} rows.
          </p>
        ) : null}
      </details>
    </>
  );
}
