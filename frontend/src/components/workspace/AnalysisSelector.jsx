import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { analysisName } from "../../utils/analyses.js";
import { SelectField } from "../ui/Field.jsx";

/** Switch between analyses that have not expired; one analysis needs no choice. */
export function AnalysisSelector() {
  const { analyses, analysis, selectAnalysis } = useActiveAnalysis();
  if (analyses.length < 2) return null;
  return (
    <div className="analysis-selector">
      <SelectField
        label="Analysis"
        options={analyses.map((item) => ({ value: item.id, label: analysisName(item) }))}
        placeholder={analysis ? undefined : "New analysis"}
        value={analysis?.id ?? ""}
        onChange={(event) => selectAnalysis(event.target.value)}
      />
    </div>
  );
}
