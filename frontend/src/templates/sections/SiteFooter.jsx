import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon.jsx";
import { Logo } from "../../components/ui/Logo.jsx";
import { site } from "../../content/site.js";

function FooterColumn({ title, links }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`footer-column ${open ? "footer-column-open" : ""}`}>
      <h2 className="footer-title">
        <span>{title}</span>
        <button
          type="button"
          aria-expanded={open}
          aria-label={title}
          onClick={() => setOpen(!open)}
        >
          {title}
          <Icon name={open ? "minus" : "plus"} />
        </button>
      </h2>
      <ul>
        {links.map((link) => (
          <li key={link.to}>
            <Link to={link.to}>{link.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** C9: navy footer with four columns that become an accordion on mobile. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="section-inner">
        <div className="footer-brand">
          <Logo plate />
          <p>{site.brand.tagline}</p>
        </div>
        <nav className="footer-columns" aria-label="Footer">
          {site.footer.columns.map((column) => (
            <FooterColumn key={column.title} {...column} />
          ))}
        </nav>
        <p className="footer-legal">{site.brand.copyright}</p>
      </div>
    </footer>
  );
}
