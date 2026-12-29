import { Icon } from "./Icon.jsx";

/** Table with a navy header; `columns` are {key, label, numeric, render}. */
export function DataTable({ caption, columns, rows, rowKey = (row, index) => index, empty }) {
  if (rows.length === 0) {
    return (
      <p className="empty-state">
        <Icon name="search" />
        {empty}
      </p>
    );
  }
  return (
    <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}>
      <table className="data-table">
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
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)}>
              {columns.map(({ key, numeric, render }) => (
                <td key={key} className={numeric ? "numeric" : undefined}>
                  {render ? render(row) : row[key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
