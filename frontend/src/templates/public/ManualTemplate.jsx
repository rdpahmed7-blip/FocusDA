import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { PathIllustration } from "../../components/visuals/Illustrations.jsx";
import { useActiveSection } from "../../hooks/useActiveSection.js";
import { Hero } from "../sections/Hero.jsx";
import { ManualArticle } from "../sections/ManualArticle.jsx";
import { ManualSearch } from "../sections/ManualSearch.jsx";

function OnThisPage({ label, article }) {
  const activeId = useActiveSection(article.headings);
  return (
    <nav className="side-menu on-page-menu" aria-label={label}>
      <span className="side-menu-title">{label}</span>
      {article.headings.map((heading) => (
        <Link
          key={heading.id}
          to={`#${article.id}/${heading.id}`}
          aria-current={heading.id === activeId ? "true" : undefined}
        >
          {heading.text}
        </Link>
      ))}
    </nav>
  );
}

function PagerLink({ label, article, className = "" }) {
  return (
    <Link className={`manual-pager-link ${className}`} to={`#${article.id}`}>
      <span>{label}</span>
      <strong>{article.title}</strong>
    </Link>
  );
}

export function ManualTemplate({ content, articles, currentId, onSelect }) {
  const position = Math.max(
    0,
    articles.findIndex((article) => article.id === currentId)
  );
  const article = articles[position];
  const previous = articles[position - 1];
  const next = articles[position + 1];

  return (
    <div className="manual">
      <Hero
        title={content.title}
        text={content.text}
        visual={
          <Reveal>
            <PathIllustration />
          </Reveal>
        }
      >
        <ManualSearch articles={articles} label={content.search} noResults={content.no_results} />
      </Hero>
      <div className="band band-plain">
        <div className="section-inner manual-layout">
          <nav className="side-menu manual-menu" aria-label={content.menu_label}>
            {articles.map((item) => (
              <Link
                key={item.id}
                to={`#${item.id}`}
                aria-current={item.id === article.id ? "page" : undefined}
              >
                <Icon name={item.icon} />
                {item.title}
              </Link>
            ))}
          </nav>
          <label className="manual-select">
            <span className="field-label">{content.menu_label}</span>
            <select
              className="field-input"
              value={article.id}
              onChange={(event) => onSelect(event.target.value)}
            >
              {articles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>

          <article key={article.id} id={article.id} className="manual-article manual-card page-fade">
            <header className="manual-title">
              <span className="icon-badge">
                <Icon name={article.icon} size={24} />
              </span>
              <h2>{article.title}</h2>
              <p className="manual-progress">
                {position + 1} of {articles.length}
                <progress max={articles.length} value={position + 1} aria-hidden="true" />
              </p>
            </header>
            <ManualArticle article={article} />
            <div className="manual-pager">
              {previous ? <PagerLink label={content.previous} article={previous} /> : null}
              {next ? (
                <PagerLink label={content.next} article={next} className="manual-pager-next" />
              ) : null}
            </div>
          </article>

          <OnThisPage key={`${article.id}-menu`} label={content.on_page} article={article} />
        </div>
      </div>
    </div>
  );
}
