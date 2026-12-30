import { useId } from "react";
import { useUnderline } from "../../hooks/useUnderline.js";

/** Tabs moved with the arrow keys; the underline slides to the current one. */
export function Tabs({ label, tabs, current, onChange, children }) {
  const id = useId();
  const [listRef, underline] = useUnderline('[aria-selected="true"]', current);

  const handleKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = tabs.findIndex((tab) => tab.id === current);
    const next = (index + step + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    listRef.current.children[next].focus();
  };

  return (
    <>
      <div className="tabs" role="tablist" aria-label={label} ref={listRef} onKeyDown={handleKeyDown}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${id}-${tab.id}`}
            aria-selected={tab.id === current}
            aria-controls={`${id}-panel`}
            tabIndex={tab.id === current ? 0 : -1}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
        <span className="tab-underline" style={underline} aria-hidden="true" />
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${current}`}>
        {children}
      </div>
    </>
  );
}
