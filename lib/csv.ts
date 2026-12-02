/** Quote literal text and neutralise spreadsheet formulas in downloaded CSVs. */
export function csvTextCell(value: string): string {
  const literal = /^[\s]*[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return `"${literal.replace(/"/g, '""')}"`;
}
