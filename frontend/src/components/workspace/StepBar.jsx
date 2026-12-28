import { useLocation, useNavigate } from "react-router-dom";
import messages from "../../../../shared/content/messages.json";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";

const STEPS = [
  { num: 1, path: "/workspace", label: "Upload & clean" },
  { num: 2, path: "/workspace/dashboard", label: "Dashboard" },
  { num: 3, path: "/workspace/predict", label: "Predict setup" },
  { num: 4, path: "/workspace/results", label: "Results" },
  { num: 5, path: "/workspace/predictions", label: "Predictions" },
];

export function StepBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasData, isTrained } = useActiveAnalysis();

  const isUnlocked = (stepNum) => {
    if (stepNum === 1) return true;
    if (stepNum === 2 || stepNum === 3) return hasData;
    return isTrained;
  };

  const activeStep =
    STEPS.find((s) => s.path === location.pathname) || STEPS[0];
  const progressPct = (activeStep.num / STEPS.length) * 100;

  return (
    <nav className="step-bar-wrap" aria-label="Workspace steps">
      <ol className="step-bar-list">
        {STEPS.map((step) => {
          const unlocked = isUnlocked(step.num);
          const isCurrent = step.path === location.pathname;
          return (
            <li key={step.path} className="step-bar-item">
              <button
                type="button"
                className={`step-pill ${isCurrent ? "step-pill-active" : ""} ${
                  !unlocked ? "step-pill-locked" : ""
                }`}
                disabled={!unlocked}
                aria-current={isCurrent ? "step" : undefined}
                title={!unlocked ? messages.ui.step_locked : step.label}
                onClick={() => {
                  if (unlocked) navigate(step.path);
                }}
              >
                <span className="step-num">{step.num}</span>
                <span>{step.label}</span>
                {!unlocked ? <span className="sr-only"> ({messages.ui.step_locked})</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="step-bar-mobile">
        <div className="step-bar-mobile-label">
          Step {activeStep.num} of {STEPS.length}: {activeStep.label}
        </div>
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>
    </nav>
  );
}
