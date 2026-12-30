const ROWS = [0, 1, 2, 3, 4];
const COLS = [0, 1, 2, 3];

/** A spreadsheet waiting for an answer. */
export function WaitingIllustration() {
  return (
    <svg className="illustration" viewBox="0 0 440 300" aria-hidden="true">
      <rect x="30" y="50" width="280" height="200" rx="12" className="ill-surface" />
      {ROWS.map((row) =>
        COLS.map((col) => (
          <rect
            key={`${row}-${col}`}
            x={50 + col * 62}
            y={70 + row * 34}
            width="50"
            height="20"
            rx="4"
            className={`ill-cell ${row === 0 ? "ill-navy" : "ill-line"}`}
            style={{ "--order": row + col }}
          />
        ))
      )}
      <circle cx="334" cy="110" r="58" className="ill-gold" />
      <path d="M334 110l24 14" className="ill-stroke" />
      <path d="M334 110V74" className="ill-stroke ill-hand" />
    </svg>
  );
}

/** One path from a spreadsheet to a chart and a prediction. */
export function PathIllustration() {
  return (
    <svg className="illustration" viewBox="0 0 440 300" aria-hidden="true">
      <path d="M70 210C140 210 130 90 220 120S310 200 380 80" className="ill-path" pathLength="1" />
      <g transform="translate(26 166)">
        <g className="ill-tile" style={{ "--order": 0 }}>
          <rect width="88" height="88" rx="12" className="ill-surface" />
          <path d="M18 28h52M18 44h52M18 60h52M36 18v52" className="ill-stroke" />
        </g>
      </g>
      <g transform="translate(176 76)">
        <g className="ill-tile" style={{ "--order": 1 }}>
          <rect width="88" height="88" rx="12" className="ill-surface" />
          <path d="M24 66V48M44 66V34M64 66V22" className="ill-bars" />
        </g>
      </g>
      <g transform="translate(336 36)">
        <g className="ill-tile" style={{ "--order": 2 }}>
          <rect width="88" height="88" rx="12" className="ill-navy" />
          <path d="M20 62l16-16 12 10 22-28M54 28h16v16" className="ill-mint" />
        </g>
      </g>
    </svg>
  );
}
