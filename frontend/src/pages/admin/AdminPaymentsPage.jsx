import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { PaymentFlags } from "../../components/admin/PaymentFlags.jsx";
import { PaymentsBanner } from "../../components/admin/PaymentsBanner.jsx";
import { PaymentSummary } from "../../components/admin/PaymentSummary.jsx";
import { Person } from "../../components/admin/Person.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { CopyButton } from "../../components/ui/CopyButton.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { StatCard } from "../../components/ui/StatCard.jsx";
import { Tabs } from "../../components/ui/Tabs.jsx";
import { messages, plansConfig } from "../../content/site.js";
import { useApi } from "../../hooks/useApi.js";
import { useClock } from "../../hooks/useClock.js";
import { useToast } from "../../state/toasts.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { formatAmount, formatRecentDate, formatWaiting } from "../../utils/format.js";
import { PAYMENT_STATUS, paymentCounts, paymentFlags, paymentRows } from "../../utils/payments.js";

const LATE_AFTER_MS = 20 * 60 * 60_000;
const FADE_MS = 250;

const BASE_COLUMNS = [
  {
    key: "email",
    label: "User",
    render: ({ name, email }) => <Person name={name} email={email} />,
  },
  {
    key: "amount",
    label: "Amount",
    render: ({ amount }) => <span className="nowrap">{formatAmount(amount, "Rs.")}</span>,
  },
  {
    key: "transaction_id",
    label: "Transaction ID",
    render: (row) => (
      <>
        {row.transaction_id}{" "}
        <CopyButton text={row.transaction_id} label="Copy transaction ID" />{" "}
        <PaymentFlags payment={row} />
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

function WaitingTime({ since }) {
  const late = Date.now() - new Date(since) > LATE_AFTER_MS;
  return <span className={late ? "chip chip-gold" : undefined}>{formatWaiting(since)}</span>;
}

function ApproveDialog({ payment, onReview, onClose }) {
  const [checked, setChecked] = useState(false);
  const flagged = paymentFlags(payment).length > 0;
  const copy = flagged ? messages.dialogs.approve_flagged : messages.dialogs.approve_payment;
  return (
    <ConfirmDialog
      copy={copy}
      disabled={flagged && !checked}
      onConfirm={() => onReview("approve")}
      onClose={onClose}
    >
      <PaymentSummary payment={payment} />
      {flagged ? (
        <label className="check-field">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
          />
          {copy.check}
        </label>
      ) : null}
    </ConfirmDialog>
  );
}

function RejectDialog({ payment, onReview, onClose }) {
  const [reason, setReason] = useState("");
  const copy = messages.dialogs.reject_payment;
  return (
    <ConfirmDialog
      copy={copy}
      tone="danger"
      disabled={!reason.trim()}
      onConfirm={() => onReview("reject", { reason })}
      onClose={onClose}
    >
      <PaymentSummary payment={payment} />
      <Field
        label={copy.field}
        maxLength={300}
        required
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
    </ConfirmDialog>
  );
}

const DIALOGS = { approve: ApproveDialog, reject: RejectDialog };

function Payments({ payments, reload }) {
  const request = useApi();
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [review, setReview] = useState(null);
  const [leavingId, setLeavingId] = useState(null);
  const showToast = useToast();
  useClock();

  const counts = paymentCounts(payments);
  const rows = paymentRows(payments, status, search);
  const ReviewDialog = review && DIALOGS[review.decision];

  const finish = async (decision, body) => {
    const { id } = review.payment;
    await request(`/admin/payments/${id}/${decision}`, { method: "POST", body });
    setReview(null);
    showToast(decision === "approve" ? messages.toasts.payment_approved : "Payment rejected.");
    setLeavingId(id);
    // The row fades out before the new list replaces it.
    setTimeout(reload, FADE_MS);
  };

  const action = (payment, decision, label, variant) => (
    <Button
      variant={variant}
      disabled={payment.id === leavingId}
      onClick={() => setReview({ payment, decision })}
    >
      {label}
    </Button>
  );
  const pendingColumns = [
    ...BASE_COLUMNS,
    { key: "waiting", label: "Waiting time", render: (row) => <WaitingTime since={row.created_at} /> },
    {
      key: "action",
      label: "Action",
      render: (row) => (
        <div className="cell-actions">
          {action(row, "approve", "Approve", "primary")}
          {action(row, "reject", "Reject", "secondary")}
        </div>
      ),
    },
  ];
  const tabs = Object.entries(PAYMENT_STATUS).map(([id, label]) => ({
    id,
    label: id === "pending" ? `${label} (${counts.pending})` : label,
  }));

  return (
    <div className="stack">
      <PaymentsBanner count={counts.pending} oldest={paymentRows(payments, "pending", "")[0]} />
      <Reveal className="stat-grid count-tiles">
        <StatCard icon="clock" label="Pending" value={counts.pending} />
        <StatCard icon="check" label="Approved today" value={counts.approved} />
        <StatCard icon="close" label="Rejected today" value={counts.rejected} />
      </Reveal>
      <div>
        <Tabs label="Payment requests" tabs={tabs} current={status} onChange={setStatus}>
          <div className="filter-row">
            <Field
              label="Search by name, email or transaction ID"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {rows.length === 0 ? (
            <section className="card notice-card">
              <p>{search.trim() ? "No payment matches." : messages.empty_states.payments}</p>
            </section>
          ) : (
            <DataTable
              key={status}
              caption="Payment requests"
              stacked
              columns={status === "pending" ? pendingColumns : REVIEWED_COLUMNS}
              rows={rows}
              rowKey={({ id }) => id}
              rowClass={({ id }) => (id === leavingId ? "row-leaving" : undefined)}
            />
          )}
        </Tabs>
      </div>
      <section className="card">
        <h2>Before approving</h2>
        <ol className="numbered-steps">
          <li>
            Confirm the amount received matches{" "}
            {formatAmount(plansConfig.plans.premium.price_pkr, "Rs.")}.
          </li>
          <li>Check that the transaction ID has not been used before.</li>
          <li>Approval upgrades the account and sends an email.</li>
        </ol>
      </section>
      {review ? (
        <ReviewDialog
          payment={review.payment}
          onReview={finish}
          onClose={() => setReview(null)}
        />
      ) : null}
    </div>
  );
}

export function AdminPaymentsPage() {
  const source = useOutletContext();
  return (
    <LoadedPage
      title="Payment requests"
      icon="package"
      text="Verify payments within 24 hours."
      source={source}
      table
    >
      {(payments) => <Payments payments={payments} reload={source.reload} />}
    </LoadedPage>
  );
}
