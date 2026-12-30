import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { reachedStep, WORKSPACE_STEPS } from "../../app/navigation.js";
import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { DailyLimitDialog } from "../../components/workspace/AnalysisDialogs.jsx";
import { LimitBanner, useNextAnalysisIn } from "../../components/workspace/LimitBanner.jsx";
import { messages } from "../../content/site.js";
import { useClock } from "../../hooks/useClock.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { analysisName } from "../../utils/analyses.js";
import { formatTimeLeft } from "../../utils/format.js";

function UsageCard() {
  const { analyses_used: used, analyses_limit: limit } = useAuth().me.usage;
  return (
    <section className="stat-card" aria-label="Usage">
      <p className="stat-value">
        {used} of {limit}
      </p>
      <p>{limit === 1 ? "analysis" : "analyses"} used in the last 24 hours.</p>
      <progress max={limit} value={used} aria-label="Analyses used" />
    </section>
  );
}

function AnalysisCard({ analysis, onContinue }) {
  const step = reachedStep(analysis);
  return (
    <section className="card analysis-card">
      <h2>{analysisName(analysis)}</h2>
      <p>
        Step {step + 1} of {WORKSPACE_STEPS.length}: {WORKSPACE_STEPS[step].label}
      </p>
      <p className="with-icon">
        <Icon name="clock" />
        {formatTimeLeft(analysis.expires_at)} left
      </p>
      <Button variant="secondary" onClick={() => onContinue(WORKSPACE_STEPS[step].path)}>
        Continue
      </Button>
    </section>
  );
}

/** At the daily limit it explains when the next analysis is available instead of starting one. */
function NewAnalysisButton({ onStart }) {
  const { plan } = useAuth().me;
  const timeLeft = useNextAnalysisIn();
  const [explaining, setExplaining] = useState(false);
  return (
    <>
      <Button
        disabled={Boolean(timeLeft) && plan !== "free"}
        onClick={timeLeft ? () => setExplaining(true) : onStart}
      >
        New analysis
      </Button>
      {explaining && timeLeft ? (
        <DailyLimitDialog timeLeft={timeLeft} onClose={() => setExplaining(false)} />
      ) : null}
    </>
  );
}

function ActiveAnalyses({ onOpen }) {
  const { analyses, loading, error, reload } = useActiveAnalysis();
  useClock();
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <LoadingState onRetry={reload} />;

  const active = analyses.filter((analysis) => formatTimeLeft(analysis.expires_at));
  if (active.length === 0) {
    return (
      <section className="card card-dashed notice-card">
        <p>{messages.empty_states.workspace}</p>
        <NewAnalysisButton onStart={() => onOpen(null, WORKSPACE_STEPS[0].path)} />
        <Link to="/manual">Read the manual</Link>
      </section>
    );
  }
  return (
    <div className="card-columns">
      {active.map((analysis) => (
        <AnalysisCard
          key={analysis.id}
          analysis={analysis}
          onContinue={(path) => onOpen(analysis.id, path)}
        />
      ))}
    </div>
  );
}

export function WorkspaceHomePage() {
  usePageMeta("Workspace");
  const navigate = useNavigate();
  const { selectAnalysis } = useActiveAnalysis();
  const { name } = useAuth().me.profile;
  const limitReached = Boolean(useNextAnalysisIn());

  const open = (id, path) => {
    selectAnalysis(id);
    navigate(path);
  };

  return (
    <div className="app-page stack">
      <LimitBanner />
      <div className="welcome-row">
        <section className="card welcome-card">
          <h1>Welcome, {name.trim().split(/\s+/)[0]}.</h1>
          <p>What would you like to find out today?</p>
          <Button disabled={limitReached} onClick={() => open(null, WORKSPACE_STEPS[0].path)}>
            New analysis
          </Button>
        </section>
        <UsageCard />
      </div>
      <ActiveAnalyses onOpen={open} />
    </div>
  );
}
