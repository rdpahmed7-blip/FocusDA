import { Link, Outlet } from "react-router-dom";

export function AccountLayout() {
  return (
    <div className="layout-shell">
      <header className="topbar">
        <Link className="topbar-brand" to="/workspace">
          FocusDA
        </Link>
        <nav className="topbar-nav" aria-label="Account navigation">
          <Link to="/workspace">Workspace</Link>
          <Link to="/history">History</Link>
          <Link to="/plan">Plan</Link>
          <Link to="/profile">Profile</Link>
        </nav>
      </header>
      <main className="main-container">
        <Outlet />
      </main>
    </div>
  );
}
