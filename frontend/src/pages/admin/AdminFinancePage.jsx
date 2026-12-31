import { useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { ChartCard } from "../../components/charts/ChartCard.jsx";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { useLoad } from "../../hooks/useApi.js";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { monthlyColumns, shareDonut } from "../../utils/adminCharts.js";
import { LAUNCH_OFFER, LAUNCH_PLACES } from "../../utils/offer.js";
import { PAYMENT_STATUS } from "../../utils/payments.js";

const total = (rows) => rows.reduce((sum, { amount }) => sum + Number(amount), 0);
const withStatus = (payments, wanted) => payments.filter(({ status }) => status === wanted);

function Finance({ months, payments }) {
  const specs = useMemo(
    () => ({
      revenue: monthlyColumns({
        title: "Revenue by month",
        yTitle: "Revenue",
        unit: "Rs.",
        rows: months.map(({ month, amount }) => [month, amount]),
      }),
      payments: shareDonut({
        title: "Payment requests by status",
        xTitle: "Status",
        yTitle: "Requests",
        parts: Object.fromEntries(
          Object.entries(PAYMENT_STATUS).map(([status, label]) => [
            label,
            withStatus(payments, status).length,
          ])
        ),
      }),
    }),
    [months, payments]
  );
  // Each user can hold one place, so the payments count the users.
  const discounted = payments.filter((payment) => payment.discounted);
  return (
    <div className="stack">
      <Reveal className="stat-grid stat-grid-five">
        <StatCard icon="trend" label="Revenue, last 12 months (Rs.)" value={total(months)} />
        <StatCard icon="chart" label="Revenue this month (Rs.)" value={months.at(-1).amount} />
        <StatCard icon="check" label="Approved payments" value={withStatus(payments, "approved").length} />
        <StatCard icon="clock" label="Waiting for approval (Rs.)" value={total(withStatus(payments, "pending"))} />
        <StatCard icon="users" label={`Users with the ${LAUNCH_OFFER.price} price`} value={discounted.length}>
          <p className="helper-text">
            Of {LAUNCH_PLACES} places. {withStatus(discounted, "pending").length} waiting for approval.
          </p>
        </StatCard>
      </Reveal>
      <div className="two-columns">
        <ChartCard spec={specs.revenue} />
        {payments.length > 0 ? <ChartCard spec={specs.payments} /> : null}
      </div>
    </div>
  );
}

export function AdminFinancePage() {
  const payments = useOutletContext();
  const figures = useLoad("/admin/analytics?period=12m");
  const reload = () => Promise.all([payments.reload(), figures.reload()]);
  const error = figures.error ?? payments.error;
  return (
    <AppPage
      title="Financial analytics"
      icon="trend"
      text="Follow revenue and payments."
      actions={<ButtonLink to="/admin/payments">Review payments</ButtonLink>}
    >
      {error ? (
        <ErrorState error={error} title="Could not load figures." onRetry={reload} />
      ) : figures.data && payments.data ? (
        <Finance months={figures.data.monthly_revenue} payments={payments.data} />
      ) : (
        <LoadingState onRetry={reload} />
      )}
    </AppPage>
  );
}
