import React from "react";
import * as api from "../api.js";
import { rm } from "../format.js";
import { downloadCsv } from "../csv.js";
import { downloadExcel } from "../excel.js";
import DownloadMenu from "./DownloadMenu.jsx";

// Columns in downloaded files: which field to read, its heading, and (Excel
// only) a number format and a width in characters.
const EXPORT_COLUMNS = [
  { key: "sale_date", label: "Date", width: 12 },
  { key: "product", label: "Product", width: 18 },
  { key: "category", label: "Category", width: 15 },
  { key: "channel", label: "Channel", width: 10 },
  { key: "quantity", label: "Quantity" },
  { key: "unit_price", label: "Unit Price (RM)", format: "#,##0.00", width: 15 },
  { key: "discount_pct", label: "Discount %", width: 11 },
  { key: "net_amount", label: "Net Amount (RM)", format: "#,##0.00", width: 16 },
  { key: "status", label: "Status", width: 11 },
];

export default function SalesTable({ sales, period, onDeleted }) {
  const exportCsv = () => downloadCsv(`sales-${period}.csv`, EXPORT_COLUMNS, sales);

  const exportExcel = async () => {
    try {
      await downloadExcel(`sales-${period}.xlsx`, EXPORT_COLUMNS, sales);
    } catch (err) {
      alert("Failed to create the Excel file: " + (err.message || err));
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this sale?")) return;
    await api.deleteSale(id);
    onDeleted();
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Sales ({sales.length})</h2>
        <DownloadMenu disabled={sales.length === 0} onCsv={exportCsv} onExcel={exportExcel} />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Product</th>
              <th>Category</th>
              <th>Channel</th>
              <th className="num">Qty</th>
              <th className="num">Unit</th>
              <th className="num">Disc %</th>
              <th className="num">Net Amount</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id} className={s.status === "refunded" ? "refunded" : ""}>
                <td>{s.sale_date}</td>
                <td>{s.product}</td>
                <td>{s.category}</td>
                <td>{s.channel}</td>
                <td className="num">{s.quantity}</td>
                <td className="num">{rm(s.unit_price)}</td>
                <td className="num">{s.discount_pct}</td>
                <td className="num">{rm(s.net_amount)}</td>
                <td>
                  <span className={`badge ${s.status}`}>{s.status}</span>
                </td>
                <td>
                  <button className="link-btn" onClick={() => remove(s.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
