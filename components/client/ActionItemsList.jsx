"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ActionItemsList({ clientId, initial }) {
  const router = useRouter();
  const [items, setItems] = useState(initial || []);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);

  async function add() {
    if (!text.trim()) return;
    setPending(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/action-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text, assigned_to: "client" }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "failed");
      setItems((p) => [j.action_item, ...p]);
      setText("");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function toggle(item) {
    const completed_at = item.completed_at ? null : new Date().toISOString();
    const res = await fetch(`/api/clients/${clientId}/action-items`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, completed_at }),
    });
    if (res.ok) {
      setItems((p) => p.map((x) => (x.id === item.id ? { ...x, completed_at } : x)));
    }
  }

  return (
    <div className="card col">
      <div className="h2">Action items</div>
      <div className="row">
        <input value={text} placeholder="Add an action item…" onChange={(e) => setText(e.target.value)} />
        <button className="primary" disabled={pending || !text.trim()} onClick={add}>Add</button>
      </div>
      <div className="col" style={{ gap: 6 }}>
        {items.length === 0 && <div className="muted">None yet.</div>}
        {items.map((a) => (
          <label key={a.id} className="row" style={{ gap: 8 }}>
            <input
              type="checkbox"
              checked={!!a.completed_at}
              onChange={() => toggle(a)}
              style={{ width: "auto" }}
            />
            <span style={{ textDecoration: a.completed_at ? "line-through" : "none" }}>
              {a.description}
            </span>
            <span className="pill">{a.assigned_to}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
