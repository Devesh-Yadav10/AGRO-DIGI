/* Browser-local expense CSV serialization and download. */
(function (root) {
  'use strict';

  const HEADER = 'Date,Description,Category,Amount (Rs)';

  function textCell(value) {
    let text = String(value ?? '');
    // Spreadsheet clients can interpret formula markers, even after whitespace.
    // Quote the CSV field and prefix risky text with an apostrophe.
    if (/^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text)) {
      text = "'" + text;
    }
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function amountCell(value) {
    // Preserve numeric amounts for spreadsheet calculations. Treat unexpected
    // stored values as text rather than allowing them to introduce CSV formulas.
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : textCell(value);
  }

  function serialize(expenses) {
    const rows = expenses.map(entry => [
      textCell(entry.date),
      textCell(entry.desc),
      textCell(entry.category),
      amountCell(entry.amount)
    ].join(','));
    return [HEADER, ...rows].join('\r\n') + '\r\n';
  }

  function download(expenses) {
    if (!expenses.length) return false;
    const blob = new root.Blob(['\uFEFF', serialize(expenses)], { type: 'text/csv;charset=utf-8' });
    const url = root.URL.createObjectURL(blob);
    const link = root.document.createElement('a');
    link.href = url;
    link.download = 'agriportal_expenses.csv';
    try {
      root.document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();
      // Give the browser time to consume the object URL before revoking it.
      root.setTimeout(() => root.URL.revokeObjectURL(url), 1000);
    }
    return true;
  }

  root.AgriExpenseCsv = Object.freeze({ serialize, download });
})(window);
