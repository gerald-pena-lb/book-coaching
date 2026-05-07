"use client";

import { useState } from "react";

export default function ClientMemoryPanel({ summaries, openActions, insights }) {
  const [open, setOpen] = useState(false);
  const has = (summaries?.length || openActions?.length || insights?.length) > 0;
  if (!has) return null;
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="h2">Client memory</div>
        <button onClick={() => setOpen((p) => !p)}>{open ? "Hide" : "Show"}</button>
      </div>
      {open && (
        <div className="col" style={{ marginTop: 8, gap: 12 }}>
          {summaries?.length > 0 && (
            <div>
              <b>Recent summaries</b>
              <ul>{summaries.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </div>
          )}
          {openActions?.length > 0 && (
            <div>
              <b>Open action items</b>
              <ul>{openActions.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </div>
          )}
          {insights?.length > 0 && (
            <div>
              <b>Recent insights</b>
              <ul>{insights.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
