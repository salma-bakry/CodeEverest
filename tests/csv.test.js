const { buildCsv, escapeCell } = require('../src/services/csv.service');

const COLUMNS = [
  { header: 'Full name', key: 'fullName' },
  { header: 'Email', key: 'email' },
];

describe('csv.service', () => {
  test('M5-UT-12 starts with a UTF-8 byte order mark so Excel reads it correctly', () => {
    expect(buildCsv([], COLUMNS).charCodeAt(0)).toBe(0xfeff);
  });

  test('M5-UT-13 writes the header row and one line per row with CRLF endings', () => {
    const csv = buildCsv([{ fullName: 'Sara', email: 'sara@example.com' }], COLUMNS);
    expect(csv).toBe('\uFEFFFull name,Email\r\nSara,sara@example.com\r\n');
  });

  test('M5-UT-14 wraps a value with a comma or quote and doubles the quotes', () => {
    expect(escapeCell('Hassan, "Sara"')).toBe('"Hassan, ""Sara"""');
  });

  test('M5-UT-15 blocks spreadsheet formula injection by adding an apostrophe', () => {
    expect(escapeCell('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(escapeCell('+1 555')).toBe("'+1 555");
  });

  test('M5-UT-16 empty values become empty cells and dates become ISO text', () => {
    expect(escapeCell(null)).toBe('');
    expect(escapeCell(new Date('2026-12-18T00:00:00.000Z'))).toBe('2026-12-18T00:00:00.000Z');
  });
});
