import { Link, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { ConnectionBanner } from "../../components/layout/ConnectionBanner.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { Logo } from "../../components/ui/Logo.jsx";

export function AuthLayout() {
  const { pathname } = useLocation();
  return (
    <div className="layout-shell">
      <SkipLink />
      <header className="auth-header">
        <Link className="logo-link" to="/">
          <Logo />
        </Link>
      </header>
      <ConnectionBanner />
      <main id="content" key={pathname} className="auth-container page-fade">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
