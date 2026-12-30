const files = import.meta.glob("../../../shared/content/manual/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

const ARTICLES = [
  { id: "getting-started", icon: "book" },
  { id: "upload-and-clean", icon: "upload" },
  { id: "dashboard", icon: "chart" },
  { id: "predict-setup", icon: "sliders" },
  { id: "results", icon: "target" },
  { id: "predictions-and-plans", icon: "trend" },
];

const LIST_ITEM = /^(-|\d+\.) /;

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseBlock(lines) {
  const [first] = lines;
  if (first.startsWith("## ")) {
    const text = first.slice(3);
    return { type: "heading", text, id: slugify(text) };
  }
  const image = first.match(/^!\[(.*)\]\((.*)\)$/);
  if (image) return { type: "image", alt: image[1], name: image[2] };
  if (first.startsWith("> ")) return { type: "tip", text: first.slice(2) };
  if (LIST_ITEM.test(first)) {
    const items = lines.map((line) => line.replace(LIST_ITEM, ""));
    if (!first.startsWith("- ")) return { type: "steps", items };
    const explainsTerms = items.every((item) => item.startsWith("**"));
    return { type: explainsTerms ? "definitions" : "list", items };
  }
  return { type: "paragraph", text: lines.join(" ") };
}

/** Split the blocks before every heading; the first group is the introduction. */
function groupByHeading(blocks) {
  return blocks.reduce(
    (sections, block) => {
      if (block.type === "heading") sections.push({ id: block.id, blocks: [block] });
      else sections.at(-1).blocks.push(block);
      return sections;
    },
    [{ blocks: [] }]
  );
}

function parseArticle({ id, icon }, source) {
  // Git on Windows checks text files out with CRLF line endings.
  const text = source.replaceAll("\r\n", "\n").trim();
  const [title, ...blocks] = text.split(/\n{2,}/);
  const content = blocks.map((block) => parseBlock(block.split("\n")));
  return {
    id,
    icon,
    title: title.replace("# ", ""),
    sections: groupByHeading(content),
    headings: content.filter((block) => block.type === "heading"),
  };
}

export const manualArticles = ARTICLES.map((article) =>
  parseArticle(article, files[`../../../shared/content/manual/${article.id}.md`])
);
