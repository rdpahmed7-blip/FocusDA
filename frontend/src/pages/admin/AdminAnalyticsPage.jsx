import { useMemo, useRef, useState } from "react";
import { ChartCard } from "../../components/charts/ChartCard.jsx";
import { localSpec } from "../../components/charts/chartSpec.js";
import { Button } from "../../components/ui/Button.jsx";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { SegmentedControl } from "../../components/ui/SegmentedControl.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { messages } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { monthlyColumns, shareDonut } from "../../utils/adminCharts.js";
import { ordinaryUsers } from "../../utils/accounts.js";

const PERIODS = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "30 days" },
  { value: "12m", label: "12 months" },
];

const TILES = [
  ["total_users", "Total users", "users"],
  ["premium_users", "Paid users", "trend"],
  ["active_users", "Active users", "user"],
  ["analyses", "Analyses", "chart"],
];

function analysesPerDay(days) {
  return localSpec({
    type: "line",
    title: "Analyses per day",
    xTitle: "Day",
    yTitle: "Analyses",
    trace: { x: days.map(({ day }) => day), y: days.map(({ count }) => count) },
  });
}

/** "2026-12" for a moment in December 2026, as the server names its months. */
function monthOf(moment) {
  const date = new Date(moment);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function newUsersByMonth(users, months) {
  const joined = users.map(({ created_at: moment }) => monthOf(moment));
  return monthlyColumns({
    title: "New users by month",
    yTitle: "New users",
    rows: months.map(({ month }) => [month, joined.filter((other) => other === month).length]),
  });
}

function Figures({ data, users, onChangeDates }) {
  const specs = useMemo(
    () => ({
      days: analysesPerDay(data.analyses_per_day),
      joined: newUsersByMonth(users, data.monthly_revenue),
      plans: shareDonut({
        title: "Free and paid users",
        xTitle: "Plan",
        yTitle: "Users",
        parts: { Free: data.total_users - data.premium_users, Premium: data.premium_users },
      }),
    }),
    [data, users]
  );
  const suspended = users.filter(({ status }) => status === "suspended").length;
  return (
    <div className="stack">
      <Reveal className="stat-grid stat-grid-five">
        {TILES.map(([key, label, icon]) => (
          <StatCard key={key} icon={icon} label={label} value={data[key]} />
        ))}
        <StatCard icon="lock" label="Suspended users" value={suspended} />
      </Reveal>
      <div className="two-columns">
        <ChartCard spec={specs.joined} />
        <ChartCard spec={specs.plans} />
      </div>
      {data.analyses === 0 ? (
        <section className="card notice-card">
          <p>{messages.empty_states.analytics}</p>
          <Button variant="secondary" onClick={onChangeDates}>
            Change dates
          </Button>
        </section>
      ) : (
        <ChartCard spec={specs.days} />
      )}
    </div>
  );
}

function PeriodFigures({ period, accounts, onChangeDates }) {
  const figures = useLoad(`/admin/analytics?period=${period}`);
  const users = useMemo(() => accounts.data && ordinaryUsers(accounts.data), [accounts.data]);
  const reload = () => Promise.all([figures.reload(), accounts.reload()]);
  const error = figures.error ?? accounts.error;
  if (error) return <ErrorState error={error} title="Could not load figures." onRetry={reload} />;
  if (!figures.data || !users) return <LoadingState onRetry={reload} />;
  return <Figures data={figures.data} users={users} onChangeDates={onChangeDates} />;
}

export function AdminAnalyticsPage() {
  const [period, setPeriod] = useState("30d");
  const accounts = useLoad("/admin/users");
  const dates = useRef(null);
  const showDates = () => dates.current.querySelector("[aria-pressed=true]").focus();
  return (
    <AppPage
      title="User analytics"
      icon="chart"
      text="See who uses FocusDA and how much."
      actions={
        <div ref={dates}>
          <SegmentedControl
            label="Dates for active users and analyses"
            options={PERIODS}
            value={period}
            onChange={setPeriod}
          />
        </div>
      }
    >
      <PeriodFigures period={period} accounts={accounts} onChangeDates={showDates} />
    </AppPage>
  );
}
