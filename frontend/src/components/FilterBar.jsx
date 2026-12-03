import React from "react";
import { MONTH_NAMES } from "../format.js";

const QUARTERS = [1, 2, 3, 4];

export default function FilterBar({ filters, options, onChange }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });

  // Picking a quarter clears a month outside it, so the two never disagree.
  const setQuarter = (e) => {
    const quarter = e.target.value;
    const month = Number(filters.month);
    const outside = quarter && month && Math.ceil(month / 3) !== Number(quarter);
    onChange({ ...filters, quarter, month: outside ? "" : filters.month });
  };

  // January–December, or only the chosen quarter's three months.
  const months = MONTH_NAMES.map((name, i) => ({ value: String(i + 1), name })).filter(
    (m) => !filters.quarter || Math.ceil(Number(m.value) / 3) === Number(filters.quarter)
  );

  return (
    <div className="filter-bar">
      <label>
        Year
        <select value={filters.year} onChange={set("year")}>
          <option value="">All years</option>
          {options.years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </label>

      <label>
        Quarter
        <select value={filters.quarter} onChange={setQuarter}>
          <option value="">All quarters</option>
          {QUARTERS.map((q) => (
            <option key={q} value={String(q)}>
              Quarter {q}
            </option>
          ))}
        </select>
      </label>

      <label>
        Month
        <select value={filters.month} onChange={set("month")}>
          <option value="">All months</option>
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Category
        <select value={filters.category} onChange={set("category")}>
          <option value="">All categories</option>
          {options.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <label>
        Channel
        <select value={filters.channel} onChange={set("channel")}>
          <option value="">All channels</option>
          {options.channels.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}