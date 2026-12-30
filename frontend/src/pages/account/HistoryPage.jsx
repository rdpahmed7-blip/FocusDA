import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Drawer } from "../../components/ui/Drawer.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { messages } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatRecentDate } from "../../utils/format.js";
import { filterReports, headlineText, TASK_NAMES } from "../../utils/reports.js";

const PATH = "/history";

const COLUMNS = [
  { key: "created_at", label: "Date", render: (row) => formatRecentDate(row.created_at) },
  { key: "label", label: "Label", render: (row) => <Link to={`${PATH}/${row.id}`}>{row.label}</Link> },
  { key: "task", label: "Task type", render: (row) => TASK_NAMES[row.task] },
  {
    key: "headline_metric",
    label: "Headline metric",
    render: (row) => headlineText(row.headline_metric),
  },
];

const FILTERS = [
  { name: "search", label: "Search", type: "search" },
  { name: "from", label: "From", type: "date" },
  { name: "to", label: "To", type: "date" },
];

function SavedReport({ report }) {
  return (
    <div className="stack-small">
      <p className="helper-text">
        {formatRecentDate(report.created_at)} · {report.label} · {TASK_NAMES[report.task]} ·{" "}
        {headlineText(report.headline_metric)}
      </p>
      <pre className="report-text">{report.report_text}</pre>
      <p className="note-box">Charts, data and models are not stored.</p>
    </div>
  );
}

function ReportList({ reports }) {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ search: "", from: "", to: "" });
  const opened = reports.find(({ id }) => id === reportId);

  if (reports.length === 0) {
    return (
      <section className="card notice-card">
        <p>{messages.empty_states.history}</p>
        <ButtonLink to="/workspace">New analysis</ButtonLink>
      </section>
    );
  }
  return (
    <>
      <div className="filter-row">
        {FILTERS.map(({ name, ...field }) => (
          <Field
            key={name}
            {...field}
            value={filters[name]}
            onChange={(event) => setFilters({ ...filters, [name]: event.target.value })}
          />
        ))}
      </div>
      <DataTable
        caption="Saved reports"
        columns={COLUMNS}
        rows={filterReports(reports, filters)}
        rowKey={({ id }) => id}
        rowClass={({ id }) => (id === reportId ? "row-selected" : undefined)}
        empty="No saved report matches."
      />
      <Drawer
        open={Boolean(opened)}
        label="Saved report"
        wide
        onClose={() => navigate(PATH, { replace: true })}
      >
        {opened ? <SavedReport report={opened} /> : null}
      </Drawer>
    </>
  );
}

function PremiumNotice() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <ConfirmDialog
      copy={messages.dialogs.premium_history}
      tone="gold"
      onConfirm={() => navigate("/plan")}
      onClose={() => setOpen(false)}
    />
  );
}

export function HistoryPage() {
  const source = useLoad("/history");

  if (source.error?.code === "HISTORY_PREMIUM_ONLY") {
    return (
      <AppPage title="History">
        <section className="card card-gold notice-card">
          <h2>{messages.ui.history_premium_only}</h2>
          <ButtonLink to="/plan" variant="gold">
            Upgrade
          </ButtonLink>
        </section>
        <PremiumNotice />
      </AppPage>
    );
  }
  return (
    <LoadedPage title="History" source={source} table>
      {(reports) => <ReportList reports={reports} />}
    </LoadedPage>
  );
}
