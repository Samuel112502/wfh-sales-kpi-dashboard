import React, { useEffect, useState } from "react";
import * as api from "../api.js";
import { monthLabel, rm } from "../format.js";

export default function TargetsPanel({ filters, onSaved }) {
  const { year, quarter, month: filterMonth } = filters;
  const [targets, setTargets] = useState([]);
  const [month, setMonth] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const loadTargets = () =>
    api.getTargets({ year, quarter, month: filterMonth }).then(setTargets).catch(() => {});

  // Reload whenever the period in the filter bar changes.
  useEffect(() => {
    loadTargets();
  }, [year, quarter, filterMonth]);

  const total = targets.reduce((sum, t) => sum + t.target_amount, 0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.saveTarget(month, Number(amount));
      setAmount("");
      await loadTargets();
      onSaved();
    } catch (err) {
      alert("Failed to save target: " + (err.message || err));
    } finally {
      setBusy(false);
    }
  };

  // Clicking Edit fills the form, so changing an existing target is one click.
  const edit = (t) => {
    setMonth(t.month);
    setAmount(String(t.target_amount));
  };

  return (
    <div className="panel add-form">
      <h2>Monthly Targets</h2>

      <form onSubmit={submit}>
        <div className="form-grid">
          <label>
            Month
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </label>
          <label>
            Target (RM)
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </label>
        </div>
        <button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save Target"}
        </button>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Month</th>
              <th className="num">Target</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {targets.map((t) => (
              <tr key={t.month}>
                <td>{monthLabel(t.month)}</td>
                <td className="num">{rm(t.target_amount)}</td>
                <td>
                  <button className="link-btn" onClick={() => edit(t)}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{targets.length ? "Total for this period" : "No targets in this period"}</td>
              <td className="num">{targets.length ? rm(total) : ""}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}