import { usePageMeta } from "../../hooks/usePageMeta.js";

/** Set the page title and render a public template with its content. */
export function PublicPage({ template: Template, content, ...props }) {
  usePageMeta(content.meta.title, content.meta.description);
  return <Template content={content} {...props} />;
}
