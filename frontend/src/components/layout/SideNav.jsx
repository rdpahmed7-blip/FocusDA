import { NavLink } from "react-router-dom";

export function SideNav({ title, links }) {
  return (
    <nav className="side-nav" aria-label={title}>
      <p className="side-nav-title">{title}</p>
      {links.map(({ to, label }) => (
        <NavLink key={to} to={to}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
