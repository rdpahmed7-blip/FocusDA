import { Icon } from "./Icon.jsx";

/** Large icon that draws itself once, for confirmation and warning cards. */
export function DrawnIcon({ name, tone = "teal" }) {
  return (
    <span className={`drawn-icon drawn-icon-${tone}`}>
      <Icon name={name} size={32} />
    </span>
  );
}
