import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon.jsx";
import { ManualArticle } from "../sections/ManualArticle.jsx";

function filterArticles(articles, query) {
  const needle = query.trim().toLowerCase();
  return articles
    .map((article) => ({
      ...article,
      matches: article.headings.filter((heading) => heading.text.toLowerCase().includes(needle)),
    }))
    .filter(
      (article) => article.matches.length > 0 || article.title.toLowerCase().includes(needle)
    );
}

export function ManualTemplate({ content, articles, currentId, onSelect }) {
  const [query, setQuery] = useState("");
  const position = Math.max(
    0,
    articles.findIndex((article) => article.id === currentId)
  );
  const article = articles[position];
  const previous = articles[position - 1];
  const next = articles[position + 1];
  const found = filterArticles(articles, query);

  return (
    <div className="band band-plain">
      <div className="section-inner">
        <header className="manual-header">
          <h1>{content.title}</h1>
          <p>{content.text}</p>
          <label className="manual-search">
            <Icon name="search" />
            <span className="sr-only">{content.search}</span>
            <input
              type="search"
              className="field-input"
              placeholder={content.search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </header>

        <div className="manual-layout">
          <nav className="side-menu manual-menu" aria-label={content.menu_label}>
            {found.map((item) => (
              <Fragment key={item.id}>
                <Link to={`#${item.id}`} aria-current={item.id === article.id ? "page" : undefined}>
                  {item.title}
                </Link>
                {query.trim()
                  ? item.matches.map((heading) => (
                      <Link key={heading.id} className="side-menu-sub" to={`#${item.id}/${heading.id}`}>
                        {heading.text}
                      </Link>
                    ))
                  : null}
              </Fragment>
            ))}
            {found.length === 0 ? <p role="status">{content.no_results}</p> : null}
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

          <article className="manual-article">
            <h2>{article.title}</h2>
            <ManualArticle article={article} />
            <div className="manual-pager">
              {previous ? (
                <Link className="btn btn-secondary" to={`#${previous.id}`}>
                  {content.previous}
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link className="btn btn-primary" to={`#${next.id}`}>
                  {content.next}
                </Link>
              ) : null}
            </div>
          </article>

          <nav className="side-menu on-page-menu" aria-label={content.on_page}>
            <span className="side-menu-title">{content.on_page}</span>
            {article.headings.map((heading) => (
              <Link key={heading.id} to={`#${article.id}/${heading.id}`}>
                {heading.text}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
