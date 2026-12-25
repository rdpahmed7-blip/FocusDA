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
        </nav>
        <main className="main-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
