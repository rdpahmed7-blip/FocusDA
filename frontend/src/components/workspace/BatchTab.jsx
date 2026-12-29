import { useMemo } from "react";
import { usePrediction } from "../../hooks/usePrediction.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { parseCsv } from "../../utils/csv.js";
import { formatAmount, formatNumber } from "../../utils/format.js";
import { DataTable } from "../ui/DataTable.jsx";
import { ErrorBanner } from "../ui/ErrorBanner.jsx";
import { FileButton } from "../ui/FileButton.jsx";
import { Spinner } from "../ui/Spinner.jsx";

// Thousands of table rows would make the page slow to scroll.
const MAX_ROWS = 500;

function batchTable(csv, { label, task }, unit) {
  const { headers, rows } = parseCsv(csv);
  const special = {
    prediction: {
      label: `Predicted ${label}`,
      render: ({ prediction }) =>
        task === "regression" ? formatAmount(prediction, unit) : prediction,
    },
    range_label: { label: "Range" },
  };
  return { rows, columns: headers.map((key) => ({ key, label: key, ...special[key] })) };
}

export function BatchTab({ analysis, unit }) {
  const { running, error, result, send } = usePrediction(analysis.id, "predict/batch");
  const slow = useSlowWait(running);
  const table = useMemo(
    () => (result === null ? null : batchTable(result, analysis, unit)),
    [result, analysis, unit]
  );

  const upload = (file) => {
    const body = new FormData();
    body.append("file", file);
    send({ body, responseType: "text" });
  };

  return (
    <div className="stack">
      <section className="card">
        <p>
          Upload a file with the same input columns: <strong>{analysis.inputs.join(", ")}</strong>.
          Date columns are ignored and the file is not stored.
        </p>
        <FileButton label="Choose file" loading={running} onFile={upload} />
        {slow ? <Spinner label="Predicting every row of your file." /> : null}
      </section>
      <ErrorBanner error={error} />
      {table ? (
        <>
          <p role="status">
            {formatNumber(table.rows.length)} rows predicted.
            {table.rows.length > MAX_ROWS ? ` The first ${MAX_ROWS} are shown.` : null}
          </p>
          <DataTable
            caption="Batch predictions"
            columns={table.columns}
            rows={table.rows.slice(0, MAX_ROWS)}
          />
        </>
      ) : null}
    </div>
  );
}
