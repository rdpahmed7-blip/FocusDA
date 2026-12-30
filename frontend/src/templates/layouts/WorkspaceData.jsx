import { Outlet } from "react-router-dom";
import { ActiveAnalysisProvider } from "../../state/activeAnalysis.jsx";

/** Shares the active analyses between the workspace home and the five steps. */
export function WorkspaceData() {
  return (
    <ActiveAnalysisProvider>
      <Outlet />
    </ActiveAnalysisProvider>
  );
}
