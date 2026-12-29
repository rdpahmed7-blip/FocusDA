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

const LIST_TYPES = { "- ": "list", ": ": "definitions" };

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
  const listType = LIST_TYPES[first.slice(0, 2)];
  if (listType) return { type: listType, items: lines.map((line) => line.slice(2)) };
  return { type: "paragraph", text: lines.join(" ") };
}

function parseArticle(id, source) {
  const [title, ...blocks] = source.trim().split(/\n{2,}/);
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
