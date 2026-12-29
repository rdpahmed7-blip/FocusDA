import { Outlet, ScrollRestoration } from "react-router-dom";
import { ADMIN_LINKS } from "../../app/navigation.js";
import { SideNav } from "../../components/layout/SideNav.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { TopBar } from "../../components/layout/TopBar.jsx";
import { plansConfig } from "../../content/site.js";
import { useIdleSignOut } from "../../hooks/useIdleSignOut.js";
import { useAuth } from "../../state/auth.jsx";

export function AdminLayout() {
  const { signOut } = useAuth();
  useIdleSignOut(plansConfig.limits.admin_idle_timeout_minutes, signOut);

  return (
    <div className="layout-shell">
      <SkipLink />
      <TopBar home="/admin/payments" links={[]} />
      <div className="admin-body">
        <SideNav title="Admin" links={ADMIN_LINKS} />
        <main id="content" className="app-content">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
