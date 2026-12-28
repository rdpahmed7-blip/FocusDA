import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import plansConfig from "../../../../shared/config/plans.json";
import { apiRequest, makeIdempotencyKey } from "../../api/client.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";

const TYPE_LABELS = {
  number: "Number",
  category: "Category",
  date: "Date",
  free_text: "Not used",
};

export function WorkspacePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const { session, me, refreshMe } = useAuth();
  const { activeAnalysis, setActiveAnalysis } = useActiveAnalysis();

  const [selectedFile, setSelectedFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [waking, setWaking] = useState(false);
  const [error, setError] = useState(null);

  const retentionHours =
    me?.plan === "premium"
      ? plansConfig.plans.premium.retention_hours
      : plansConfig.plans.free.retention_hours;

  const handleFile = async (file) => {
    if (!file) return;
    setError(null);

    const ext = file.name.toLowerCase().split(".").pop();
    if (!["csv", "xlsx"].includes(ext)) {
      setError({
        message: messages.file_errors.WRONG_FORMAT.message,
        fix: messages.file_errors.WRONG_FORMAT.fix,
      });
      return;
    }

    const maxBytes = plansConfig.limits.max_upload_mb * 1024 * 1024;
    if (file.size > maxBytes) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setError({
        message: messages.file_errors.FILE_TOO_LARGE.message
          .replace("{size_mb}", sizeMb)
          .replace("{limit_mb}", String(plansConfig.limits.max_upload_mb)),
        fix: messages.file_errors.FILE_TOO_LARGE.fix,
      });
      return;
    }

    setSelectedFile(file);
    setUploading(true);
    setWaking(false);
    const wakeTimer = setTimeout(() => setWaking(true), 1000);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await apiRequest("/api/v1/analyses", {
        method: "POST",
        accessToken: session?.access_token,
        headers: { "Idempotency-Key": makeIdempotencyKey("upload") },
        body: formData,
      });
      setActiveAnalysis(result);
      if (session) {
        await refreshMe(session);
      }
    } catch (err) {
      setError({
        message: err.message,
        fix: err.fix || "",
      });
    } finally {
      clearTimeout(wakeTimer);
      setUploading(false);
      setWaking(false);
    }
  };

  const columns = activeAnalysis?.columns || [];
  const report = activeAnalysis?.cleaning_report || null;

  return (
    <StepTemplate
      title="Upload & clean"
      subtitle={messages.empty_states.workspace}
    >
      <div className="workspace-upload-grid">
        <div
          className={`dropzone ${dragging ? "dropzone-active" : ""}`}
          role="region"
          aria-label="File upload"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <p className="dropzone-title">Drop your CSV or Excel file here</p>
          <p className="dropzone-hint">Maximum 10 MB and 50,000 rows</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            className="sr-only"
            aria-label="Choose CSV or Excel file"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? "Processing..." : "Browse files"}
          </button>
          {selectedFile ? (
            <p className="dropzone-file">
              Selected: <strong>{selectedFile.name}</strong> (
              {(selectedFile.size / 1024).toFixed(1)} KB)
            </p>
          ) : null}
        </div>

        <div className="attributes-panel">
          <h2 className="section-heading">Detected attributes</h2>
          {columns.length === 0 ? (
            <p className="muted-text">{messages.empty_states.workspace}</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Column</th>
                    <th>Type</th>
                  </tr>
                </thead>
                <tbody>
                  {columns.map((col) => (
                    <tr key={col.name}>
                      <td>{col.name}</td>
                      <td>
                        <span
                          className={`chip ${
                            col.type === "free_text" ? "chip-muted" : "chip-mint"
                          }`}
                        >
                          {TYPE_LABELS[col.type] || col.type}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {waking ? (
        <div className="banner banner-info" role="status">
          {messages.status.SERVER_WAKING_UP}
        </div>
      ) : null}

      {error ? (
        <div className="banner banner-error" role="alert">
          <strong>{error.message}</strong>
          {error.fix ? <div className="banner-fix">{error.fix}</div> : null}
        </div>
      ) : null}

      {report ? (
        <section className="cleaning-section" aria-label="Cleaning report">
          <h2 className="section-heading">Cleaning report</h2>
          <div className="cleaning-grid">
            <div className="stat-card">
              <span className="stat-label">Duplicate rows removed</span>
              <strong className="stat-value">{report.duplicates_removed ?? 0}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Missing numbers filled (median)</span>
              <strong className="stat-value">{report.numbers_filled ?? 0}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Missing categories filled</span>
              <strong className="stat-value">{report.categories_filled ?? 0}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Outliers flagged (IQR rule)</span>
              <strong className="stat-value">{report.outliers_flagged ?? 0}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Dates left empty</span>
              <strong className="stat-value">{report.dates_left_empty ?? 0}</strong>
            </div>
          </div>

          <div className="step-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate("/workspace/dashboard")}
            >
              Continue to dashboard
            </button>
          </div>
        </section>
      ) : null}

      <p className="retention-note">
        Your uploaded file is not stored. Your data will be deleted in {retentionHours} hours.
      </p>
    </StepTemplate>
  );
}
