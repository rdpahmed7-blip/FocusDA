import { Reveal } from "../../components/ui/Reveal.jsx";
import { formatDate } from "../../utils/format.js";

/** Privacy and Terms: numbered sections with a contents list. */
export function LegalTemplate({ content, labels, launchDate }) {
  const { title, sections } = content;
  return (
    <div className="band band-plain">
      <div className="section-inner side-menu-layout">
        <nav className="side-menu" aria-label={labels.contents}>
          {sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.title}
            </a>
          ))}
        </nav>
        <article className="legal-text">
          <h1>{title}</h1>
          {launchDate ? (
            <p className="note">
              {labels.updated} {formatDate(launchDate)}
            </p>
          ) : null}
          {sections.map((section, index) => (
            <Reveal
              key={section.id}
              as="section"
              id={section.id}
              className={section.highlight ? "note-box" : ""}
            >
              <h2>
                {index + 1}. {section.title}
              </h2>
              <p>{section.text}</p>
            </Reveal>
          ))}
        </article>
      </div>
    </div>
  );
}
