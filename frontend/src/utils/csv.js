const FIELD = /("(?:[^"]|"")*"|[^",\r\n]*)(,|\r?\n|$)/g;

/** Read CSV text into a list of row objects keyed by the header names. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  for (const [match, field, separator] of text.trim().matchAll(FIELD)) {
    if (match === "" && row.length === 0) break;
    row.push(field.startsWith('"') ? field.slice(1, -1).replaceAll('""', '"') : field);
    if (separator !== ",") {
      rows.push(row);
      row = [];
    }
  }
  const [headers = [], ...records] = rows;
  return {
    headers,
    rows: records.map((record) =>
      Object.fromEntries(headers.map((header, index) => [header, record[index]]))
    ),
  };
}
