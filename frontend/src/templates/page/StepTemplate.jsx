import { useNavigate } from "react-router-dom";
import { WORKSPACE_STEPS } from "../../app/navigation.js";
import { Banner } from "../../components/ui/Banner.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { messages } from "../../content/site.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { AppPage } from "./AppPage.jsx";

const EXPIRED_ANALYSIS = { text: messages.status.EXPIRED_DATA, button: "Start a new analysis" };

function ExpiredNotice({ text, button }) {
  const navigate = useNavigate();
  const { selectAnalysis } = useActiveAnalysis();
  return (
    <section className="card notice-card">
      <p>{text}</p>
      <Button
        onClick={() => {
          selectAnalysis(null);
          navigate(WORKSPACE_STEPS[0].path);
        }}
      >
        {button}
      </Button>
    </section>
  );
}

function StepContent({ needs, expired, children }) {
  const analysis = useActiveAnalysis();
  if (analysis.error) {
    return <ErrorState error={analysis.error} onRetry={analysis.reload} />;
  }
  if (analysis.loading) return <LoadingState onRetry={analysis.reload} />;
  if (analysis.isExpired) return <ExpiredNotice {...expired} />;
  if (needs && !analysis[needs]) return <Banner tone="warning">{messages.ui.step_locked}</Banner>;
  // The key resets what was typed for one analysis when another is selected.
  return <div key={analysis.analysis?.id}>{children}</div>;
}

/** One workspace step: its title, and its content and `actions` once the step before is finished. */
export function StepTemplate({ title, needs, expired = EXPIRED_ANALYSIS, actions, children }) {
  const { [needs]: isReady } = useActiveAnalysis();
  return (
    <AppPage title={title} actions={isReady ? actions : null}>
      <StepContent needs={needs} expired={expired}>
        {children}
      </StepContent>
    </AppPage>
  );
}
