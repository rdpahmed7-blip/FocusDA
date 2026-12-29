import { Link, useParams } from "react-router-dom";
import { useLoad } from "../../hooks/useApi.js";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatRecentDate } from "../../utils/format.js";
import { headlineText, TASK_NAMES } from "../../utils/reports.js";

export function HistoryReportPage() {
  const { reportId } = useParams();
  const source = useLoad(`/history/${reportId}`);
  return (
    <LoadedPage
      title={source.data?.label ?? "Saved report"}
      actions={<Link to="/history">Back to history</Link>}
      source={source}
    >
      {(report) => (
        <article className="card">
          <p className="helper-text">
            {formatRecentDate(report.created_at)} · {TASK_NAMES[report.task]} ·{" "}
            {headlineText(report.headline_metric)}
          </p>
          <pre className="report-text">{report.report_text}</pre>
        </article>
      )}
    </LoadedPage>
  );
}
