import { NavSections } from "./NavSections.jsx";

export function SideNav({ label, sections }) {
  return (
    <nav className="side-nav" aria-label={label}>
      <NavSections sections={sections} />
    </nav>
  );
}
