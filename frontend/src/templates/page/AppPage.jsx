import { usePageMeta } from "../../hooks/usePageMeta.js";

/** Title row and content of every signed-in page. */
export function AppPage({ title, intro, actions, narrow = false, children }) {
  usePageMeta(title);
  return (
    <div className={`app-page ${narrow ? "app-page-narrow" : ""}`}>
      <div className="app-page-head">
        <div>
          <h1>{title}</h1>
          {intro ? <p>{intro}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
