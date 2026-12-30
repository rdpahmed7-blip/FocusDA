import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ErrorState, LoadingState } from "../components/ui/PageState.jsx";
import { site } from "../content/site.js";
import { NotFoundPage } from "../pages/public/NotFoundPage.jsx";
import { useAuth } from "../state/auth.jsx";

const PASSWORD_PATH = "/account/change-password";
const TOTP_PATH = "/admin/totp";
const ADMIN_LOGIN_PATH = "/admin/login";

/** Return the screen that must replace the page for a signed-in area, if any. */
function useBlockingScreen() {
  const { session, me, loading, failed, endedRole, refreshMe } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingState />;
  if (!session) {
    const state = { from: location.pathname, ended: Boolean(endedRole) };
    return <Navigate to={site.login.path} state={state} replace />;
  }
  if (!me) {
    return failed ? (
      <ErrorState onRetry={() => refreshMe(session).catch(() => null)} />
    ) : (
      <LoadingState />
    );
  }
  if (me.profile.status === "suspended") return <Navigate to={site.suspended.path} replace />;
  if (
    me.profile.role === "admin" &&
    me.profile.must_change_password &&
    location.pathname !== PASSWORD_PATH
  ) {
    return <Navigate to={PASSWORD_PATH} replace />;
  }
  return null;
}

export function RequireAuth() {
  return useBlockingScreen() ?? <Outlet />;
}

export function RequireVerified() {
  const blocked = useBlockingScreen();
  const { session } = useAuth();
  if (blocked) return blocked;
  if (!session.user.email_confirmed_at) {
    return <Navigate to={site.verify.path} state={{ email: session.user.email }} replace />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { session, me, aal, loading, endedRole } = useAuth();
  const { pathname } = useLocation();
  const blocked = useBlockingScreen();

  if (!session && endedRole === "admin") {
    return <Navigate to={ADMIN_LOGIN_PATH} state={{ ended: true }} replace />;
  }
  // Visitors and ordinary users must not learn that an admin area exists.
  if (!loading && (!session || (me && me.profile.role !== "admin"))) return <NotFoundPage />;
  if (blocked) return blocked;
  if (aal !== "aal2" && pathname !== TOTP_PATH) return <Navigate to={TOTP_PATH} replace />;
  return <Outlet />;
}
