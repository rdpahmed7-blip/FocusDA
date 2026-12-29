import { LogoMark } from "../../components/ui/Logo.jsx";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { MessageTemplate } from "../../templates/public/MessageTemplate.jsx";

export function NotFoundPage() {
  usePageMeta(site.not_found.meta.title, site.not_found.meta.description);
  return (
    <MessageTemplate
      content={site.not_found}
      visual={<LogoMark size={96} className="logo-pulse" />}
    />
  );
}
