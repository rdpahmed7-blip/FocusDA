import { useEffect, useRef, useState } from "react";

/** Sticky tab bar for page sections; the underline slides to the section in view. */
export function SectionTabs({ label, sections }) {
  const [activeId, setActiveId] = useState(sections[0].id);
  const [underline, setUnderline] = useState({ left: 0, width: 0 });
  const listRef = useRef(null);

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

  useEffect(() => {
    const place = () => {
      const tab = listRef.current.querySelector('[aria-current="true"]');
      setUnderline({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [activeId]);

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
        <span className="section-tabs-underline" style={underline} aria-hidden="true" />
      </div>
    </nav>
  );
}
