import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { ADMIN_SECTIONS } from "../../app/navigation.js";
import { AdminWelcome } from "../../components/admin/AdminWelcome.jsx";
import { SideNav } from "../../components/layout/SideNav.jsx";
import { ConnectionBanner } from "../../components/layout/ConnectionBanner.jsx";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { TopBar } from "../../components/layout/TopBar.jsx";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { messages, plansConfig } from "../../content/site.js";
import { useLoad } from "../../hooks/useApi.js";
import { useIdleSignOut, WARNING_MINUTES } from "../../hooks/useIdleSignOut.js";
import { useAuth } from "../../state/auth.jsx";
import { fillText } from "../../utils/format.js";

const { session_ending: ENDING } = messages.dialogs;
const ENDING_COPY = { ...ENDING, text: fillText(ENDING.text, { minutes: WARNING_MINUTES }) };

/** Shell of the admin pages; it loads the payments because the sidebar counts the pending ones. */
export function AdminLayout() {
  const { endSession } = useAuth();
  const { pathname } = useLocation();
  const payments = useLoad("/admin/payments", pathname);
  const { ending, stay } = useIdleSignOut(plansConfig.limits.admin_idle_timeout_minutes, endSession);

  const pending = payments.data?.filter(({ status }) => status === "pending").length;
  const sections = ADMIN_SECTIONS.map((section) => ({
    ...section,
    links: section.links.map((link) =>
      link.to === "/admin/payments" ? { ...link, count: pending } : link
    ),
  }));

  return (
    <div className="layout-shell">
      <AdminWelcome />
      <SkipLink />
      <TopBar home="/admin/payments" title="Admin" sections={sections} />
      <ConnectionBanner />
      <div className="admin-body">
        <SideNav label="Admin" sections={sections} />
        <main id="content" className="app-content">
          <Outlet context={payments} />
        </main>
      </div>
      {ending ? (
        <ConfirmDialog
          copy={ENDING_COPY}
          onConfirm={stay}
          onClose={stay}
          onCancel={endSession}
        />
      ) : null}
      <ScrollRestoration />
    </div>
  );
}
