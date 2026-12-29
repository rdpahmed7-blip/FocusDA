import { formatNumber } from "../../utils/format.js";

/** Counts of each actual class against the predicted one; darker cells hold more rows. */
export function ConfusionMatrix({ labels, counts }) {
  const highest = Math.max(1, ...counts.flat());
  return (
    <section className="card">
      <h2>Confusion matrix</h2>
      <p className="helper-text">Rows: actual. Columns: predicted.</p>
      <div className="table-scroll" role="region" aria-label="Confusion matrix" tabIndex={0}>
        <table className="matrix">
          <thead>
            <tr>
              <td />
              {labels.map((label) => (
                <th key={label} scope="col">
                  {String(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {counts.map((row, rowIndex) => (
              <tr key={labels[rowIndex]}>
                <th scope="row">{String(labels[rowIndex])}</th>
                {row.map((count, index) => (
                  <td
                    key={labels[index]}
                    className={index === rowIndex ? "matrix-correct" : undefined}
                    style={{ "--share": `${(count / highest) * 100}%` }}
                  >
                    {formatNumber(count)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="matrix-legend">
        <span className="matrix-key matrix-key-correct" /> Correct
        <span className="matrix-key" /> Wrong
      </p>
    </section>
  );
}
