import { Navigate, Outlet, useLocation } from "react-router-dom";
import { NotFoundPage } from "../pages/public/NotFoundPage.jsx";
import { useAuth } from "../state/auth.jsx";
import messages from "../../../shared/content/messages.json";

export function RequireAuth() {
  const { session, me, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="status-text">Loading...</p>;
  }
  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (
    me?.profile?.role === "admin" &&
    me.profile.must_change_password &&
    location.pathname !== "/account/change-password"
  ) {
    return <Navigate to="/account/change-password" replace />;
  }
  return <Outlet />;
}

export function RequireVerified() {
  const { session, me, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="status-text">Loading...</p>;
  }
  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (!session.user?.email_confirmed_at) {
    return <Navigate to="/check-email" replace />;
  }
  if (me?.profile?.status === "suspended") {
    return (
      <div className="banner banner-error" role="alert">
        {messages.status.SUSPENDED_ACCOUNT}
      </div>
    );
  }
  if (me?.profile?.role === "admin" && me.profile.must_change_password) {
    return <Navigate to="/account/change-password" replace />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { session, me, aal, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="status-text">Loading...</p>;
  }
  if (!session || me?.profile?.role !== "admin") {
    return <NotFoundPage />;
  }
  if (me.profile.status === "suspended") {
    return (
      <div className="banner banner-error" role="alert">
        {messages.status.SUSPENDED_ACCOUNT}
      </div>
    );
  }
  if (me.profile.must_change_password) {
    return <Navigate to="/account/change-password" replace />;
  }
  if (aal !== "aal2" && location.pathname !== "/admin/totp") {
    return <Navigate to="/admin/totp" replace />;
  }
  return <Outlet />;
}
