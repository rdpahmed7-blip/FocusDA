const files = import.meta.glob("../../../shared/content/manual/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

const ORDER = [
  "getting-started",
  "upload-and-clean",
  "dashboard",
  "predict-setup",
  "results",
  "predictions-and-plans",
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
    return {
      type: first.startsWith("- ") ? "list" : "steps",
      items: lines.map((line) => line.replace(LIST_ITEM, "")),
    };
  }
  return { type: "paragraph", text: lines.join(" ") };
}

function parseArticle(id, source) {
  // Git on Windows checks text files out with CRLF line endings.
  const text = source.replaceAll("\r\n", "\n").trim();
  const [title, ...blocks] = text.split(/\n{2,}/);
  const content = blocks.map((block) => parseBlock(block.split("\n")));
  return {
    id,
    title: title.replace("# ", ""),
    blocks: content,
    headings: content.filter((block) => block.type === "heading"),
  };
}

export const manualArticles = ORDER.map((id) =>
  parseArticle(id, files[`../../../shared/content/manual/${id}.md`])
);
