import { useCallback, useEffect, useState } from "react";
import messages from "../../../../shared/content/messages.json";
import plansConfig from "../../../../shared/config/plans.json";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../state/auth.jsx";
import { ListTemplate } from "../../templates/page/ListTemplate.jsx";

export function PlanPage() {
  const { session, me } = useAuth();
  const accessToken = session?.access_token;

  const [name, setName] = useState(me?.profile?.name || "");
  const [amount, setAmount] = useState(String(plansConfig.plans.premium.price_pkr));
  const [transactionId, setTransactionId] = useState("");
  const [payments, setPayments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [error, setError] = useState(null);

  const loadPayments = useCallback(async () => {
    if (!accessToken) return;
    try {
      const rows = await apiRequest("/api/v1/payments/mine", { accessToken });
      setPayments(Array.isArray(rows) ? rows : []);
    } catch {
      setPayments([]);
    }
  }, [accessToken]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest("/api/v1/payments", {
        method: "POST",
        accessToken,
        body: {
          name: name.trim(),
          amount: Number(amount),
          transaction_id: transactionId.trim(),
        },
      });
      setTransactionId("");
      setStatusMsg(messages.status.PAYMENT_SUBMITTED);
      await loadPayments();
    } catch (err) {
      setError({ message: err.message, fix: err.fix || "" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ListTemplate
      title="Plan and upgrade"
      subtitle={`Current plan: ${me?.plan === "premium" ? "Premium" : "Free"}`}
    >
      <div className="workspace-upload-grid">
        <div className="stat-card">
          <h2 className="section-heading">Free</h2>
          <p>0 PKR</p>
          <ul>
            <li>{plansConfig.plans.free.tokens_per_24h} tokens / 24 hours</li>
            <li>{plansConfig.plans.free.analyses_per_24h} analysis / 24 hours</li>
            <li>{plansConfig.plans.free.retention_hours}-hour retention</li>
          </ul>
        </div>
        <div className="stat-card">
          <h2 className="section-heading">Premium</h2>
          <p>PKR {plansConfig.plans.premium.price_pkr} / 30 days</p>
          <ul>
            <li>{plansConfig.plans.premium.tokens_per_24h} tokens / 24 hours</li>
            <li>{plansConfig.plans.premium.analyses_per_24h} analyses / 24 hours</li>
            <li>{plansConfig.plans.premium.retention_hours}-hour retention &amp; saved history</li>
          </ul>
        </div>
      </div>

      <section className="surface-card" aria-label="Submit payment request">
        <h2 className="section-heading">Submit upgrade payment</h2>
        {statusMsg ? (
          <div className="banner banner-success" role="status">
            {statusMsg}
          </div>
        ) : null}
        {error ? (
          <div className="banner banner-error" role="alert">
            <strong>{error.message}</strong>
            {error.fix ? <div className="banner-fix">{error.fix}</div> : null}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="form-card">
          <div className="field-group">
            <label htmlFor="pay-name" className="field-label">
              Account holder name
            </label>
            <input
              id="pay-name"
              type="text"
              className="field-input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="pay-amount" className="field-label">
              Amount (PKR)
            </label>
            <input
              id="pay-amount"
              type="number"
              min="1"
              className="field-input"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label htmlFor="pay-tx" className="field-label">
              Transaction ID
            </label>
            <input
              id="pay-tx"
              type="text"
              className="field-input"
              required
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit payment"}
          </button>
        </form>
      </section>

      <section className="surface-card" aria-label="My payment requests">
        <h2 className="section-heading">Your payment requests</h2>
        {payments.length === 0 ? (
          <p className="muted-text">{messages.empty_states.payments}</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.transaction_id}</td>
                    <td>PKR {p.amount}</td>
                    <td>
                      <span className="chip chip-mint">{p.status}</span>
                    </td>
                    <td>{p.reject_reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ListTemplate>
  );
}
