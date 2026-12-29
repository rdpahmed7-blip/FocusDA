export function StatCard({ label, value, note, large = false }) {
  return (
    <div className={`stat-card ${large ? "stat-card-large" : ""}`}>
      <p>{label}</p>
      <p className="stat-value">{value}</p>
      {note ? <p className="helper-text">{note}</p> : null}
    </div>
  );
}
