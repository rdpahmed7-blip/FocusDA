import { Outlet, ScrollRestoration } from "react-router-dom";
import { USER_LINKS } from "../../app/navigation.js";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { TopBar } from "../../components/layout/TopBar.jsx";

export function AccountLayout() {
  return (
    <div className="layout-shell">
      <SkipLink />
      <TopBar home="/workspace" links={USER_LINKS} profileLink="/profile" />
      <main id="content" className="app-content">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
