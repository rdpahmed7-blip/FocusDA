import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ButtonLink } from "../../components/ui/Button.jsx";
import { site } from "../../content/site.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useAuth } from "../../state/auth.jsx";
import { nextFarewell } from "../../utils/farewell.js";

const copy = site.goodbye;

/** Shown after logging out; the farewell travels with the address so a reload keeps it. */
export function GoodbyePage() {
  usePageMeta(copy.meta.title, copy.meta.description);
  const { state } = useLocation();
  const { clearFarewell } = useAuth();
  const [{ name, admin, greeting, quote }] = useState(() => state ?? nextFarewell());

  useEffect(clearFarewell, [clearFarewell]);

  return (
    <section className="goodbye">
      <h1>
        {greeting}
        {name ? (
          <>
            , <span className="goodbye-name">{name}</span>
          </>
        ) : null}
        .
      </h1>
      <p>{admin ? copy.admin_text : copy.text}</p>
      <figure className="goodbye-quote">
        <blockquote>
          {quote.text.split(" ").map((word, index) => (
            <span key={index} style={{ "--order": index }}>
              {word}{" "}
            </span>
          ))}
        </blockquote>
        <figcaption>{quote.author}</figcaption>
      </figure>
      <div className="button-row">
        <ButtonLink to={admin ? "/admin/login" : copy.login.to} variant="gold">
          {copy.login.label}
        </ButtonLink>
        <ButtonLink to={copy.home.to} variant="secondary">
          {copy.home.label}
        </ButtonLink>
      </div>
    </section>
  );
}
