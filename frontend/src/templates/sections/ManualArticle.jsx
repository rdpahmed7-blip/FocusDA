import { Fragment } from "react";
import { Link } from "react-router-dom";

const files = import.meta.glob("../../assets/manual/*.png", { import: "default", eager: true });
const screenshots = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.match(/([^/]+)\.png$/)[1], url])
);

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

function ItemList({ ordered, items }) {
  const List = ordered ? "ol" : "ul";
  return (
    <List>
      {items.map((item) => (
        <li key={item}>
          <InlineText text={item} />
        </li>
      ))}
    </List>
  );
}

function ArticleBlock({ block }) {
  switch (block.type) {
    case "heading":
      return <h3 id={block.id}>{block.text}</h3>;
    case "image":
      return (
        <figure>
          {/* The pictures have two pixels per point, so "2x" shows their text at its real size. */}
          <img srcSet={`${screenshots[block.name]} 2x`} alt="" loading="lazy" />
          <figcaption>{block.alt}</figcaption>
        </figure>
      );
    case "tip":
      return (
        <p className="note-box">
          <InlineText text={block.text} />
        </p>
      );
    case "list":
    case "steps":
      return <ItemList ordered={block.type === "steps"} items={block.items} />;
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
  return article.blocks.map((block, index) => (
    <ArticleBlock key={`${article.id}-${index}`} block={block} />
  ));
}
