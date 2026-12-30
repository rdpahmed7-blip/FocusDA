import { plansConfig } from "../../content/site.js";
import { formatAmount, formatRecentDate } from "../../utils/format.js";
import { CopyButton } from "../ui/CopyButton.jsx";
import { PaymentFlags } from "./PaymentFlags.jsx";

/** What an admin compares with the bank account before deciding. */
export function PaymentSummary({ payment }) {
  return (
    <div className="payment-summary">
      <p className="payment-amount">{formatAmount(payment.amount, "Rs.")}</p>
      <PaymentFlags payment={payment} />
      <dl className="detail-list">
        <div>
          <dt>Plan price</dt>
          <dd>{formatAmount(plansConfig.plans.premium.price_pkr, "Rs.")}</dd>
        </div>
        <div>
          <dt>Transaction ID</dt>
          <dd>
            {payment.transaction_id}{" "}
            <CopyButton text={payment.transaction_id} label="Copy transaction ID" />
          </dd>
        </div>
        <div>
          <dt>Name</dt>
          <dd>{payment.name}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{payment.email}</dd>
        </div>
        <div>
          <dt>Submitted</dt>
          <dd>{formatRecentDate(payment.created_at)}</dd>
        </div>
      </dl>
    </div>
  );
}
