import { useState } from "react";
import { messages } from "../../content/site.js";
import { useToast } from "../../state/toasts.jsx";
import { Button } from "../ui/Button.jsx";
import { ConfirmDialog } from "../ui/ConfirmDialog.jsx";
import { Spinner } from "../ui/Spinner.jsx";

const FORMATS = [
  { id: "exportImage", button: "Export image", label: "Image" },
  { id: "exportPdf", button: "Export PDF", label: "PDF" },
];

function ExportDialog({ spec, initialFormat, onClose }) {
  const showToast = useToast();
  const [format, setFormat] = useState(initialFormat);
  const [failed, setFailed] = useState(false);
  const copy = messages.dialogs.export_chart;

  const download = async () => {
    try {
      const exporters = await import("./exportChart.js");
      await exporters[format](spec);
    } catch {
      setFailed(true);
      throw new Error(messages.ui.export_failed);
    }
    showToast(messages.toasts.chart_exported);
    onClose();
  };

  return (
    <ConfirmDialog
      copy={failed ? { ...copy, confirm: "Try again" } : copy}
      onConfirm={download}
      onClose={onClose}
      busy={<Spinner label={messages.loading.exporting} />}
    >
      <fieldset className="format-choice">
        <legend className="sr-only">File type</legend>
        {FORMATS.map(({ id, label }) => (
          <label key={id} className="check-field">
            <input
              type="radio"
              name="format"
              checked={id === format}
              onChange={() => setFormat(id)}
            />
            {label}
          </label>
        ))}
      </fieldset>
    </ConfirmDialog>
  );
}

/** Buttons that open the export dialog with their own file type chosen. */
export function ExportButtons({ spec }) {
  const [format, setFormat] = useState(null);
  return (
    <>
      {FORMATS.map(({ id, button }) => (
        <Button key={id} variant="secondary" disabled={!spec} onClick={() => setFormat(id)}>
          {button}
        </Button>
      ))}
      {format ? (
        <ExportDialog spec={spec} initialFormat={format} onClose={() => setFormat(null)} />
      ) : null}
    </>
  );
}
