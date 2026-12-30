import { useState } from "react";
import { makeIdempotencyKey } from "../../api/client.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { FileButton } from "../../components/ui/FileButton.jsx";
import { ProgressBar } from "../../components/ui/ProgressBar.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { TypeChip } from "../../components/ui/TypeChip.jsx";
import { LimitBanner } from "../../components/workspace/LimitBanner.jsx";
import { UploadBox } from "../../components/workspace/UploadBox.jsx";
import { messages } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";
import { uploadFileError } from "../../utils/validation.js";

const CLEANING_COUNTS = [
  ["duplicates_removed", "Duplicate rows removed"],
  ["missing_numbers_filled", "Missing numbers filled (median)"],
  ["missing_categories_filled", "Missing categories filled"],
  ["outliers_flagged", "Outliers flagged (IQR rule)"],
  ["dates_left_empty", "Dates left empty"],
];

const ATTRIBUTE_COLUMNS = [
  { key: "name", label: "Column" },
  { key: "type", label: "Type", render: ({ type }) => <TypeChip type={type} /> },
];

function UploadError({ error, onFile }) {
  if (!error) return null;
  return (
    <Banner
      tone="error"
      fix={
        <>
          <p>{error.fix}</p>
          <FileButton label="Choose another file" variant="secondary" onFile={onFile} />
        </>
      }
    >
      {error.message}
    </Banner>
  );
}

function DetectedAttributes({ columns, busy }) {
  return (
    <section className="card">
      <h2>Detected attributes</h2>
      {busy ? (
        <div aria-hidden="true">
          <div className="skeleton skeleton-row" />
          <div className="skeleton skeleton-row" />
          <div className="skeleton skeleton-row" />
        </div>
      ) : (
        <DataTable
          caption="Detected attributes"
          columns={ATTRIBUTE_COLUMNS}
          rows={columns}
          rowKey={({ name }) => name}
          empty={messages.empty_states.workspace}
        />
      )}
    </section>
  );
}

function CleaningReport({ report }) {
  return (
    <section className="stack content-enter">
      <h2>Cleaning report</h2>
      <div className="stat-grid">
        {CLEANING_COUNTS.map(([key, label]) => (
          <StatCard key={key} label={label} value={report[key]} />
        ))}
      </div>
      <div>
        <ButtonLink to="/workspace/dashboard">Continue to dashboard</ButtonLink>
      </div>
    </section>
  );
}

function UploadStep() {
  const { session, refreshMe } = useAuth();
  const { analysis, addAnalysis } = useActiveAnalysis();
  const request = useApi();
  const { running, error, setError, run } = useAction();
  const [file, setFile] = useState(analysis?.file ?? null);

  const upload = (chosen) => {
    setFile(chosen);
    const problem = uploadFileError(chosen);
    if (problem) {
      setError(problem);
      return;
    }
    run(async () => {
      const body = new FormData();
      body.append("file", chosen);
      const result = await request("/analyses", {
        method: "POST",
        headers: { "Idempotency-Key": makeIdempotencyKey("upload") },
        body,
      });
      await refreshMe(session).catch(() => null);
      addAnalysis({ ...result, file: { name: chosen.name, size: chosen.size } });
    });
  };

  return (
    <div className="stack">
      {analysis ? null : <LimitBanner />}
      <UploadError error={error} onFile={upload} />
      <div className="two-columns">
        <div>
          <UploadBox file={file} busy={running} onFile={upload} />
          {running ? <ProgressBar label="Uploading… Cleaning your data…" /> : null}
          <p className="helper-text">Your uploaded file is not stored.</p>
        </div>
        <DetectedAttributes columns={analysis?.columns ?? []} busy={running} />
      </div>
      {analysis && !running ? <CleaningReport report={analysis.cleaning_report} /> : null}
    </div>
  );
}

export function UploadPage() {
  return (
    <StepTemplate title="Upload & clean">
      <UploadStep />
    </StepTemplate>
  );
}
