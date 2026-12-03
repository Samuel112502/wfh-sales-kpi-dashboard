// Build an .xlsx from `rows` using `columns` ({ key, label, format, width })
// and download it. The library is loaded only when someone picks Excel, so
// the dashboard itself opens as fast as before.
export async function downloadExcel(filename, columns, rows) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const sheetColumns = columns.map((c) => ({
    header: { value: c.label, fontWeight: "bold" },
    cell: (row) => ({ value: row[c.key] ?? null, ...(c.format && { format: c.format }) }),
    width: c.width,
  }));
  await writeExcelFile(rows, { columns: sheetColumns, stickyRowsCount: 1 }).toFile(filename);
}