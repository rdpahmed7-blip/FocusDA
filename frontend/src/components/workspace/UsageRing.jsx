/** Ring filled to the share of analyses used; the numbers stand beside it as text. */
export function UsageRing({ used, limit }) {
  const share = Math.min(100, (used / limit) * 100);
  return (
    <svg className="ring usage-ring" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="16" />
      <circle
        className="ring-value"
        cx="20"
        cy="20"
        r="16"
        pathLength="100"
        strokeDasharray={`${share} 100`}
      />
    </svg>
  );
}
