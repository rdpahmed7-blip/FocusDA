import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { manualArticles } from "../../content/manual.js";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { ManualTemplate } from "../../templates/public/ManualTemplate.jsx";

export function ManualPage() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [articleId, headingId] = hash.slice(1).split("/");
  usePageMeta(site.manual.meta.title, site.manual.meta.description);

  useEffect(() => {
    if (headingId) document.getElementById(headingId)?.scrollIntoView();
  }, [articleId, headingId]);

  return (
    <ManualTemplate
      content={site.manual}
      articles={manualArticles}
      currentId={articleId}
      onSelect={(id) => navigate(`#${id}`)}
    />
  );
}
