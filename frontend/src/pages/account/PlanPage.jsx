import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Toast } from "../../components/ui/Toast.jsx";
import { messages, plansConfig, site, siteConfig } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi, useLoad } from "../../hooks/useApi.js";
import { useAuth } from "../../state/auth.jsx";
import { LoadedPage } from "../../templates/page/LoadedPage.jsx";
import { PlanCards } from "../../templates/sections/PlanCards.jsx";
import { formatAmount, formatDate, formatRecentDate, formatTimeLeft } from "../../utils/format.js";

const PRICE = plansConfig.plans.premium.price_pkr;
const BANK_LINES = [
  ["bank_name", "Bank"],
  ["account_title", "Account title"],
  ["account_number", "Account no."],
];
const STATUS = {
  pending: {
    label: "Pending review",
    tone: "gold",
    text: "You will get an email when it is approved.",
  },
  approved: { label: "Approved", tone: "mint", text: "Your Premium plan is active." },
  rejected: { label: "Rejected", tone: "error", text: messages.status.PAYMENT_REJECTED },
};

function UsageCard() {
  const { plan, profile, usage } = useAuth().me;
  const { analyses_used: used, analyses_limit: limit, next_analysis_at: next } = usage;
  const timeLeft = used >= limit && next && formatTimeLeft(next);
  return (
    <section className="card">
      <h2>Usage today</h2>
      <p>
        {used} of {limit} used
      </p>
      <progress max={limit} value={used} aria-label="Analyses used" />
      {timeLeft ? <p>Next analysis available in {timeLeft}.</p> : null}
      {plan === "premium" ? <p>Premium until {formatDate(profile.premium_until)}.</p> : null}
    </section>
  );
}

function PaymentForm({ onSubmitted }) {
  const { me } = useAuth();
  const request = useApi();
  const { running, error, run } = useAction();
  const [values, setValues] = useState({
    amount: String(PRICE),
    transaction_id: "",
    name: me.profile.name,
  });
  const field = (name) => ({
    value: values[name],
    required: true,
    onChange: (event) => setValues({ ...values, [name]: event.target.value }),
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    run(async () => {
      await request("/payments", {
        method: "POST",
        body: { ...values, amount: Number(values.amount) },
      });
      setValues({ ...values, transaction_id: "" });
      onSubmitted();
    });
  };

  return (
    <form onSubmit={handleSubmit} id="payment-form">
      <ErrorBanner error={error} />
      <Field label="Amount paid (Rs.)" type="number" min="1" step="1" {...field("amount")} />
      <Field label="Transaction ID" maxLength={120} {...field("transaction_id")} />
      <Field label="Name" maxLength={120} autoComplete="name" {...field("name")} />
      <Button type="submit" variant="gold" block loading={running}>
        Submit for review
      </Button>
    </form>
  );
}

function UpgradeCard({ onSubmitted }) {
  return (
    <section className="card">
      <h2>Upgrade steps</h2>
      <ol className="steps-list">
        <li>Pay {formatAmount(PRICE, "Rs.")} to the account below.</li>
        <li>Enter the amount, transaction ID and name.</li>
        <li>We review within 24 hours.</li>
      </ol>
      <dl className="bank-details">
        {BANK_LINES.map(([key, label]) => (
          <div key={key}>
            <dt>{label}:</dt>
            <dd>{siteConfig.bank[key] ?? "(to be added)"}</dd>
          </div>
        ))}
      </dl>
      <PaymentForm onSubmitted={onSubmitted} />
    </section>
  );
}

function RequestStatus({ payment }) {
  const { label, tone, text } = STATUS[payment.status];
  return (
    <section className="card">
      <h2>Request status</h2>
      <p className="request-status">
        <span className={`chip chip-${tone}`}>{label}</span>
        {formatAmount(payment.amount, "Rs.")} · {payment.transaction_id} · Submitted:{" "}
        {formatRecentDate(payment.created_at)}
      </p>
      <p>{text}</p>
      {payment.status === "rejected" ? <a href="#payment-form">Submit again</a> : null}
    </section>
  );
}

export function PlanPage() {
  const { plan } = useAuth().me;
  const source = useLoad("/payments/mine");
  const [toast, setToast] = useState("");

  const cards = site.pricing.cards.map((card) => ({
    ...card,
    button: undefined,
    badge: card.name === plansConfig.plans[plan].name ? "Your current plan" : undefined,
  }));

  return (
    <LoadedPage title="Plan and upgrade" source={source}>
      {(payments) => (
        <div className="plan-page">
          <div className="stack">
            <PlanCards cards={cards} />
            <UsageCard />
            {payments.length > 0 ? <RequestStatus payment={payments[0]} /> : null}
          </div>
          <UpgradeCard
            onSubmitted={() => {
              setToast(messages.status.PAYMENT_SUBMITTED);
              source.reload();
            }}
          />
          <Toast message={toast} setMessage={setToast} />
        </div>
      )}
    </LoadedPage>
  );
}
