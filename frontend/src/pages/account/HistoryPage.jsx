import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, ButtonLink } from "../../components/ui/Button.jsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Drawer } from "../../components/ui/Drawer.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { WaitingIllustration } from "../../components/visuals/Illustrations.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { messages, site } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatRecentDate } from "../../utils/format.js";
import { filterReports, headlineText, TASK_NAMES } from "../../utils/reports.js";

const PATH = "/history";
const INTRO = { title: "History", icon: "clock", text: "Read your saved reports." };
const NO_FILTERS = { search: "", from: "", to: "" };
const PREMIUM_CARD = site.pricing.cards.find(({ premium }) => premium);

function TaskChip({ task }) {
  return (
    <span className={`chip ${task === "regression" ? "chip-mint" : "chip-gold"}`}>
      {TASK_NAMES[task]}
    </span>
  );
}

const COLUMNS = [
  { key: "created_at", label: "Date", render: (row) => formatRecentDate(row.created_at) },
  { key: "label", label: "Label", render: (row) => <Link to={`${PATH}/${row.id}`}>{row.label}</Link> },
  { key: "task", label: "Task type", render: (row) => <TaskChip task={row.task} /> },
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
      <div className="report-head">
        <h3>{report.label}</h3>
        <TaskChip task={report.task} />
        <p className="report-metric">{headlineText(report.headline_metric)}</p>
        <p className="helper-text">{formatRecentDate(report.created_at)}</p>
      </div>
      <pre className="report-text">{report.report_text}</pre>
      <p className="note-box">Charts, data and models are not stored.</p>
    </div>
  );
}

function ReportList({ reports }) {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [filters, setFilters] = useState(NO_FILTERS);
  const opened = reports.find(({ id }) => id === reportId);

  if (reports.length === 0) {
    return (
      <section className="card notice-card">
        <Reveal className="notice-visual">
          <WaitingIllustration />
        </Reveal>
        <p>{messages.empty_states.history}</p>
        <ButtonLink to="/workspace">New analysis</ButtonLink>
      </section>
    );
  }
  const found = filterReports(reports, filters);
  const count = (task) => reports.filter((report) => report.task === task).length;
  return (
    <div className="stack">
      <Reveal className="stat-grid report-counts">
        <StatCard label="Saved reports" value={reports.length} />
        <StatCard label={TASK_NAMES.regression} value={count("regression")} />
        <StatCard label={TASK_NAMES.classification} value={count("classification")} />
      </Reveal>
      <div className="card filter-row filter-card">
        {FILTERS.map(({ name, ...field }) => (
          <Field
            key={name}
            {...field}
            value={filters[name]}
            onChange={(event) => setFilters({ ...filters, [name]: event.target.value })}
          />
        ))}
        <p role="status">
          {found.length} of {reports.length} shown
        </p>
        {Object.values(filters).some(Boolean) ? (
          <Button variant="secondary" onClick={() => setFilters(NO_FILTERS)}>
            Clear filters
          </Button>
        ) : null}
      </div>
      <DataTable
        caption="Saved reports"
        columns={COLUMNS}
        rows={found}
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
    </div>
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
      <AppPage {...INTRO}>
        <section className="card card-gold premium-offer">
          <div className="premium-offer-text">
            <h2>{messages.ui.history_premium_only}</h2>
            <ul className="check-list">
              {PREMIUM_CARD.items.map((item) => (
                <li key={item}>
                  <Icon name="check" />
                  {item}
                </li>
              ))}
            </ul>
            <ButtonLink to="/plan" variant="gold">
              Upgrade
            </ButtonLink>
          </div>
          <Reveal>
            <WaitingIllustration />
          </Reveal>
        </section>
        <PremiumNotice />
      </AppPage>
    );
  }
  return (
    <LoadedPage {...INTRO} source={source} table>
      {(reports) => <ReportList reports={reports} />}
    </LoadedPage>
  );
}
