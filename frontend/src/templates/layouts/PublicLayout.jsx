import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { SiteHeader } from "../../components/layout/SiteHeader.jsx";
import { ConnectionBanner } from "../../components/layout/ConnectionBanner.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { SiteFooter } from "../sections/SiteFooter.jsx";

export function PublicLayout() {
  const { pathname } = useLocation();
  return (
    <div className="layout-shell public-layout">
      <SkipLink />
      <SiteHeader />
      <ConnectionBanner />
      <main id="content" key={pathname} className="page-fade">
        <Outlet />
      </main>
      <SiteFooter />
      <ScrollRestoration />
    </div>
  );
}
