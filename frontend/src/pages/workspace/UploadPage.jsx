import { useRef, useState } from "react";
import { isConnectionError, makeIdempotencyKey } from "../../api/client.js";
import { Button, ButtonLink } from "../../components/ui/Button.jsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { FileError } from "../../components/ui/FileError.jsx";
import { LongWait } from "../../components/ui/LongWait.jsx";
import { ProgressBar } from "../../components/ui/ProgressBar.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { TypeChip } from "../../components/ui/TypeChip.jsx";
import { DailyLimitDialog, SecondAnalysisDialog } from "../../components/workspace/AnalysisDialogs.jsx";
import { LimitBanner, useNextAnalysisIn } from "../../components/workspace/LimitBanner.jsx";
import { UploadBox } from "../../components/workspace/UploadBox.jsx";
import { messages } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { useToast } from "../../state/toasts.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";
import { fillText, formatTimeLeft } from "../../utils/format.js";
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

function CancelUpload({ onCancel }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Cancel
      </Button>
      {asking ? (
        <ConfirmDialog
          copy={messages.dialogs.cancel_upload}
          onConfirm={onCancel}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </>
  );
}

function UploadProgress({ sent, onCancel, onRetry }) {
  // Once every byte has arrived the server is already cleaning, which cannot be called back.
  return sent < 1 ? (
    <ProgressBar
      label={fillText(messages.loading.uploading, { percent: Math.floor(sent * 100) })}
      value={sent}
    >
      <CancelUpload onCancel={onCancel} />
      <LongWait onRetry={onRetry} />
    </ProgressBar>
  ) : (
    <ProgressBar label={messages.loading.cleaning}>
      <LongWait onRetry={onRetry} />
    </ProgressBar>
  );
}

/** Send a file and add its analysis; the page can stop, repeat or check on the running upload. */
function useUpload() {
  const { session, refreshMe } = useAuth();
  const { analyses, addAnalysis } = useActiveAnalysis();
  const request = useApi();
  const showToast = useToast();
  const { running, paused, error, setError, run } = useAction();
  const [sent, setSent] = useState(0);
  const controller = useRef(null);

  const finish = async (analysis) => {
    await refreshMe(session).catch(() => null);
    addAnalysis(analysis);
    showToast(messages.toasts.file_uploaded);
  };

  /** Find an analysis whose answer got lost, so that its file is not sent and counted twice. */
  const findFinished = async () => {
    const rows = await request("/analyses/active");
    return rows.find(({ id }) => !analyses.some((known) => known.id === id));
  };

  const send = (file) =>
    run(async () => {
      setSent(0);
      controller.current = new AbortController();
      const body = new FormData();
      body.append("file", file);
      try {
        const { analysis_id: id, ...result } = await request("/analyses", {
          method: "POST",
          headers: { "Idempotency-Key": makeIdempotencyKey("upload") },
          body,
          signal: controller.current.signal,
          onProgress: setSent,
        });
        await finish({ ...result, id, file: { name: file.name, size: file.size } });
      } catch (failure) {
        if (!isConnectionError(failure)) throw failure;
        throw { ...messages.file_errors.UPLOAD_INTERRUPTED, retryLabel: "Retry upload" };
      }
    });

  const cancel = () => controller.current.abort();

  const retry = async (file) => {
    if (running && sent < 1) {
      cancel();
      send(file);
      return;
    }
    const finished = await findFinished().catch(() => null);
    if (finished) {
      cancel();
      setError(null);
      await finish(finished);
    } else if (!running) {
      send(file);
    }
  };

  return { running, paused, error, setError, sent, send, cancel, retry };
}

function UploadStep() {
  const { plan } = useAuth().me;
  const { analysis, analyses } = useActiveAnalysis();
  const { running, paused, error, setError, sent, send, cancel, retry } = useUpload();
  const [file, setFile] = useState(analysis?.file ?? null);
  const [question, setQuestion] = useState(null);
  const nextIn = useNextAnalysisIn();
  const closeQuestion = () => setQuestion(null);

  const choose = (chosen) => {
    setFile(chosen);
    const problem = uploadFileError(chosen);
    setError(problem);
    if (problem) return;
    if (nextIn && plan === "free") setQuestion("limit");
    else if (!nextIn && analyses.some(({ expires_at: end }) => formatTimeLeft(end))) {
      setQuestion("second");
    } else send(chosen);
  };

  return (
    <div className="stack">
      {analysis ? null : <LimitBanner />}
      <FileError
        error={error}
        disabled={running || paused}
        onFile={choose}
        onRetry={() => retry(file)}
      />
      <div className="two-columns">
        <div>
          <UploadBox file={file} busy={running} disabled={paused} onFile={choose} />
          {running ? (
            <UploadProgress sent={sent} onCancel={cancel} onRetry={() => retry(file)} />
          ) : null}
          <p className="helper-text">Your uploaded file is not stored.</p>
        </div>
        <DetectedAttributes columns={analysis?.columns ?? []} busy={running} />
      </div>
      {analysis && !running ? <CleaningReport report={analysis.cleaning_report} /> : null}
      {question === "limit" ? <DailyLimitDialog timeLeft={nextIn} onClose={closeQuestion} /> : null}
      {question === "second" ? (
        <SecondAnalysisDialog
          onStart={() => {
            closeQuestion();
            send(file);
          }}
          onClose={closeQuestion}
        />
      ) : null}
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
