import { Icon } from "../../components/ui/Icon.jsx";
import { PlanPrice } from "../../components/ui/PlanPrice.jsx";

const ANSWER_ICONS = { Yes: "check", No: "minus" };

/** Plan limits side by side; the Premium column stands out. `rows` hold one value per plan. */
export function ComparisonTable({ title, plans, rows, offered }) {
  const columnClass = (index) => (plans[index].premium ? "comparison-premium" : undefined);
  return (
    <div className="comparison">
      <table className="comparison-table">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            <td />
            {plans.map(({ name, price, period, premium }, index) => (
              <th key={name} scope="col" className={columnClass(index)}>
                {name}
                <span className="comparison-price">
                  <PlanPrice price={price} period={period} offered={offered && premium} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, icon, values }, order) => (
            <tr key={label} style={{ "--order": order }}>
              <th scope="row">
                <span className="comparison-label">
                  <Icon name={icon} />
                  {label}
                </span>
              </th>
              {values.map((value, index) => (
                <td key={plans[index].name} className={columnClass(index)}>
                  {ANSWER_ICONS[value] ? (
                    <span className={`comparison-answer comparison-${value.toLowerCase()}`}>
                      <Icon name={ANSWER_ICONS[value]} size={16} />
                    </span>
                  ) : null}
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
