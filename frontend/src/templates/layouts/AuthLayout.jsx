import { Link, Outlet } from "react-router-dom";

export function AuthLayout() {
  return (
    <div className="layout-shell">
      <header className="topbar">
        <Link className="topbar-brand" to="/">
          FocusDA
        </Link>
      </header>
      <main className="auth-container">
        <Outlet />
      </main>
    </div>
  );
}
