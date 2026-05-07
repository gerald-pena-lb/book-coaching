export default function InsightsList({ insights }) {
  return (
    <div className="card col">
      <div className="h2">Recent insights</div>
      {(!insights || insights.length === 0) && <div className="muted">None yet.</div>}
      {insights?.map((i) => (
        <div key={i.id} style={{ borderBottom: "1px dashed var(--border)", padding: "6px 0" }}>
          <div>{i.insight_text}</div>
          <div className="muted" style={{ fontSize: 12 }}>
            {i.source} · {new Date(i.created_at).toLocaleDateString()}
          </div>
        </div>
      ))}
    </div>
  );
}
