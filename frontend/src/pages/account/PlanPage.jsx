import { useState } from "react";
import { Button } from "../../components/ui/Button.jsx";
import { ErrorBanner } from "../../components/ui/ErrorBanner.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { LoadingState } from "../../components/ui/PageState.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { UsageRing } from "../../components/workspace/UsageRing.jsx";
import { messages, plansConfig, site, siteConfig } from "../../content/site.js";
import { useAction } from "../../hooks/useAction.js";
import { useApi, useLoad } from "../../hooks/useApi.js";
import { useAuth } from "../../state/auth.jsx";
import { useToast } from "../../state/toasts.jsx";
import { AppPage } from "../../templates/page/AppPage.jsx";
import { PlanCards } from "../../templates/sections/PlanCards.jsx";
import { formatAmount, formatDate, formatRecentDate, formatTimeLeft } from "../../utils/format.js";
import { LAUNCH_PRICE } from "../../utils/offer.js";

const BANK_LINES = [
  ["bank_name", "Bank"],
  ["account_title", "Account title"],
  ["account_number", "Account no."],
];
/** `reached` counts the finished stages: sent, reviewed, decided. */
const STATUS = {
  pending: {
    label: "Pending review",
    tone: "gold",
    icon: "clock",
    reached: 1,
    text: "You will get an email when it is approved.",
  },
  approved: {
    label: "Approved",
    tone: "mint",
    icon: "check",
    reached: 3,
    text: "Your Premium plan is active.",
  },
  rejected: {
    label: "Not matched",
    tone: "error",
    icon: "alert",
    reached: 2,
    text: "Check the transaction ID and submit again.",
  },
};

function UsageCard() {
  const { plan, profile, usage } = useAuth().me;
  const { analyses_used: used, analyses_limit: limit, next_analysis_at: next } = usage;
  const timeLeft = used >= limit && next && formatTimeLeft(next);
  return (
    <section className="stat-card usage-card" aria-label="Usage">
      <div>
        <p>Current plan</p>
        <p className="stat-value">{plansConfig.plans[plan].name}</p>
      </div>
      <div className="usage-count">
        <UsageRing used={used} limit={limit} />
        <p>
          {used} of {limit} used in the last 24 hours.
        </p>
      </div>
      {timeLeft ? <p>Next analysis available in {timeLeft}.</p> : null}
      {plan === "premium" ? <p>Premium until {formatDate(profile.premium_until)}.</p> : null}
    </section>
  );
}

function PaymentForm({ price, onSubmitted }) {
  const { me } = useAuth();
  const request = useApi();
  const { running, paused, error, setError, run } = useAction();
  const reused = error?.code === "DUPLICATE_TRANSACTION_ID";
  const [values, setValues] = useState({
    amount: String(price),
    transaction_id: "",
    name: me.profile.name,
  });
  const field = (name) => ({
    value: values[name],
    required: true,
    onChange: (event) => {
      setError(null);
      setValues({ ...values, [name]: event.target.value });
    },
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
    <form className="card" onSubmit={handleSubmit}>
      <h2>Submit your payment</h2>
      <ErrorBanner error={reused ? null : error} />
      <Field label="Amount paid (Rs.)" type="number" min="1" step="1" {...field("amount")} />
      <Field
        label="Transaction ID"
        maxLength={120}
        error={reused ? messages.ui.transaction_id_reused : ""}
        {...field("transaction_id")}
      />
      <Field label="Name" maxLength={120} autoComplete="name" {...field("name")} />
      <Button type="submit" variant="gold" block loading={running} disabled={paused}>
        Submit for review
      </Button>
    </form>
  );
}

function AccountDetails() {
  const [copied, setCopied] = useState(false);
  const lines = BANK_LINES.map(([key, label]) => [label, siteConfig.bank[key]]);
  const ready = lines.every(([, value]) => value);

  const copy = async () => {
    await navigator.clipboard.writeText(lines.map((line) => line.join(": ")).join("\n"));
    setCopied(true);
  };

  return (
    <div className="bank-details">
      <dl>
        {lines.map(([label, value]) => (
          <div key={label}>
            <dt>{label}:</dt>
            <dd>{value ?? "(to be added)"}</dd>
          </div>
        ))}
      </dl>
      <Button variant="secondary" disabled={!ready} onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

function PaymentSteps({ price }) {
  return (
    <section className="card">
      <h2>How to upgrade</h2>
      <ol className="numbered-steps">
        <li>Pay {formatAmount(price, "Rs.")} to the account shown.</li>
        <li>Enter amount, transaction ID and name.</li>
        <li>We review within 24 hours.</li>
      </ol>
      <AccountDetails />
    </section>
  );
}

function RequestStatus({ payment }) {
  const { label, tone, icon, reached, text } = STATUS[payment.status];
  return (
    <section className="card">
      <h2>Request status</h2>
      <ol className="tracker">
        {["Submitted", "In review", payment.status === "rejected" ? label : "Approved"].map(
          (stage, index) => (
            <li
              key={stage}
              className={index < reached ? "tracker-done" : ""}
              aria-current={index === reached ? "step" : undefined}
            >
              {stage}
            </li>
          )
        )}
      </ol>
      <p className="request-status">
        <span className={`chip chip-${tone}`}>
          <Icon name={icon} size={16} />
          {label}
        </span>
        {text}
      </p>
      <p className="helper-text">
        {formatAmount(payment.amount, "Rs.")} · {payment.transaction_id} · Submitted:{" "}
        {formatRecentDate(payment.created_at)}
      </p>
    </section>
  );
}

export function PlanPage() {
  const { plan } = useAuth().me;
  // Plans and payment must stay reachable when only the earlier requests cannot be loaded.
  const { data: payments, error, reload } = useLoad("/payments/mine");
  // What this user pays next: the launch price is for a first payment only.
  const { data: price, error: priceError, reload: reloadPrice } = useLoad("/payments/price");
  const showToast = useToast();

  const cards = site.pricing.cards.map((card) => ({
    ...card,
    button: undefined,
    badge: card.name === plansConfig.plans[plan].name ? "Your current plan" : undefined,
  }));

  return (
    <AppPage title="Plan and upgrade" icon="package" text="See your plan and its limits.">
      {(payments || error) && (price || priceError) ? (
        <div className="stack">
          <div className="plan-row">
            <PlanCards cards={cards} offered={price?.amount === LAUNCH_PRICE} />
            <UsageCard />
          </div>
          {error ? (
            <section className="card">
              <h2>Request status</h2>
              <ErrorBanner error={error} onRetry={reload} />
            </section>
          ) : null}
          {payments?.length > 0 ? <RequestStatus payment={payments[0]} /> : null}
          {price ? (
            <Reveal className="two-columns">
              <PaymentSteps price={price.amount} />
              <PaymentForm
                key={price.amount}
                price={price.amount}
                onSubmitted={() => {
                  showToast(messages.status.PAYMENT_SUBMITTED);
                  reload();
                  reloadPrice();
                }}
              />
            </Reveal>
          ) : (
            <section className="card">
              <h2>How to upgrade</h2>
              <ErrorBanner error={priceError} onRetry={reloadPrice} />
            </section>
          )}
        </div>
      ) : (
        <LoadingState onRetry={() => Promise.all([reload(), reloadPrice()])} />
      )}
    </AppPage>
  );
}
