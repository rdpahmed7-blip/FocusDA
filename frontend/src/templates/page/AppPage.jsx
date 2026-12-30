import { Icon } from "../../components/ui/Icon.jsx";
import { usePageMeta } from "../../hooks/usePageMeta.js";

/** Title and content of every signed-in page; `icon` and `text` introduce it. */
export function AppPage({ title, icon, text, actions, children }) {
  usePageMeta(title);
  return (
    <div className="app-page">
      <div className="app-page-head">
        {icon ? (
          <div className="app-page-intro">
            <span className="icon-badge">
              <Icon name={icon} size={24} />
            </span>
            <div>
              <h1>{title}</h1>
              <p>{text}</p>
            </div>
          </div>
        ) : (
          <h1>{title}</h1>
        )}
        {actions}
      </div>
      {children}
    </div>
  );
}
