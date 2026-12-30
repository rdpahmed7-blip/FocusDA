import { useState } from "react";
import { usePrediction } from "../../hooks/usePrediction.js";
import { formatNumber } from "../../utils/format.js";
import { Banner } from "../ui/Banner.jsx";
import { ErrorBanner } from "../ui/ErrorBanner.jsx";
import { Field } from "../ui/Field.jsx";
import { FileButton } from "../ui/FileButton.jsx";

/** Upload a named table that formulas such as VLOOKUP can read. */
export function LookupUpload({ analysisId }) {
  const [name, setName] = useState("");
  const { running, paused, error, result, send } = usePrediction(analysisId, "lookup-tables");

  const upload = (file) => {
    const body = new FormData();
    body.append("name", name);
    body.append("file", file);
    send({ body });
  };

  return (
    <div className="lookup-upload">
      <Field
        label="Lookup table name"
        help="Letters, digits and underscores."
        value={name}
        spellCheck={false}
        onChange={(event) => setName(event.target.value)}
      />
      <ErrorBanner error={error} />
      {result ? (
        <Banner tone="success">
          {result.name} is ready ({formatNumber(result.row_count)} rows).
        </Banner>
      ) : null}
      <FileButton
        label="Upload lookup table"
        variant="secondary"
        loading={running}
        disabled={paused || !name.trim()}
        onFile={upload}
      />
    </div>
  );
}
