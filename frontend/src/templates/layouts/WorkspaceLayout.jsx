import { Outlet, ScrollRestoration } from "react-router-dom";
import { USER_LINKS } from "../../app/navigation.js";
import { SkipLink } from "../../components/layout/SkipLink.jsx";
import { TopBar } from "../../components/layout/TopBar.jsx";
import { TokenBar } from "../../components/tokens/TokenBar.jsx";
import { AnalysisSelector } from "../../components/workspace/AnalysisSelector.jsx";
import { RetentionBar } from "../../components/workspace/RetentionBar.jsx";
import { StepBar } from "../../components/workspace/StepBar.jsx";
import { ActiveAnalysisProvider } from "../../state/activeAnalysis.jsx";

export function WorkspaceLayout() {
  return (
    <ActiveAnalysisProvider>
      <div className="layout-shell">
        <SkipLink />
        <TopBar home="/workspace" links={USER_LINKS} profileLink="/profile" />
        <StepBar />
        <RetentionBar />
        <div className="workspace-tools">
          <AnalysisSelector />
          <TokenBar />
        </div>
        <main id="content" className="app-content">
          <Outlet />
        </main>
        <ScrollRestoration />
      </div>
    </ActiveAnalysisProvider>
  );
}
