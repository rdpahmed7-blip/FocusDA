import { Fragment } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";

const files = import.meta.glob("../../assets/manual/*.png", { import: "default", eager: true });
const screenshots = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.match(/([^/]+)\.png$/)[1], url])
);

// Width and height on the page; reserving the space keeps links to later headings accurate.
const SCREENSHOT_SIZES = {
  account: [640, 551],
  attributes: [288, 356],
  chart: [468, 596],
  report: [468, 504],
  results: [468, 182],
  setup: [468, 516],
  single: [468, 572],
  upload: [468, 280],
  whatif: [468, 308],
};

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/;

function InlineText({ text }) {
  return text.split(INLINE).map((part, index) => {
    if (part.startsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[(.+)\]\((.+)\)$/);
    if (link) {
      return (
        <Link key={index} to={link[2]}>
          {link[1]}
        </Link>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function ItemList({ type, items }) {
  const [List, className] = type === "steps" ? ["ol", "numbered-steps"] : ["ul", `manual-${type}`];
  return (
    <List className={className}>
      {items.map((item) => (
        <li key={item}>
          <InlineText text={item} />
        </li>
      ))}
    </List>
  );
}

function Screenshot({ name, caption }) {
  const [width, height] = SCREENSHOT_SIZES[name];
  return (
    <figure>
      <span className="manual-picture">
        {/* The pictures have two pixels per point, so "2x" shows their text at its real size. */}
        <img
          srcSet={`${screenshots[name]} 2x`}
          width={width}
          height={height}
          alt=""
          loading="lazy"
        />
      </span>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function ArticleBlock({ block }) {
  switch (block.type) {
    case "heading":
      return <h3>{block.text}</h3>;
    case "image":
      return <Screenshot name={block.name} caption={block.alt} />;
    case "tip":
      return (
        <p className="note-box manual-tip">
          <Icon name="help" />
          <span>
            <InlineText text={block.text} />
          </span>
        </p>
      );
    case "list":
    case "definitions":
    case "steps":
      return <ItemList type={block.type} items={block.items} />;
    default:
      return (
        <p>
          <InlineText text={block.text} />
        </p>
      );
  }
}

/** Text and pictures of one manual section, for the manual page and the workspace drawer. */
export function ManualArticle({ article }) {
  return article.sections.map((section, index) => (
    <section key={`${article.id}-${index}`} id={section.id} className="manual-section">
      {section.blocks.map((block, position) => (
        <Reveal key={position}>
          <ArticleBlock block={block} />
        </Reveal>
      ))}
    </section>
  ));
}
