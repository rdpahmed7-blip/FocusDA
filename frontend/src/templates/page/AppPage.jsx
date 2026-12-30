import { usePageMeta } from "../../hooks/usePageMeta.js";

/** Title and content of every signed-in page. */
export function AppPage({ title, actions, children }) {
  usePageMeta(title);
  return (
    <div className="app-page">
      <div className="app-page-head">
        <h1>{title}</h1>
        {actions}
      </div>
      {children}
    </div>
  );
}
