import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { ADMIN_LINKS } from "../../app/navigation.js";
import { SideNav } from "../../components/layout/SideNav.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { TopBar } from "../../components/layout/TopBar.jsx";
import { plansConfig } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { useIdleSignOut } from "../../hooks/useIdleSignOut.js";
import { useAuth } from "../../state/auth.jsx";

/** Shell of the admin pages; it loads the payments because the sidebar counts the pending ones. */
export function AdminLayout() {
  const { endSession } = useAuth();
  const { pathname } = useLocation();
  const payments = useLoad("/admin/payments", pathname);
  useIdleSignOut(plansConfig.limits.admin_idle_timeout_minutes, endSession);

  const pending = payments.data?.filter(({ status }) => status === "pending").length;
  const links = ADMIN_LINKS.map((link) =>
    link.to === "/admin/payments" ? { ...link, count: pending } : link
  );

  return (
    <div className="layout-shell">
      <SkipLink />
      <TopBar home="/admin/payments" title="Admin" links={links} />
      <div className="admin-body">
        <SideNav label="Admin" links={links} />
        <main id="content" className="app-content">
          <Outlet context={payments} />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
