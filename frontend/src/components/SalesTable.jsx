import React from "react";
import * as api from "../api.js";
import { rm } from "../format.js";
import { downloadCsv } from "../csv.js";

// Columns in the downloaded CSV: which field to read, and its heading.
const CSV_COLUMNS = [
  { key: "sale_date", label: "Date" },
  { key: "product", label: "Product" },
  { key: "category", label: "Category" },
  { key: "channel", label: "Channel" },
  { key: "quantity", label: "Quantity" },
  { key: "unit_price", label: "Unit Price (RM)" },
  { key: "discount_pct", label: "Discount %" },
  { key: "net_amount", label: "Net Amount (RM)" },
  { key: "status", label: "Status" },
];

export default function SalesTable({ sales, month, onDeleted }) {
  const exportCsv = () =>
    downloadCsv(`sales-${month || "all-months"}.csv`, CSV_COLUMNS, sales);

  const remove = async (id) => {
    if (!confirm("Delete this sale?")) return;
    await api.deleteSale(id);
    onDeleted();
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Sales ({sales.length})</h2>
        <button onClick={exportCsv} disabled={sales.length === 0}>
          Download CSV
        </button>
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
