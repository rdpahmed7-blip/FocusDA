import { Outlet, ScrollRestoration } from "react-router-dom";
import { USER_LINKS } from "../../app/navigation.js";
import { ConnectionBanner } from "../../components/layout/ConnectionBanner.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { TopBar } from "../../components/layout/TopBar.jsx";
import { PlanChip } from "../../components/ui/PlanChip.jsx";
import { useAuth } from "../../state/auth.jsx";

/** Shell of every page for signed-in users; `children` are bars between the top bar and the page. */
export function AccountLayout({ children }) {
  const { plan } = useAuth().me;
  return (
    <div className="layout-shell">
      <SkipLink />
      <TopBar home="/workspace" links={USER_LINKS} profileLink="/profile">
        <PlanChip plan={plan} />
      </TopBar>
      <ConnectionBanner />
      {children}
      <main id="content" className="app-content">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
