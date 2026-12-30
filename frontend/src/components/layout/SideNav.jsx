import { NavLinks } from "./NavLinks.jsx";

export function SideNav({ label, links }) {
  return (
    <nav className="side-nav" aria-label={label}>
      <NavLinks links={links} />
    </nav>
  );
}
