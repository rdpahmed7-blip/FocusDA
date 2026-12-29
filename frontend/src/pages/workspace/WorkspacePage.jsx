import { useState } from "react";
import { makeIdempotencyKey } from "../../api/client.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { TypeChip } from "../../components/ui/TypeChip.jsx";
import { UploadBox } from "../../components/workspace/UploadBox.jsx";
import { messages } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { useSlowWait } from "../../hooks/useSlowWait.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";
import { fillText, formatNumber, formatTimeLeft } from "../../utils/format.js";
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

/** Gold banner once a free user has used the analysis of the last 24 hours. */
function LimitBanner() {
  const { me } = useAuth();
  const { analyses_used: used, analyses_limit: limit, next_analysis_at: next } = me.usage;
  const timeLeft = next && formatTimeLeft(next);
  if (me.plan !== "free" || used < limit || !timeLeft) return null;
  return (
    <Banner
      tone="warning"
      fix={
        <ButtonLink to="/plan" variant="gold">
          Upgrade to Premium
        </ButtonLink>
      }
    >
      {fillText(messages.status.FREE_LIMIT_REACHED, { time_left: timeLeft })}
    </Banner>
  );
}

function CleaningReport({ report }) {
  return (
    <section className="card">
      <h2>Cleaning report</h2>
      <div className="stat-grid">
        {CLEANING_COUNTS.map(([key, label]) => (
          <StatCard key={key} label={label} value={formatNumber(report[key])} />
        ))}
      </div>
      <ButtonLink to="/workspace/dashboard">Continue to dashboard</ButtonLink>
    </section>
  );
}

function UploadStep() {
  const { session, refreshMe } = useAuth();
  const { analysis, addAnalysis } = useActiveAnalysis();
  const request = useApi();
  const { running, error, setError, run } = useAction();
  const [file, setFile] = useState(analysis?.file ?? null);
  const slow = useSlowWait(running);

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
      <ErrorBanner error={error} />
      <div className="two-columns">
        <div>
          <UploadBox file={file} busy={running} onFile={upload} />
          {slow ? <Spinner label="Uploading and cleaning your file." /> : null}
          <p className="helper-text">Your uploaded file is not stored.</p>
        </div>
        <section className="card">
          <h2>Detected attributes</h2>
          <DataTable
            caption="Detected attributes"
            columns={ATTRIBUTE_COLUMNS}
            rows={analysis?.columns ?? []}
            rowKey={({ name }) => name}
            empty={messages.empty_states.workspace}
          />
        </section>
      </div>
      {analysis ? <CleaningReport report={analysis.cleaning_report} /> : null}
    </div>
  );
}

export function WorkspacePage() {
  return (
    <StepTemplate title="Upload & clean" manual="upload-and-clean">
      <UploadStep />
    </StepTemplate>
  );
}
