import { Link, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { ConnectionBanner } from "../../components/layout/ConnectionBanner.jsx";
import { SiteHeader } from "../../components/layout/SiteHeader.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { Logo } from "../../components/ui/Logo.jsx";
import { site } from "../../content/site.js";

// Visitors arrive here from the website and must be able to go back to its pages.
const PAGES_WITH_SITE_LINKS = [site.login.path, site.signup.path, site.goodbye.path];

export function AuthLayout() {
  const { pathname } = useLocation();
  return (
    <div className="layout-shell">
      <SkipLink />
      {PAGES_WITH_SITE_LINKS.includes(pathname) ? (
        <SiteHeader />
      ) : (
        <header className="auth-header">
          <Link className="logo-link" to="/">
            <Logo />
          </Link>
        </header>
      )}
      <ConnectionBanner />
      <main id="content" key={pathname} className="auth-container page-fade">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
