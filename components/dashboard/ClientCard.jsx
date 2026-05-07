import Link from "next/link";

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function ClientCard({ client, openActions, lastSessionAt }) {
  return (
    <Link href={`/clients/${client.id}`} style={{ color: "inherit" }}>
      <div className="card col" style={{ gap: 8, height: "100%" }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="h2">{client.name}</div>
          <span className={`pill ${client.status === "active" ? "active" : ""}`}>{client.status}</span>
        </div>
        <div className="muted" style={{ fontSize: 13 }}>
          {client.book_topic || <em>No book topic yet</em>}
        </div>
        <div className="row" style={{ gap: 16, fontSize: 13 }}>
          <span className="muted">Stage: <b style={{ color: "var(--text)" }}>{client.current_stage || "—"}</b></span>
          <span className="muted">Last session: {fmtDate(lastSessionAt)}</span>
        </div>
        <div className="muted" style={{ fontSize: 13 }}>
          {openActions} open action item{openActions === 1 ? "" : "s"}
        </div>
      </div>
    </Link>
  );
}
