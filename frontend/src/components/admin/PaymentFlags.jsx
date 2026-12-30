import { paymentFlags } from "../../utils/payments.js";
import { Icon } from "../ui/Icon.jsx";

export function PaymentFlags({ payment }) {
  return paymentFlags(payment).map((label) => (
    <span key={label} className="chip chip-gold">
      <Icon name="alert" size={16} />
      {label}
    </span>
  ));
}
