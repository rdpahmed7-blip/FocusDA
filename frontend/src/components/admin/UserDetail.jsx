import { plansConfig } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { formatAmount, formatDate, formatRecentDate } from "../../utils/format.js";
import { PAYMENT_STATUS } from "../../utils/payments.js";
import { Button } from "../ui/Button.jsx";
import { DataTable } from "../ui/DataTable.jsx";
import { ErrorState, LoadingState } from "../ui/PageState.jsx";
import { StatCard } from "../ui/StatCard.jsx";
import { USER_ACTIONS } from "./UserActionDialog.jsx";
import { UserStatus } from "./UserStatus.jsx";

const PROFILE_LINES = [
  ["Name", ({ name }) => name],
  ["Email", ({ email }) => email],
  ["Phone number", ({ phone }) => phone],
  ["Organization", ({ organization }) => organization],
  ["Job role", ({ job_role: role }) => role],
  ["Plan", ({ plan }) => plansConfig.plans[plan].name],
  ["Status", ({ status }) => <UserStatus status={status} />],
  ["Joined", ({ created_at: joined }) => formatDate(joined)],
];

const PAYMENT_COLUMNS = [
  { key: "created_at", label: "Submitted", render: (row) => formatRecentDate(row.created_at) },
  { key: "amount", label: "Amount", render: ({ amount }) => formatAmount(amount, "Rs.") },
  { key: "transaction_id", label: "Transaction ID" },
  { key: "status", label: "Status", render: ({ status }) => PAYMENT_STATUS[status] },
];

function UsageAndPayments({ userId }) {
  const { data, error, reload } = useLoad(`/admin/users/${userId}`);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <LoadingState onRetry={reload} />;
  return (
    <>
      <StatCard label="Analyses made" value={data.analyses_total} />
      <h3>Payment history</h3>
      <DataTable
        caption="Payment history"
        columns={PAYMENT_COLUMNS}
        rows={data.payments}
        rowKey={({ id }) => id}
        empty="No payments yet."
      />
    </>
  );
}

/** Content of the user drawer; an admin account offers no actions. */
export function UserDetail({ user, onAction }) {
  const actions = Object.entries(USER_ACTIONS).filter(
    ([, { applies }]) => user.role !== "admin" && applies(user)
  );
  return (
    <div className="stack">
      <dl className="detail-list">
        {PROFILE_LINES.map(([label, read]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{read(user)}</dd>
          </div>
        ))}
      </dl>
      <div className="button-row">
        {actions.map(([name, { label }]) => (
          <Button key={name} variant="secondary" onClick={() => onAction(name)}>
            {label}
          </Button>
        ))}
      </div>
      <UsageAndPayments userId={user.id} />
      <p className="helper-text">Uploaded data is never shown.</p>
    </div>
  );
}
