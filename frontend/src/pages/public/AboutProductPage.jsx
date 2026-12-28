import { PageTemplate } from "../../templates/page/PageTemplate.jsx";

export function AboutProductPage() {
  return (
    <PageTemplate
      title="About FocusDA"
      subtitle="Web-based virtual data analyst for business teams."
    >
      <div className="surface-card">
        <h2 className="section-heading">How it works</h2>
        <ol>
          <li>Upload a CSV or Excel file (up to 10 MB and 50,000 rows) for automatic cleaning.</li>
          <li>Explore trends with recommended charts and export PNG or PDF visuals.</li>
          <li>Select a target column to train and compare from-scratch ML models in under a minute.</li>
          <li>Run single, batch, or formula-powered what-if predictions.</li>
        </ol>
      </div>
    </PageTemplate>
  );
}
