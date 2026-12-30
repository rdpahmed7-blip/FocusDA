import { useCountUp } from "../../hooks/useCountUp.js";
import { formatNumber } from "../../utils/format.js";

function CountedNumber({ value, format }) {
  const counted = useCountUp(value);
  return (
    <>
      <span aria-hidden="true">
        {format(Number.isInteger(value) ? Math.round(counted) : counted)}
      </span>
      {/* Screen readers get the result once instead of every step of the count. */}
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** W6: large number, label and a short explanation; numbers count up, text is shown as it is. */
export function StatCard({ label, value, format = formatNumber, children, ...rest }) {
  return (
    <div className="stat-card" {...rest}>
      <p>{label}</p>
      <p className="stat-value">
        {typeof value === "number" ? <CountedNumber value={value} format={format} /> : value}
      </p>
      {children}
    </div>
  );
}
