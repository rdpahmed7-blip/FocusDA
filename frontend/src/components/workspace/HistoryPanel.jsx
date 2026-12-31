import { Link } from "react-router-dom";
import { ACCOUNT_MANUAL_PATH, reachedStep, WORKSPACE_STEPS } from "../../app/navigation.js";
import { messages } from "../../content/site.js";
import { analysisName } from "../../utils/analyses.js";
import { formatTimeLeft } from "../../utils/format.js";
import { Button } from "../ui/Button.jsx";
import { Icon } from "../ui/Icon.jsx";
import { Reveal } from "../ui/Reveal.jsx";

function AnalysisCard({ analysis, onContinue }) {
  const step = reachedStep(analysis);
  return (
    <article className="card analysis-card">
      <div className="analysis-progress">
        <h3>{analysisName(analysis)}</h3>
        <p>
          Step {step + 1} of {WORKSPACE_STEPS.length}: {WORKSPACE_STEPS[step].label}
        </p>
        <progress max={WORKSPACE_STEPS.length} value={step + 1} aria-hidden="true" />
      </div>
      <p className="with-icon">
        <Icon name="clock" />
        {formatTimeLeft(analysis.expires_at)} left
      </p>
      <Button variant="secondary" onClick={() => onContinue(WORKSPACE_STEPS[step].path)}>
        Continue
      </Button>
    </article>
  );
}

/** Files that can still be opened; saved reports have their own page. */
export function HistoryPanel({ analyses, onOpen }) {
  const count = analyses.length;
  return (
    <section className="home-panel" aria-labelledby="home-history">
      <div>
        <div className="history-title">
          <h2 id="home-history" className="with-icon">
            <Icon name="clock" />
            History
          </h2>
          {count ? <span className="chip chip-mint">{count === 1 ? "1 file" : `${count} files`}</span> : null}
        </div>
        <p>
          Files you can still open. Finished reports are in <Link to="/history">saved reports</Link>.
        </p>
      </div>
      {count ? (
        <Reveal className="history-list">
          {analyses.map((analysis) => (
            <AnalysisCard
              key={analysis.id}
              analysis={analysis}
              onContinue={(path) => onOpen(analysis.id, path)}
            />
          ))}
        </Reveal>
      ) : (
        <div className="card card-dashed notice-card">
          <p>{messages.empty_states.workspace}</p>
          <Link to={ACCOUNT_MANUAL_PATH}>Read the manual</Link>
        </div>
      )}
    </section>
  );
}
