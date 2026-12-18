// UTF-8 byte order mark: makes Excel and Google Sheets read Arabic and accents correctly
const BOM = '\uFEFF';

// Starts with these characters = a spreadsheet may run it as a formula
const FORMULA_START = /^[=+\-@\t\r]/;

function formatCell(value) {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date ? value.toISOString() : String(value);
  // Stops user-entered text such as "=HYPERLINK(...)" from running in Excel
  return FORMULA_START.test(text) ? `'${text}` : text;
}

// Wraps a cell in quotes when it has a comma, quote or line break
function escapeCell(value) {
  const text = formatCell(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// columns: [{ header: 'Full name', key: 'fullName' }, ...]
function buildCsv(rows, columns) {
  const headerLine = columns.map((column) => escapeCell(column.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((column) => escapeCell(row[column.key])).join(',')
  );
  return BOM + [headerLine, ...dataLines].join('\r\n') + '\r\n';
}

module.exports = { buildCsv, formatCell, escapeCell };
