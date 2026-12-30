import { NavLink } from "react-router-dom";
import { Icon } from "../ui/Icon.jsx";

/** Menu links with an optional `icon`; a `count` above zero is shown beside its label. */
export function NavLinks({ links, onClick }) {
  return links.map(({ to, label, icon, count }) => (
    <NavLink key={to} to={to} onClick={onClick}>
      {icon ? <Icon name={icon} /> : null}
      {label}
      {count ? <span className="chip chip-gold">{count}</span> : null}
    </NavLink>
  ));
}
