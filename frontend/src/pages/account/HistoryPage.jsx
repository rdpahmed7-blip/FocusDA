import { Link } from "react-router-dom";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { messages } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatRecentDate } from "../../utils/format.js";
import { headlineText, TASK_NAMES } from "../../utils/reports.js";

const COLUMNS = [
  { key: "created_at", label: "Date", render: (row) => formatRecentDate(row.created_at) },
  { key: "label", label: "Label", render: (row) => <Link to={`/history/${row.id}`}>{row.label}</Link> },
  { key: "task", label: "Task", render: (row) => TASK_NAMES[row.task] },
  {
    key: "headline_metric",
    label: "Headline metric",
    render: (row) => headlineText(row.headline_metric),
  },
];

export function HistoryPage() {
  const source = useLoad("/history");

  if (source.error?.code === "HISTORY_PREMIUM_ONLY") {
    return (
      <AppPage title="History">
        <section className="card notice-card">
          <h2>{messages.ui.history_premium_only}</h2>
          <ButtonLink to="/plan" variant="gold">
            Upgrade to Premium
          </ButtonLink>
        </section>
      </AppPage>
    );
  }
  return (
    <LoadedPage title="History" source={source}>
      {(reports) => (
        <DataTable
          caption="Saved reports"
          columns={COLUMNS}
          rows={reports}
          rowKey={({ id }) => id}
          empty={messages.empty_states.history}
        />
      )}
    </LoadedPage>
  );
}
