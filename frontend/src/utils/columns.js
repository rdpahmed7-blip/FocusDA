export function columnUnit(columns, name) {
  return columns.find((column) => column.name === name)?.unit ?? null;
}
