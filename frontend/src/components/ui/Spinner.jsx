export function Spinner({ label }) {
  return (
    <span className="spinner-wrap" role={label ? "status" : undefined}>
      <span className="spinner" aria-hidden="true" />
      {label}
    </span>
  );
}
