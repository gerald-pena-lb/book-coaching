"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function StrategyEditor({ clientId, initial, autoDraft }) {
  const router = useRouter();
  const [stages, setStages] = useState(initial?.stages || []);
  const [systemPrompt, setSystemPrompt] = useState(initial?.system_prompt || "");
  const [pending, setPending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (autoDraft && stages.length === 0 && !systemPrompt) {
      void draft();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function draft() {
    setError(null);
    setDrafting(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/strategy/suggest`, { method: "POST" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Suggest failed");
      }
      const { draft } = await res.json();
      setStages(draft.stages || []);
      setSystemPrompt(draft.system_prompt || "");
    } catch (e) {
      setError(e.message);
    } finally {
      setDrafting(false);
    }
  }

  function updateStage(i, key, val) {
    setStages((p) => p.map((s, j) => (i === j ? { ...s, [key]: val } : s)));
  }

  function updateGoal(stageIdx, goalIdx, val) {
    setStages((p) =>
      p.map((s, j) =>
        stageIdx === j ? { ...s, goals: s.goals.map((g, k) => (goalIdx === k ? val : g)) } : s
      )
    );
  }

  function updateQ(stageIdx, qIdx, val) {
    setStages((p) =>
      p.map((s, j) =>
        stageIdx === j
          ? { ...s, sample_questions: s.sample_questions.map((q, k) => (qIdx === k ? val : q)) }
          : s
      )
    );
  }

  function addStage() {
    setStages((p) => [...p, { name: "New stage", description: "", goals: [], sample_questions: [] }]);
  }

  function removeStage(i) {
    setStages((p) => p.filter((_, j) => i !== j));
  }

  async function approve() {
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/clients/${clientId}/strategy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stages, system_prompt: systemPrompt }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Approve failed");
      }
      router.push(`/clients/${clientId}`);
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="h2">Coaching strategy</div>
        <div className="row">
          <button onClick={draft} disabled={drafting}>
            {drafting ? "Drafting…" : "Draft with Claude"}
          </button>
          <button className="primary" onClick={approve} disabled={pending || stages.length === 0 || !systemPrompt}>
            {pending ? "Saving…" : "Approve & save"}
          </button>
        </div>
      </div>

      <div className="card col">
        <label className="muted">Per-client coaching system prompt</label>
        <textarea rows={8} value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} />
      </div>

      <div className="col">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="h2">Stages</div>
          <button onClick={addStage}>+ Add stage</button>
        </div>
        {stages.map((s, i) => (
          <div key={i} className="card col">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <input style={{ flex: 1 }} value={s.name} onChange={(e) => updateStage(i, "name", e.target.value)} />
              <button className="danger" onClick={() => removeStage(i)}>Remove</button>
            </div>
            <textarea
              rows={2}
              placeholder="Description"
              value={s.description || ""}
              onChange={(e) => updateStage(i, "description", e.target.value)}
            />
            <div>
              <label className="muted">Goals</label>
              {(s.goals || []).map((g, k) => (
                <input key={k} value={g} onChange={(e) => updateGoal(i, k, e.target.value)} style={{ marginTop: 4 }} />
              ))}
              <button onClick={() => updateStage(i, "goals", [...(s.goals || []), ""])} style={{ marginTop: 6 }}>
                + Add goal
              </button>
            </div>
            <div>
              <label className="muted">Sample questions</label>
              {(s.sample_questions || []).map((q, k) => (
                <input key={k} value={q} onChange={(e) => updateQ(i, k, e.target.value)} style={{ marginTop: 4 }} />
              ))}
              <button
                onClick={() => updateStage(i, "sample_questions", [...(s.sample_questions || []), ""])}
                style={{ marginTop: 6 }}
              >
                + Add question
              </button>
            </div>
          </div>
        ))}
      </div>

      {error && <div style={{ color: "var(--danger)" }}>{error}</div>}
    </div>
  );
}
