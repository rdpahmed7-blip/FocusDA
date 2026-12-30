import { useState } from "react";
import { Tabs } from "../../components/ui/Tabs.jsx";
import { BatchTab } from "../../components/workspace/BatchTab.jsx";
import { SingleTab } from "../../components/workspace/SingleTab.jsx";
import { WhatIfTab } from "../../components/workspace/WhatIfTab.jsx";
import { messages } from "../../content/site.js";
import { useActiveAnalysis } from "../../state/activeAnalysis.jsx";
import { StepTemplate } from "../../templates/page/StepTemplate.jsx";
import { columnUnit } from "../../utils/columns.js";

const TABS = [
  { id: "single", label: "Single", Panel: SingleTab },
  { id: "batch", label: "Batch", Panel: BatchTab },
  { id: "what-if", label: "What-if", Panel: WhatIfTab },
];

const EXPIRED_MODEL = { text: messages.ui.model_expired, button: "Start a new analysis" };

function PredictionsStep() {
  const { analysis } = useActiveAnalysis();
  const [current, setCurrent] = useState(TABS[0].id);
  const { Panel } = TABS.find(({ id }) => id === current);
  return (
    <Tabs label="Ways to predict" tabs={TABS} current={current} onChange={setCurrent}>
      <Panel analysis={analysis} unit={columnUnit(analysis.columns, analysis.label)} />
    </Tabs>
  );
}

export function PredictionsPage() {
  return (
    <StepTemplate title="Predictions" needs="isTrained" expired={EXPIRED_MODEL}>
      <PredictionsStep />
    </StepTemplate>
  );
}
