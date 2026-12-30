import { useState } from "react";
import { plansConfig } from "../../content/site.js";
import { formatFileSize, formatNumber } from "../../utils/format.js";
import { FileButton } from "../ui/FileButton.jsx";
import { Icon } from "../ui/Icon.jsx";

const { max_upload_mb: maxMb, max_rows: maxRows } = plansConfig.limits;

/** Drop area with a Browse button for one CSV or Excel file. */
export function UploadBox({ file, busy, disabled = false, onFile }) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    const [dropped] = event.dataTransfer.files;
    if (dropped && !busy && !disabled) onFile(dropped);
  };

  return (
    <div
      className={`upload-box ${dragging ? "upload-box-active" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <Icon name="upload" size={32} />
      <p className="upload-title">Drop your CSV or Excel file here.</p>
      <p className="helper-text">
        Maximum {maxMb} MB and {formatNumber(maxRows)} rows.
      </p>
      <FileButton label="Browse files" loading={busy} disabled={disabled} onFile={onFile} />
      {file ? (
        <p>
          {file.name} ({formatFileSize(file.size)})
        </p>
      ) : null}
    </div>
  );
}
