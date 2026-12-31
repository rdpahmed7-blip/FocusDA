import { useMemo, useState } from "react";
import { usePrediction } from "../../hooks/usePrediction.js";
import { parseCsv } from "../../utils/csv.js";
import { formatAmount, formatNumber } from "../../utils/format.js";
import { DataTable } from "../ui/DataTable.jsx";
import { FileError } from "../ui/FileError.jsx";
import { PredictionWait } from "./PredictionWait.jsx";
import { UploadBox } from "./UploadBox.jsx";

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

export function BatchTab({ analysis, unit, onPredicted }) {
  const { running, paused, error, result, send, retry } = usePrediction(
    analysis.id,
    "predict/batch",
    onPredicted
  );
  const [file, setFile] = useState(null);
  const table = useMemo(
    () => (result === null ? null : batchTable(result, analysis, unit)),
    [result, analysis, unit]
  );

  const upload = (chosen) => {
    setFile(chosen);
    const body = new FormData();
    body.append("file", chosen);
    send({ body, responseType: "text" });
  };

  return (
    <div className="stack">
      <section>
        <p className="batch-intro">
          Upload a file with the same input columns: <strong>{analysis.inputs.join(", ")}</strong>.
          Your file is not stored.
        </p>
        <UploadBox file={file} busy={running} disabled={paused} onFile={upload} />
      </section>
      <FileError
        error={error}
        disabled={running || paused}
        onFile={upload}
        onRetry={() => upload(file)}
      />
      {running ? <PredictionWait onRetry={retry} /> : null}
      {table ? (
        <>
          <p role="status">{formatNumber(table.rows.length)} rows predicted.</p>
          <DataTable caption="Batch predictions" columns={table.columns} rows={table.rows} />
        </>
      ) : null}
    </div>
  );
}
