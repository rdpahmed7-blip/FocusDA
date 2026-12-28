import { Link } from "react-router-dom";
import { PageTemplate } from "../../templates/page/PageTemplate.jsx";

export function HomePage() {
  return (
    <PageTemplate
      title="From Hindsight to Foresight."
      subtitle="Your spreadsheet already knows. Just ask it."
    >
      <div className="surface-card">
        <p>
          FocusDA turns a CSV or Excel sheet into an interactive dashboard and a trained
          predictive model—without writing any code.
        </p>
        <div className="step-actions">
          <Link className="btn btn-primary" to="/signup">
            Get started
          </Link>
          <Link className="btn btn-secondary" to="/about-product">
            About product
          </Link>
          <Link className="btn btn-secondary" to="/manual">
            User manual
          </Link>
        </div>
      </div>
    </PageTemplate>
  );
}
