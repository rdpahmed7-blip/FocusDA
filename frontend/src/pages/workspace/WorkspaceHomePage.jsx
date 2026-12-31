import { useNavigate } from "react-router-dom";
import { WORKSPACE_STEPS } from "../../app/navigation.js";
import { ErrorState, LoadingState } from "../../components/ui/PageState.jsx";
import { TokenBar } from "../../components/tokens/TokenBar.jsx";
import { ExploreMore } from "../../components/workspace/ExploreMore.jsx";
import { HistoryPanel } from "../../components/workspace/HistoryPanel.jsx";
import { IdeasPanel } from "../../components/workspace/IdeasPanel.jsx";
import { LimitBanner, useNextAnalysisIn } from "../../components/workspace/LimitBanner.jsx";
import { StepCards } from "../../components/workspace/StepCards.jsx";
import { UsageRing } from "../../components/workspace/UsageRing.jsx";
import { WelcomeBanner } from "../../components/workspace/WelcomeBanner.jsx";
import { useClock } from "../../hooks/useClock.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { useAuth } from "../../state/auth.jsx";
import { formatTimeLeft } from "../../utils/format.js";

function UsageCard() {
  const { analyses_used: used, analyses_limit: limit } = useAuth().me.usage;
  return (
    <section className="stat-card usage-card" aria-label="Usage">
      <div className="usage-count">
        <UsageRing used={used} limit={limit} />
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

function ActiveAnalyses({ onOpen }) {
  const { analyses, analysis: selected, loading, error, reload } = useActiveAnalysis();
  useClock();
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <LoadingState onRetry={reload} />;

  const active = analyses.filter((analysis) => formatTimeLeft(analysis.expires_at));
  const current = active.find(({ id }) => id === selected?.id) ?? active[0];
  return (
    <>
      <div className="welcome-row">
        <HistoryPanel analyses={active} onOpen={onOpen} />
        <IdeasPanel />
      </div>
      <StepCards analysis={current} onOpen={onOpen} />
    </>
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
      <ExploreMore />
    </div>
  );
}
