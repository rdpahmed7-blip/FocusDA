import { Icon } from "../ui/Icon.jsx";
import { BarsAndLine } from "./BarsAndLine.jsx";
import { VisualFrame } from "./VisualFrame.jsx";

const COLUMNS = [
  ["order_date", "Date", "gold"],
  ["region", "Category", "mint"],
  ["quantity", "Number", "grey"],
  ["revenue", "Number", "grey"],
];

const CLEANING = [
  ["Duplicate rows removed", 12],
  ["Missing numbers filled (median)", 34],
  ["Missing categories filled", 5],
  ["Outliers flagged (IQR rule)", 8],
  ["Dates left empty", 3],
];

const SCENARIOS = [
  ["Scenario A", "5%", "Rs. 482,000"],
  ["Scenario B", "10%", "Rs. 517,500"],
];

const SETUP = [
  ["Label (output)", "revenue"],
  ["Inputs", "region, quantity"],
  ["Task detected", "Regression (number)"],
];

const QUALITY = [
  ["Accuracy", "88%"],
  ["Precision", "0.86"],
  ["Recall", "0.84"],
];

function ColumnList() {
  return (
    <ul className="visual-list">
      {COLUMNS.map(([name, type, tone]) => (
        <li key={name}>
          <span>{name}</span>
          <span className={`chip chip-${tone}`}>{type}</span>
        </li>
      ))}
    </ul>
  );
}

function StatList({ rows }) {
  return (
    <dl className="visual-stats">
      {rows.map(([label, value], index) => (
        <div key={label} className="visual-step" style={{ "--order": index }}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AccountVisual() {
  return (
    <VisualFrame title="Email verified">
      <div className="visual-centre">
        <Icon name="mail" size={56} />
        <span className="chip chip-mint">
          <Icon name="check" size={16} /> Verified
        </span>
      </div>
    </VisualFrame>
  );
}

function UploadVisual() {
  return (
    <VisualFrame title="Upload & clean">
      <div className="visual-dropzone">
        <Icon name="upload" size={32} />
        <strong>Drop your CSV or Excel file here</strong>
        <span>Maximum 10 MB and 50,000 rows</span>
      </div>
    </VisualFrame>
  );
}

function CleaningVisual() {
  return (
    <VisualFrame title="Cleaning report">
      <StatList rows={CLEANING} />
    </VisualFrame>
  );
}

function ChartVisual() {
  return (
    <VisualFrame title="Revenue by month (Rs.)">
      <BarsAndLine kind="line" />
      <div className="visual-tools">
        <span className="chip chip-mint">Recommended: Line chart</span>
        <span>Change chart: Line | Bar | Area</span>
      </div>
    </VisualFrame>
  );
}

function DashboardVisual() {
  return (
    <VisualFrame title="Revenue by month (Rs.)" label="A sample dashboard with a bar chart">
      <div className="visual-dashboard">
        <ColumnList />
        <BarsAndLine />
      </div>
    </VisualFrame>
  );
}

function SetupVisual() {
  return (
    <VisualFrame title="Predict setup">
      <StatList rows={SETUP} />
    </VisualFrame>
  );
}

function QualityVisual() {
  return (
    <VisualFrame title="Results">
      <StatList rows={QUALITY} />
    </VisualFrame>
  );
}

function PredictionVisual() {
  return (
    <VisualFrame title="Predicted revenue" label="Two what-if scenarios compared">
      <div className="visual-scenarios">
        {SCENARIOS.map(([name, discount, value], index) => (
          <div key={name} className="visual-step" style={{ "--order": index }}>
            <span>{name}</span>
            <span>Discount {discount}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <p className="visual-note visual-step" style={{ "--order": SCENARIOS.length }}>B is Rs. 35,500 higher (+7.4%)</p>
    </VisualFrame>
  );
}

const VISUALS = {
  account: AccountVisual,
  upload: UploadVisual,
  cleaning: CleaningVisual,
  chart: ChartVisual,
  dashboard: DashboardVisual,
  setup: SetupVisual,
  quality: QualityVisual,
  prediction: PredictionVisual,
};

/** Product picture by name, as used in shared/content/site.json. */
export function ProductVisual({ name }) {
  const Visual = VISUALS[name];
  return <Visual />;
}
