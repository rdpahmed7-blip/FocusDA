import { useEffect, useState } from "react";

/** Id of the page section in the middle of the screen; `sections` must keep its identity. */
export function useActiveSection(sections) {
  const [activeId, setActiveId] = useState(sections[0].id);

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

  return activeId;
}
