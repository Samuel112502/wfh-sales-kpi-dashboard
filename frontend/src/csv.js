// Quote a value if it contains a comma, quote or line break, doubling any
// quotes inside: the standard CSV rule, so "Latte, large" stays one cell.
function cell(value) {
  const s = value == null ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Build a CSV from `rows` using `columns` ({ key, label }) and download it.
export function downloadCsv(filename, columns, rows) {
  const lines = [
    columns.map((c) => cell(c.label)).join(","),
    ...rows.map((r) => columns.map((c) => cell(r[c.key])).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}