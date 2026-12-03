import React, { useCallback, useEffect, useState } from "react";
import * as api from "./api.js";
import FilterBar from "./components/FilterBar.jsx";
import KpiCards from "./components/KpiCards.jsx";
import Breakdown from "./components/Breakdown.jsx";
import AddSaleForm from "./components/AddSaleForm.jsx";
import SalesTable from "./components/SalesTable.jsx";
import PaceToTarget from "./components/PaceToTarget.jsx";
import TargetsPanel from "./components/TargetsPanel.jsx";

// Start with the user's last choice; on a first visit, follow the computer's setting.
function initialTheme() {
  const saved = localStorage.getItem("theme");
  if (saved) return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function App() {
  const [filters, setFilters] = useState({ month: currentMonth(), category: "", channel: "" });
  const [options, setOptions] = useState({ categories: [], channels: [], months: [] });
  const [summary, setSummary] = useState(null);
  const [sales, setSales] = useState([]);
  const [pace, setPace] = useState(null);
  const [error, setError] = useState(null);
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [s, list, p] = await Promise.all([
        api.getSummary(filters),
        api.getSales(filters),
        // Pace is per month, so there is nothing to show for "All months".
        filters.month ? api.getPace(filters.month) : null,
      ]);
      setSummary(s);
      setSales(list);
      setPace(p);
    } catch (e) {
      setError(String(e.message || e));
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.getFilters().then(setOptions).catch(() => {});
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Sales KPI Dashboard</h1>
          <p className="subtitle">Ops finance overview · all amounts in RM</p>
        </div>
        <button
          className="theme-toggle"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? "☀ Light" : "🌙 Dark"}
        </button>
      </header>

      {error && <div className="error">API error: {error}</div>}

      <FilterBar filters={filters} options={options} onChange={setFilters} />

      {summary && <KpiCards summary={summary} />}

      {summary && <PaceToTarget pace={pace} />}

      {summary && (
        <div className="grid-2">
          <Breakdown title="Revenue by Category" rows={summary.by_category} labelKey="category" />
          <Breakdown title="Revenue by Channel" rows={summary.by_channel} labelKey="channel" />
        </div>
      )}

      <AddSaleForm options={options} onCreated={load} />

      <TargetsPanel onSaved={load} />

      <SalesTable sales={sales} month={filters.month} onDeleted={load} />
    </div>
  );
}
