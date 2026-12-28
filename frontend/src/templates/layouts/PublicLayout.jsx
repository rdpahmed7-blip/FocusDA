import { Link, Outlet } from "react-router-dom";

export function PublicLayout() {
  return (
    <div className="layout-shell">
      <header className="topbar">
        <Link className="topbar-brand" to="/">
          FocusDA
        </Link>
        <nav className="topbar-nav" aria-label="Public navigation">
          <Link to="/">Home</Link>
          <Link to="/about-product">About</Link>
          <Link to="/team">Team</Link>
          <Link to="/manual">Manual</Link>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Sign up</Link>
        </nav>
      </header>
      <main className="main-container">
        <Outlet />
      </main>
      <footer className="site-footer">FocusDA — From Hindsight to Foresight.</footer>
    </div>
  );
}
