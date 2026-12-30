import { useActiveSection } from "../../hooks/useActiveSection.js";
import { useUnderline } from "../../hooks/useUnderline.js";

/** Sticky tab bar for page sections; the underline slides to the section in view. */
export function SectionTabs({ label, sections }) {
  const activeId = useActiveSection(sections);
  const [listRef, underline] = useUnderline('[aria-current="true"]', activeId);

  return (
    <nav className="section-tabs" aria-label={label}>
      <div ref={listRef} className="section-inner section-tabs-list">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            aria-current={section.id === activeId ? "true" : undefined}
          >
            {section.title}
          </a>
        ))}
        <span className="tab-underline" style={underline} aria-hidden="true" />
      </div>
    </nav>
  );
}
