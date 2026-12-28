import { PageTemplate } from "../../templates/page/PageTemplate.jsx";

export function ManualPage() {
  return (
    <PageTemplate
      title="User Manual"
      subtitle="Step-by-step guide to using FocusDA."
    >
      <div className="surface-card">
        <h2 className="section-heading">1. Upload & clean</h2>
        <p>Upload a .csv or .xlsx file with at least 50 usable rows. FocusDA trims headers, flags outliers, and removes duplicates without storing your original upload.</p>

        <h2 className="section-heading">2. Dashboard builder</h2>
        <p>Pick 1 or 2 attributes to generate recommended charts. Export visuals as PNG or PDF.</p>

        <h2 className="section-heading">3. Predict setup & results</h2>
        <p>Pick a label and input columns (date columns are dashboard-only). FocusDA trains multiple models in a 60-second budget and selects the best performer.</p>

        <h2 className="section-heading">4. Predictions & formulas</h2>
        <p>Run single predictions, upload a batch file, or compare what-if scenarios using Excel-style formulas and lookup tables.</p>
      </div>
    </PageTemplate>
  );
}
