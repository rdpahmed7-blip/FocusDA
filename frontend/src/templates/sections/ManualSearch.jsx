import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon.jsx";

function findHeadings(articles, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return articles
    .map((article) => ({
      ...article,
      matches: article.headings.filter((heading) => heading.text.toLowerCase().includes(needle)),
    }))
    .filter(
      (article) => article.matches.length > 0 || article.title.toLowerCase().includes(needle)
    );
}

/** Search box of the manual with links to the matching sections and headings below it. */
export function ManualSearch({ articles, label, noResults }) {
  const [query, setQuery] = useState("");
  const found = findHeadings(articles, query);
  const clear = () => setQuery("");
  return (
    <div className="manual-search">
      <label>
        <Icon name="search" />
        <span className="sr-only">{label}</span>
        <input
          type="search"
          className="field-input"
          placeholder={label}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {query.trim() ? (
        <div className="manual-results" role="status">
          {found.map((article) => (
            <div key={article.id}>
              <Link className="manual-result-title" to={`#${article.id}`} onClick={clear}>
                <Icon name={article.icon} />
                {article.title}
              </Link>
              {article.matches.map((heading) => (
                <Link key={heading.id} to={`#${article.id}/${heading.id}`} onClick={clear}>
                  {heading.text}
                </Link>
              ))}
            </div>
          ))}
          {found.length === 0 ? <p>{noResults}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
