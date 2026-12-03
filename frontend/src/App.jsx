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

// The dashboard opens on this month: year and month as text, e.g. "2026" and "12".
function currentPeriod() {
  const d = new Date();
  return { year: String(d.getFullYear()), quarter: "", month: String(d.getMonth() + 1) };
}

// Short label for file names, e.g. "2026-12", "2026-Q4", "2026", "all-years-12".
function periodLabel({ year, quarter, month }) {
  const parts = [year || "all-years"];
  if (quarter) parts.push(`Q${quarter}`);
  if (month) parts.push(month.padStart(2, "0"));
  return parts.join("-");
}

export default function App() {
  const [filters, setFilters] = useState({ ...currentPeriod(), category: "", channel: "" });
  const [options, setOptions] = useState({ categories: [], channels: [], years: [] });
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
        // Pace is per single month: it needs both a year and a month.
        filters.year && filters.month
          ? api.getPace(`${filters.year}-${filters.month.padStart(2, "0")}`)
          : null,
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

      <TargetsPanel filters={filters} onSaved={load} />

      <SalesTable sales={sales} period={periodLabel(filters)} onDeleted={load} />
    </div>
  );
}
