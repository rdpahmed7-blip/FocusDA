import { NavLink } from "react-router-dom";

/** Menu links; a `count` above zero is shown beside its label. */
export function NavLinks({ links, onClick }) {
  return links.map(({ to, label, count }) => (
    <NavLink key={to} to={to} onClick={onClick}>
      {label}
      {count ? <span className="chip chip-gold">{count}</span> : null}
    </NavLink>
  ));
}
