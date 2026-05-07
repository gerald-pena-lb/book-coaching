import Link from "next/link";

function fmt(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

export default function SessionList({ clientId, sessions }) {
  return (
    <div className="card col">
      <div className="h2">Sessions</div>
      {(!sessions || sessions.length === 0) && <div className="muted">No sessions yet.</div>}
      {sessions?.map((s) => (
        <Link key={s.id} href={`/clients/${clientId}/sessions/${s.id}`} style={{ color: "inherit" }}>
          <div className="card" style={{ background: "var(--surface-2)" }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <b>{fmt(s.started_at)}</b>
              <span className="pill">{s.ended_at ? "completed" : "in progress"}</span>
            </div>
            {s.summary && (
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                {s.summary.slice(0, 200)}{s.summary.length > 200 ? "…" : ""}
              </div>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
