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

const PERIODS = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "30 days" },
  { value: "12m", label: "12 months" },
];

const TILES = [
  ["total_users", "Total users", "users"],
  ["active_users", "Active users", "user"],
  ["premium_users", "Premium users", "trend"],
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

function revenueByMonth(months) {
  return localSpec({
    type: "column",
    title: "Revenue by month",
    xTitle: "Month",
    yTitle: "Revenue",
    unit: "Rs.",
    trace: {
      labels: months.map(({ month }) => month),
      values: months.map(({ amount }) => amount),
    },
  });
}

function planSplit({ total_users: total, premium_users: premium }) {
  return localSpec({
    type: "donut",
    title: "Free and Premium",
    xTitle: "Plan",
    yTitle: "Users",
    trace: { labels: ["Free", "Premium"], values: [total - premium, premium] },
  });
}

function Figures({ data, onChangeDates }) {
  const specs = useMemo(
    () => ({
      days: analysesPerDay(data.analyses_per_day),
      months: revenueByMonth(data.monthly_revenue),
      plans: planSplit(data),
    }),
    [data]
  );
  const quiet = data.analyses === 0 && data.revenue === 0;
  return (
    <div className="stack">
      <Reveal className="stat-grid stat-grid-five">
        {TILES.map(([key, label, icon]) => (
          <StatCard key={key} icon={icon} label={label} value={data[key]} />
        ))}
        <StatCard icon="package" label="Revenue (Rs.)" value={data.revenue} />
      </Reveal>
      {quiet ? (
        <section className="card notice-card">
          <p>{messages.empty_states.analytics}</p>
          <Button variant="secondary" onClick={onChangeDates}>
            Change dates
          </Button>
        </section>
      ) : (
        <ChartCard spec={specs.days} />
      )}
      <div className="two-columns">
        <ChartCard spec={specs.months} />
        <ChartCard spec={specs.plans} />
      </div>
    </div>
  );
}

function PeriodFigures({ period, onChangeDates }) {
  const { data, error, reload } = useLoad(`/admin/analytics?period=${period}`);
  if (error) return <ErrorState error={error} title="Could not load figures." onRetry={reload} />;
  return data ? <Figures data={data} onChangeDates={onChangeDates} /> : <LoadingState onRetry={reload} />;
}

export function AdminAnalyticsPage() {
  const [period, setPeriod] = useState("30d");
  const dates = useRef(null);
  const showDates = () => dates.current.querySelector("[aria-pressed=true]").focus();
  return (
    <AppPage
      title="Analytics"
      icon="chart"
      text="Track how the product is doing."
      actions={
        <div ref={dates}>
          <SegmentedControl
            label="Date range"
            options={PERIODS}
            value={period}
            onChange={setPeriod}
          />
        </div>
      }
    >
      <PeriodFigures period={period} onChangeDates={showDates} />
    </AppPage>
  );
}
