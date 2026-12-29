import { useId, useState } from "react";
import { Icon } from "../../components/ui/Icon.jsx";

function AccordionRow({ question, answer }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className={`accordion-row ${open ? "accordion-row-open" : ""}`}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {question}
          <Icon name="plus" />
        </button>
      </h3>
      <div className="accordion-panel" id={id} role="region" aria-label={question}>
        <p>{answer}</p>
      </div>
    </div>
  );
}

/** C10: full-width question rows. */
export function Accordion({ items }) {
  return (
    <div className="accordion">
      {items.map((item) => (
        <AccordionRow key={item.question} {...item} />
      ))}
    </div>
  );
}
