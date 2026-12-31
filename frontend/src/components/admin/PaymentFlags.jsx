import { paymentFlags } from "../../utils/payments.js";
import { Icon } from "../ui/Icon.jsx";

export function PaymentFlags({ payment }) {
  return (
    <>
      {payment.discounted ? <span className="chip chip-mint">Launch price</span> : null}
      {paymentFlags(payment).map((label) => (
        <span key={label} className="chip chip-gold">
          <Icon name="alert" size={16} />
          {label}
        </span>
      ))}
    </>
  );
}
