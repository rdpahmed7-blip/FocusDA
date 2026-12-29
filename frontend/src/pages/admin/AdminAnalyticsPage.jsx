import { useMemo } from "react";
import { ChartCard } from "../../components/charts/ChartCard.jsx";
import { localSpec } from "../../components/charts/chartSpec.js";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { useLoad } from "../../hooks/useApi.js";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatNumber } from "../../utils/format.js";

const COUNTS = [
  ["active_users", "Active users"],
  ["total_users", "All users"],
  ["premium_users", "Premium users"],
  ["suspended_users", "Suspended users"],
];

function toSpecs({ analyses_per_day: days, monthly_revenue: months }) {
  return [
    localSpec({
      type: "line",
      title: "Analyses per day",
      xTitle: "Day",
      yTitle: "Analyses",
      trace: { x: days.map(({ day }) => day), y: days.map(({ count }) => count) },
    }),
    localSpec({
      type: "column",
      title: "Monthly revenue",
      xTitle: "Month",
      yTitle: "Revenue",
      unit: "Rs.",
      trace: {
        labels: months.map(({ month }) => month),
        values: months.map(({ amount }) => amount),
      },
    }),
  ];
}

function Analytics({ data }) {
  const specs = useMemo(() => toSpecs(data), [data]);
  return (
    <div className="stack">
      <div className="stat-grid">
        {COUNTS.map(([key, label]) => (
          <StatCard key={key} large label={label} value={formatNumber(data[key])} />
        ))}
      </div>
      {specs.map((spec) => (
        <ChartCard key={spec.title} spec={spec} />
      ))}
    </div>
  );
}

export function AdminAnalyticsPage() {
  const source = useLoad("/admin/analytics");
  return (
    <LoadedPage title="Analytics" source={source}>
      {(data) => <Analytics data={data} />}
    </LoadedPage>
  );
}
