import { PageTemplate } from "../../templates/page/PageTemplate.jsx";

const TEAM = [
  { name: "Basit Ali", role: "UI/UX Designer & QA Lead" },
  { name: "Ahmad Bilal", role: "Lead Developer" },
  { name: "M. Abdullah Mirza", role: "ML Engineer" },
  { name: "Ghulam Farid", role: "Product Manager" },
  { name: "M. Zohaib", role: "Requirements & Deployment Engineer" },
];

export function TeamPage() {
  return (
    <PageTemplate
      title="Founding Team"
      subtitle="BS Data Science, Fall 2026 — Section DE2."
    >
      <div className="cleaning-grid">
        {TEAM.map((member) => (
          <div key={member.name} className="stat-card">
            <strong className="stat-label">{member.name}</strong>
            <span>{member.role}</span>
          </div>
        ))}
      </div>
    </PageTemplate>
  );
}
