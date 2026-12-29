import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Dialog } from "../../components/ui/Dialog.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Tabs } from "../../components/ui/Tabs.jsx";
import { Toast } from "../../components/ui/Toast.jsx";
import { messages, plansConfig } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi, useLoad } from "../../hooks/useApi.js";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatAmount, formatRecentDate } from "../../utils/format.js";

const STATUSES = [
  ["pending", "Pending"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
];
const FLAGS = [
  ["duplicate_transaction_id", "Duplicate ID"],
  ["amount_mismatch", "Amount mismatch"],
];

const BASE_COLUMNS = [
  {
    key: "name",
    label: "User",
    render: ({ name, email }) => (
      <>
        {name}
        <span className="cell-note">{email}</span>
      </>
    ),
  },
  { key: "amount", label: "Amount", render: ({ amount }) => formatAmount(amount, "Rs.") },
  {
    key: "transaction_id",
    label: "Transaction ID",
    render: (row) => (
      <>
        {row.transaction_id}{" "}
        {FLAGS.filter(([flag]) => row[flag]).map(([flag, label]) => (
          <span key={flag} className="chip chip-gold">
            {label}
          </span>
        ))}
      </>
    ),
  },
  {
    key: "created_at",
    label: "Submitted",
    render: ({ created_at: submitted }) => formatRecentDate(submitted),
  },
];

const REVIEWED_COLUMNS = [
  ...BASE_COLUMNS,
  { key: "reviewed_at", label: "Reviewed", render: (row) => formatRecentDate(row.reviewed_at) },
  { key: "reject_reason", label: "Reason" },
];

function RejectDialog({ payment, onReject, onClose }) {
  const [reason, setReason] = useState("");
  const { running, error, run } = useAction();
  return (
    <Dialog title={`Reject the payment of ${payment.name}?`} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          run(() => onReject(payment, { reason }));
        }}
      >
        <ErrorBanner error={error} />
        <Field
          label="Reason"
          maxLength={300}
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <div className="button-row">
          <Button type="submit" loading={running} disabled={!reason.trim()}>
            Reject payment
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function PaymentTabs({ payments, reload }) {
  const request = useApi();
  const [status, setStatus] = useState("pending");
  const [rejecting, setRejecting] = useState(null);
  const [toast, setToast] = useState("");
  const { running, error, run } = useAction();

  const review = async ({ id }, decision, body) => {
    await request(`/admin/payments/${id}/${decision}`, { method: "POST", body });
    setRejecting(null);
    setToast(decision === "approve" ? "Payment approved." : "Payment rejected.");
    await reload();
  };

  const withStatus = (name) => payments.filter((row) => row.status === name);
  const tabs = STATUSES.map(([id, label]) => ({
    id,
    label: id === "pending" ? `${label} (${withStatus(id).length})` : label,
  }));
  const pendingColumns = [
    ...BASE_COLUMNS,
    {
      key: "action",
      label: "Action",
      render: (row) => (
        <div className="cell-actions">
          <Button disabled={running} onClick={() => run(() => review(row, "approve"))}>
            Approve
          </Button>
          <Button variant="secondary" disabled={running} onClick={() => setRejecting(row)}>
            Reject
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="stack">
      <ErrorBanner error={error} />
      <Tabs label="Payment requests" tabs={tabs} current={status} onChange={setStatus}>
        <DataTable
          caption="Payment requests"
          columns={status === "pending" ? pendingColumns : REVIEWED_COLUMNS}
          rows={withStatus(status)}
          rowKey={({ id }) => id}
          empty={messages.empty_states.payments}
        />
      </Tabs>
      <section className="card">
        <h2>Before approving</h2>
        <ul className="plain-list">
          <li>
            Confirm the amount received matches{" "}
            {formatAmount(plansConfig.plans.premium.price_pkr, "Rs.")}.
          </li>
          <li>Check that the transaction ID has not been used before.</li>
          <li>Approval upgrades the account and sends an email.</li>
        </ul>
      </section>
      {rejecting ? (
        <RejectDialog
          payment={rejecting}
          onReject={(row, body) => review(row, "reject", body)}
          onClose={() => setRejecting(null)}
        />
      ) : null}
      <Toast message={toast} setMessage={setToast} />
    </div>
  );
}

export function AdminPaymentsPage() {
  const source = useLoad("/admin/payments");
  return (
    <LoadedPage title="Payment requests" source={source}>
      {(payments) => <PaymentTabs payments={payments} reload={source.reload} />}
    </LoadedPage>
  );
}
