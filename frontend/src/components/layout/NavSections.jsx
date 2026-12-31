import { useId } from "react";
import { NavLinks } from "./NavLinks.jsx";

function NavSection({ title, links, onClick }) {
  const titleId = useId();
  return (
    <div className="nav-section" role="group" aria-labelledby={titleId}>
      <p id={titleId}>{title}</p>
      <NavLinks links={links} onClick={onClick} />
    </div>
  );
}

/** Menu links under the title of their section. */
export function NavSections({ sections, onClick }) {
  return sections.map((section) => (
    <NavSection key={section.title} {...section} onClick={onClick} />
  ));
}
