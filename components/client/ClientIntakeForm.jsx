"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { INTAKE_FIELDS } from "@/lib/intakeFields";

const initialState = INTAKE_FIELDS.reduce((acc, f) => ({ ...acc, [f.key]: "" }), {});

export default function ClientIntakeForm({ clientId, defaults }) {
  const router = useRouter();
  const [values, setValues] = useState({ ...initialState, ...(defaults || {}) });
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  function update(k, v) {
    setValues((p) => ({ ...p, [k]: v }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const url = clientId ? `/api/clients/${clientId}` : "/api/clients";
      const method = clientId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: values }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `Save failed (${res.status})`);
      }
      const j = await res.json();
      router.push(`/clients/${j.client.id}/strategy?fresh=1`);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="col" onSubmit={onSubmit} style={{ gap: 14 }}>
      {INTAKE_FIELDS.map((f) => (
        <div className="field" key={f.key}>
          <label>{f.label}{f.required && " *"}</label>
          {f.type === "textarea" ? (
            <textarea rows={3} value={values[f.key]} onChange={(e) => update(f.key, e.target.value)} required={f.required} />
          ) : f.type === "select" ? (
            <select value={values[f.key]} onChange={(e) => update(f.key, e.target.value)} required={f.required}>
              <option value="">Select…</option>
              {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          ) : (
            <input type={f.type} value={values[f.key]} onChange={(e) => update(f.key, e.target.value)} required={f.required} />
          )}
        </div>
      ))}
      {error && <div style={{ color: "var(--danger)" }}>{error}</div>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button type="submit" className="primary" disabled={pending}>
          {pending ? "Saving…" : clientId ? "Save and regenerate strategy" : "Save and draft strategy"}
        </button>
      </div>
    </form>
  );
}
