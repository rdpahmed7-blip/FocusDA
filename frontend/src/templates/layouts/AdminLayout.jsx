import { Link, Outlet } from "react-router-dom";

export function AdminLayout() {
  return (
    <div className="layout-shell">
      <header className="topbar">
        <Link className="topbar-brand" to="/admin/payments">
          FocusDA Admin
        </Link>
      </header>
      <div className="admin-body">
        <nav className="admin-sidebar" aria-label="Admin navigation">
          <Link to="/admin/payments">Payments</Link>
          <Link to="/admin/users">Users</Link>
          <Link to="/admin/analytics">Analytics</Link>
          <Link to="/admin/audit">Audit log</Link>
        </nav>
        <main className="main-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
