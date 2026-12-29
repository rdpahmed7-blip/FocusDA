import { useState } from "react";
import { usePrediction } from "../../hooks/usePrediction.js";
import { emptyInputs, inputValues } from "../../utils/predictions.js";
import { Button } from "../ui/Button.jsx";
import { ErrorBanner } from "../ui/ErrorBanner.jsx";
import { PredictionInputs } from "./PredictionInputs.jsx";
import { PredictionResult } from "./PredictionResult.jsx";

export function SingleTab({ analysis, unit }) {
  const { columns, inputs, label } = analysis;
  const [values, setValues] = useState(() => emptyInputs(inputs));
  const { running, error, result, send } = usePrediction(analysis.id, "predict");

  const handleSubmit = (event) => {
    event.preventDefault();
    send({ body: { values: inputValues(values, columns) } });
  };

  return (
    <div className="stack">
      <form className="card" onSubmit={handleSubmit}>
        <div className="form-grid">
          <PredictionInputs values={values} columns={columns} onChange={setValues} />
        </div>
        <Button type="submit" loading={running}>
          Predict
        </Button>
      </form>
      <ErrorBanner error={error} />
      {result ? <PredictionResult title={`Predicted ${label}`} result={result} unit={unit} /> : null}
    </div>
  );
}
