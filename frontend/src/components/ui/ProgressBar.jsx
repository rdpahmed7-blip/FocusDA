/** Progress of a wait; without `value` (0 to 1) its length is unknown and the bar keeps moving. */
export function ProgressBar({ label, value, children }) {
  const known = value !== undefined;
  return (
    <div className="progress">
      <div className="progress-head">
        <p role="status">{label}</p>
        {children}
      </div>
      {known ? (
        <progress max={1} value={value} aria-label={label} />
      ) : (
        <div className="progress-track">
          <div className="progress-fill" />
        </div>
      )}
    </div>
  );
}
