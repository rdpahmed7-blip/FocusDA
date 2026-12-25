import { Link, Outlet } from "react-router-dom";

export function WorkspaceLayout() {
  return (
    <div className="layout-shell">
      <header className="topbar">
        <Link className="topbar-brand" to="/workspace">
          FocusDA
        </Link>
        <nav className="topbar-nav" aria-label="Workspace navigation">
          <Link to="/workspace">Workspace</Link>
          <Link to="/workspace/results">Results</Link>
          <Link to="/plan">Plan</Link>
        </nav>
      </header>
      <main className="main-container">
        <Outlet />
      </main>
    </div>
  );
}
