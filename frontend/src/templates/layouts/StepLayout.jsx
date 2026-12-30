import { TokenBar } from "../../components/tokens/TokenBar.jsx";
import { AnalysisSelector } from "../../components/workspace/AnalysisSelector.jsx";
import { RetentionBar } from "../../components/workspace/RetentionBar.jsx";
import { StepBar } from "../../components/workspace/StepBar.jsx";
import { AccountLayout } from "./AccountLayout.jsx";

export function StepLayout() {
  return (
    <AccountLayout>
      <StepBar />
      <RetentionBar />
      <div className="workspace-tools">
        <AnalysisSelector />
        <TokenBar />
      </div>
    </AccountLayout>
  );
}
