import { useNavigate } from "react-router-dom";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { formatRecentDate } from "../../utils/format.js";
import { Button } from "../ui/Button.jsx";
import { SelectField } from "../ui/Field.jsx";

/** Switch between the analyses that have not expired, or start another one. */
export function AnalysisSelector() {
  const navigate = useNavigate();
  const { analyses, analysis, selectAnalysis } = useActiveAnalysis();
  if (analyses.length === 0) return null;

  const options = analyses.map((item) => ({
    value: item.id,
    label: `${item.label ?? "Not trained yet"} (${formatRecentDate(item.created_at)})`,
  }));

  return (
    <div className="analysis-selector">
      <SelectField
        label="Analysis"
        options={options}
        placeholder={analysis ? undefined : "New analysis"}
        value={analysis?.id ?? ""}
        onChange={(event) => selectAnalysis(event.target.value)}
      />
      {analysis ? (
        <Button
          variant="secondary"
          onClick={() => {
            selectAnalysis(null);
            navigate("/workspace");
          }}
        >
          New analysis
        </Button>
      ) : null}
    </div>
  );
}
