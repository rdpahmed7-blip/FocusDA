import { reachedStep, stepState, WORKSPACE_STEPS } from "../../app/navigation.js";
import { messages } from "../../content/site.js";
import { useToast } from "../../state/toasts.jsx";
import { analysisName } from "../../utils/analyses.js";
import { Icon } from "../ui/Icon.jsx";
import { Reveal } from "../ui/Reveal.jsx";

const STATE_ICONS = { done: "check", locked: "lock", current: "arrow", open: "arrow" };

/** The five steps as cards that open them; without an `analysis` only the first one is open. */
export function StepCards({ analysis, onOpen }) {
  const showToast = useToast();
  const nextIndex = analysis ? reachedStep(analysis) : 0;
  const progress = { hasData: Boolean(analysis), isTrained: analysis?.status === "trained" };
  return (
    <section aria-label="The five steps">
      <h2>The five steps</h2>
      {analysis ? <p>{analysisName(analysis)}</p> : null}
      <Reveal as="ol" itemAs="li" className="step-cards">
        {WORKSPACE_STEPS.map((step, index) => {
          const state = stepState(step, index, nextIndex, progress);
          return (
            <button
              key={step.path}
              type="button"
              className={`step-card step-card-${state}`}
              aria-disabled={state === "locked" || undefined}
              aria-current={state === "current" ? "step" : undefined}
              onClick={() =>
                state === "locked"
                  ? showToast(messages.ui.step_locked)
                  : onOpen(analysis?.id ?? null, step.path)
              }
            >
              <span className="step-card-icon">
                <Icon name={step.icon} size={24} />
              </span>
              <strong>
                {index + 1}. {step.label}
              </strong>
              <span>{step.text}</span>
              <Icon name={STATE_ICONS[state]} className="step-card-state" />
              {state === "done" ? <span className="sr-only">Done</span> : null}
            </button>
          );
        })}
      </Reveal>
    </section>
  );
}
