/** Progress of a wait whose length is unknown. */
export function ProgressBar({ label }) {
  return (
    <div className="progress" role="status">
      <p>{label}</p>
      <div className="progress-track">
        <div className="progress-fill" />
      </div>
    </div>
  );
}
