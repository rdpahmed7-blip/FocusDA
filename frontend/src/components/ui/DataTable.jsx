import { useState } from "react";
import { formatNumber } from "../../utils/format.js";
import { Button } from "./Button.jsx";
import { Icon } from "./Icon.jsx";

const PAGE_SIZE = 25;

function Pager({ page, pages, total, onChange }) {
  const first = page * PAGE_SIZE + 1;
  const last = Math.min(total, first + PAGE_SIZE - 1);
  return (
    <div className="table-pager">
      <p role="status">
        {formatNumber(first)} to {formatNumber(last)} of {formatNumber(total)}
      </p>
      <Button variant="secondary" disabled={page === 0} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <Button variant="secondary" disabled={page === pages - 1} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}

/**
 * W7: table with a navy header, 25 rows a page; `columns` are {key, label, numeric, render}.
 * `stacked` turns each row into a card on phones.
 */
export function DataTable({
  caption,
  columns,
  rows,
  rowKey = (row, index) => index,
  rowClass = () => undefined,
  empty,
  emptyAction,
  stacked = false,
}) {
  const [chosenPage, setChosenPage] = useState(0);
  const pages = Math.ceil(rows.length / PAGE_SIZE);
  // A search can leave fewer pages than the one that was open.
  const page = Math.min(chosenPage, Math.max(0, pages - 1));
  const start = page * PAGE_SIZE;

  if (rows.length === 0) {
    return (
      <div className="empty-state">
        <Icon name="search" />
        <p>{empty}</p>
        {emptyAction}
      </div>
    );
  }
  return (
    <div>
      <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}>
        <table className={`data-table ${stacked ? "data-table-stacked" : ""}`}>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map(({ key, label, numeric }) => (
                <th key={key} scope="col" className={numeric ? "numeric" : undefined}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(start, start + PAGE_SIZE).map((row, index) => (
              <tr key={rowKey(row, start + index)} className={rowClass(row)} style={{ "--order": index }}>
                {columns.map(({ key, label, numeric, render }) => (
                  <td key={key} className={numeric ? "numeric" : undefined} data-label={label}>
                    {render ? render(row) : row[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 ? (
        <Pager page={page} pages={pages} total={rows.length} onChange={setChosenPage} />
      ) : null}
    </div>
  );
}
