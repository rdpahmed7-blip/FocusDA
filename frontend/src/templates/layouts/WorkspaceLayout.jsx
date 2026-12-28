import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { TokenBar } from "../../components/tokens/TokenBar.jsx";
import { AnalysisSelector } from "../../components/workspace/AnalysisSelector.jsx";
import { RetentionBar } from "../../components/workspace/RetentionBar.jsx";
import { StepBar } from "../../components/workspace/StepBar.jsx";
import { ActiveAnalysisProvider } from "../../state/activeAnalysis.jsx";

export function WorkspaceLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <ActiveAnalysisProvider>
      <div className="layout-shell">
        <header className="topbar">
          <Link className="topbar-brand" to="/workspace">
            FocusDA
          </Link>

          <TokenBar />

          <button
            type="button"
            className="btn btn-secondary mobile-menu-btn"
            aria-expanded={menuOpen}
            aria-label="Toggle workspace menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            Menu
          </button>

          <nav
            className={`topbar-nav ${menuOpen ? "topbar-nav-open" : ""}`}
            aria-label="Workspace navigation"
          >
            <Link to="/workspace" onClick={() => setMenuOpen(false)}>
              Workspace
            </Link>
            <Link to="/plan" onClick={() => setMenuOpen(false)}>
              Plan
            </Link>
          </nav>
        </header>

        <div className="workspace-subbar">
          <StepBar />
          <AnalysisSelector />
        </div>

        <main className="main-container">
          <Outlet />
        </main>

        <RetentionBar />
      </div>
    </ActiveAnalysisProvider>
  );
}
