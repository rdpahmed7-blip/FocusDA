import { useState } from "react";
import formulaConfig from "../../../../shared/config/formula_functions.json";
import { useAction } from "../../hooks/useAction.js";
import { useApi } from "../../hooks/useApi.js";
import { Banner } from "../ui/Banner.jsx";
import { Button } from "../ui/Button.jsx";
import { ErrorBanner } from "../ui/ErrorBanner.jsx";
import { Field, SelectField } from "../ui/Field.jsx";

function CheckResult({ check }) {
  if (check.valid) return <Banner tone="success">The formula is valid.</Banner>;
  const place = check.position === null ? "" : ` (character ${check.position + 1})`;
  return (
    <Banner tone="error">
      {check.error}
      {place}
    </Banner>
  );
}

/** Formula that fills one input of every scenario before the model predicts. */
export function FormulaBar({ analysisId, inputs, formula, onChange }) {
  const request = useApi();
  const { running, error, run } = useAction();
  const [check, setCheck] = useState(null);

  const change = (changes) => {
    setCheck(null);
    onChange({ ...formula, ...changes });
  };

  const validate = () =>
    run(async () =>
      setCheck(
        await request(`/analyses/${analysisId}/formulas/validate`, {
          method: "POST",
          body: { formula: formula.text, target_input: formula.target },
        })
      )
    );

  return (
    <div>
      <div className="form-grid">
        <SelectField
          label="Input to set"
          options={inputs.map((name) => ({ value: name, label: name }))}
          value={formula.target}
          onChange={(event) => change({ target: event.target.value })}
        />
        <Field
          label="Formula"
          maxLength={formulaConfig.limits.max_length}
          value={formula.text}
          spellCheck={false}
          onChange={(event) => change({ text: event.target.value })}
        />
      </div>
      <ErrorBanner error={error} />
      {check ? <CheckResult check={check} /> : null}
      <Button variant="secondary" loading={running} disabled={!formula.text.trim()} onClick={validate}>
        Check formula
      </Button>
      <details>
        <summary>Functions you can use</summary>
        <dl className="function-list">
          {Object.entries(formulaConfig.functions).map(([group, names]) => (
            <div key={group}>
              <dt>{group}</dt>
              <dd>{names.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
