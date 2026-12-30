import { useEffect, useState } from "react";
import { useUnderline } from "../../hooks/useUnderline.js";

/** Sticky tab bar for page sections; the underline slides to the section in view. */
export function SectionTabs({ label, sections }) {
  const [activeId, setActiveId] = useState(sections[0].id);
  const [listRef, underline] = useUnderline('[aria-current="true"]', activeId);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach((section) => observer.observe(document.getElementById(section.id)));
    return () => observer.disconnect();
  }, [sections]);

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
