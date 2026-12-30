import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { reachedStep, WORKSPACE_STEPS } from "../../app/navigation.js";
import { Button } from "../../components/ui/Button.jsx";
import { Icon } from "../../components/ui/Icon.jsx";
import { Reveal } from "../../components/ui/Reveal.jsx";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { TokenBar } from "../../components/tokens/TokenBar.jsx";
import { DailyLimitDialog } from "../../components/workspace/AnalysisDialogs.jsx";
import { LimitBanner, useNextAnalysisIn } from "../../components/workspace/LimitBanner.jsx";
import { StepCards } from "../../components/workspace/StepCards.jsx";
import { WelcomeBanner } from "../../components/workspace/WelcomeBanner.jsx";
import { messages } from "../../content/site.js";
import { useClock } from "../../hooks/useClock.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { analysisName } from "../../utils/analyses.js";
import { formatTimeLeft } from "../../utils/format.js";

const QUICK_LINKS = [
  { to: "/history", icon: "clock", label: "History", text: "Read your saved reports." },
  { to: "/plan", icon: "package", label: "Plan", text: "See your plan and its limits." },
  { to: "/manual", icon: "book", label: "Manual", text: "From upload to answer, step by step." },
  { to: "/profile", icon: "user", label: "Profile", text: "See and change your details." },
];

function UsageCard() {
  const { analyses_used: used, analyses_limit: limit } = useAuth().me.usage;
  return (
    <section className="stat-card usage-card" aria-label="Usage">
      <div className="usage-count">
        <svg className="ring" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="16" />
          <circle
            className="ring-value"
            cx="20"
            cy="20"
            r="16"
            pathLength="100"
            strokeDasharray={`${Math.min(100, (used / limit) * 100)} 100`}
          />
        </svg>
        <div>
          <p className="stat-value">
            {used} of {limit}
          </p>
          <p>{limit === 1 ? "analysis" : "analyses"} used in the last 24 hours.</p>
        </div>
      </div>
      <TokenBar />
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
      <progress max={WORKSPACE_STEPS.length} value={step + 1} aria-hidden="true" />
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
  const { analyses, analysis: selected, loading, error, reload } = useActiveAnalysis();
  useClock();
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <LoadingState onRetry={reload} />;

  const active = analyses.filter((analysis) => formatTimeLeft(analysis.expires_at));
  const current = active.find(({ id }) => id === selected?.id) ?? active[0];
  return (
    <>
      {current ? (
        <Reveal className="card-columns">
          {active.map((analysis) => (
            <AnalysisCard
              key={analysis.id}
              analysis={analysis}
              onContinue={(path) => onOpen(analysis.id, path)}
            />
          ))}
        </Reveal>
      ) : (
        <section className="card card-dashed notice-card">
          <p>{messages.empty_states.workspace}</p>
          <NewAnalysisButton onStart={() => onOpen(null, WORKSPACE_STEPS[0].path)} />
          <Link to="/manual">Read the manual</Link>
        </section>
      )}
      <StepCards analysis={current} onOpen={onOpen} />
    </>
  );
}

function QuickLinks() {
  return (
    <nav aria-label="Quick links">
      <Reveal as="ul" itemAs="li" className="quick-links">
        {QUICK_LINKS.map(({ to, icon, label, text }) => (
          <Link key={to} className="quick-link" to={to}>
            <Icon name={icon} size={24} />
            <span>
              <strong>{label}</strong>
              {text}
            </span>
            <Icon name="arrow" className="quick-link-arrow" />
          </Link>
        ))}
      </Reveal>
    </nav>
  );
}

export function WorkspaceHomePage() {
  usePageMeta("Workspace");
  const navigate = useNavigate();
  const { selectAnalysis } = useActiveAnalysis();
  const limitReached = Boolean(useNextAnalysisIn());

  const open = (id, path) => {
    selectAnalysis(id);
    navigate(path);
  };

  return (
    <div className="app-page stack">
      <LimitBanner />
      <div className="welcome-row">
        <WelcomeBanner
          disabled={limitReached}
          onStart={() => open(null, WORKSPACE_STEPS[0].path)}
        />
        <UsageCard />
      </div>
      <ActiveAnalyses onOpen={open} />
      <QuickLinks />
    </div>
  );
}
