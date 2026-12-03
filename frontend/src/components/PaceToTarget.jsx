import React from "react";
import { monthLabel, rm, pct } from "../format.js";

const STATUS = {
  on_track: { label: "On track", className: "on-track" },
  at_risk: { label: "At risk", className: "at-risk" },
};

// Why there is no on-track/at-risk verdict, when there isn't one.
function noStatusReason(p) {
  if (p.period === "future") return "Month hasn't started — nothing to project yet.";
  if (!p.target) return "No target set for this month.";
  return null;
}

export default function PaceToTarget({ pace }) {
  if (!pace) {
    return (
      <div className="panel">
        <h2>Pace to Target</h2>
        <p className="muted">Pick a year and a month to see its pace to target.</p>
      </div>
    );
  }

  const status = STATUS[pace.status];
  const gap = pace.pace_gap;
  const gapText = gap == null ? "—" : `${gap >= 0 ? "+" : "−"}${rm(Math.abs(gap))}`;
  const projectedLabel = pace.period === "past" ? "Month-end revenue (actual)" : "Projected month-end";

  const metrics = [
    { label: "Month-to-date revenue", value: rm(pace.mtd_revenue) },
    { label: "Days elapsed", value: `${pace.days_elapsed} / ${pace.days_in_month}` },
    { label: projectedLabel, value: pace.projected_revenue == null ? "N/A" : rm(pace.projected_revenue) },
    { label: "Target", value: rm(pace.target) },
    { label: "Pace vs target", value: `${gapText} · ${pct(pace.pace_pct)}` },
  ];

  return (
    <div className="panel">
      <div className="pace-head">
        <h2>Pace to Target · {monthLabel(pace.month)}</h2>
        {status ? (
          <span className={`pace-status ${status.className}`}>{status.label}</span>
        ) : (
          <span className="pace-status">N/A</span>
        )}
      </div>

      <div className="pace-grid">
        {metrics.map((m) => (
          <div key={m.label}>
            <div className="pace-value">{m.value}</div>
            <div className="kpi-label">{m.label}</div>
          </div>
        ))}
      </div>

      <p className="muted pace-note">
        {noStatusReason(pace) ||
          (pace.period === "past"
            ? "Month is over — figures are final."
            : `Run-rate forecast as of ${pace.today} (Malaysia time).`)}{" "}
        All categories and channels.
      </p>
    </div>
  );
}
