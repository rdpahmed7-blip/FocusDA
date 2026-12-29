import { Link, useNavigate } from "react-router-dom";
import { Banner } from "../../components/ui/Banner.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { messages } from "../../content/site.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { AppPage } from "./AppPage.jsx";

function ExpiredNotice() {
  const navigate = useNavigate();
  const { selectAnalysis } = useActiveAnalysis();
  return (
    <section className="card notice-card">
      <h2>{messages.ui.model_expired}</h2>
      <p>{messages.status.EXPIRED_DATA}</p>
      <Button
        onClick={() => {
          selectAnalysis(null);
          navigate("/workspace");
        }}
      >
        Start a new analysis
      </Button>
    </section>
  );
}

function StepContent({ needs, children }) {
  const analysis = useActiveAnalysis();
  if (analysis.error) {
    return <ErrorState message={analysis.error.message} onRetry={analysis.reload} />;
  }
  if (analysis.loading) return <LoadingState />;
  if (analysis.isExpired) return <ExpiredNotice />;
  if (needs && !analysis[needs]) return <Banner tone="warning">{messages.ui.step_locked}.</Banner>;
  // The key resets what was typed for one analysis when another is selected.
  return <div key={analysis.analysis?.id}>{children}</div>;
}

/** One workspace step: title, manual link, and its content once the step before is finished. */
export function StepTemplate({ title, manual, needs, children }) {
  return (
    <AppPage
      title={title}
      actions={
        <Link className="manual-link" to={`/manual#${manual}`}>
          <Icon name="book" />
          Read the manual
        </Link>
      }
    >
      <StepContent needs={needs}>{children}</StepContent>
    </AppPage>
  );
}
