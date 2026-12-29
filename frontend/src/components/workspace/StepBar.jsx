import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { WORKSPACE_STEPS } from "../../app/navigation.js";
import { messages } from "../../content/site.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { Icon } from "../ui/Icon.jsx";
import { Toast } from "../ui/Toast.jsx";

function stepState(step, index, currentIndex, analysis) {
  if (index === currentIndex) return "current";
  if (step.needs && !analysis[step.needs]) return "locked";
  return index < currentIndex || analysis[step.completeWhen] ? "done" : "open";
}

export function StepBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const analysis = useActiveAnalysis();
  const [notice, setNotice] = useState("");

  const currentIndex = WORKSPACE_STEPS.findIndex((step) => step.path === pathname);
  const total = WORKSPACE_STEPS.length;

  return (
    <nav className="step-bar" aria-label="Workspace steps">
      <ol>
        {WORKSPACE_STEPS.map((step, index) => {
          const state = stepState(step, index, currentIndex, analysis);
          return (
            <li key={step.path} className={`step step-${state}`}>
              <button
                type="button"
                aria-current={state === "current" ? "step" : undefined}
                aria-disabled={state === "locked" || undefined}
                onClick={() =>
                  state === "locked" ? setNotice(messages.ui.step_locked) : navigate(step.path)
                }
              >
                <span className="step-number">
                  {state === "done" ? <Icon name="check" size={16} /> : index + 1}
                </span>
                {step.label}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="step-bar-small">
        <p>
          Step {currentIndex + 1} of {total}: {WORKSPACE_STEPS[currentIndex].label}
        </p>
        <progress max={total} value={currentIndex + 1} aria-hidden="true" />
      </div>
      <Toast message={notice} setMessage={setNotice} />
    </nav>
  );
}
