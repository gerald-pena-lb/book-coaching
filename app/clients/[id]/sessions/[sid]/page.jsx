import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function fmt(iso) {
  return iso ? new Date(iso).toLocaleString() : "—";
}

export default async function SessionReview({ params }) {
  const { id, sid } = await params;
  const supabase = await createClient();

  const [{ data: session }, { data: messages }, { data: actions }, { data: insights }, { data: client }] =
    await Promise.all([
      supabase.from("sessions").select("*").eq("id", sid).single(),
      supabase.from("session_messages").select("*").eq("session_id", sid).order("created_at", { ascending: true }),
      supabase.from("action_items").select("*").eq("session_id", sid),
      supabase.from("client_insights").select("*").eq("session_id", sid),
      supabase.from("clients").select("name").eq("id", id).single(),
    ]);

  if (!session) {
    return <div className="app-shell"><div className="card">Session not found.</div></div>;
  }

  return (
    <div className="app-shell col" style={{ gap: 14 }}>
      <header className="row" style={{ justifyContent: "space-between" }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="h1">{client?.name} — session</h1>
          <span className="muted">{fmt(session.started_at)} → {fmt(session.ended_at)}</span>
        </div>
        <Link href={`/clients/${id}`}><button>Back to client</button></Link>
      </header>

      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="card col">
          <div className="h2">Summary</div>
          <div>{session.summary || <span className="muted">No summary yet — finalize the session to generate one.</span>}</div>
          {session.prospect_sentiment && (
            <div><span className="pill">{session.prospect_sentiment}</span></div>
          )}
          {session.suggested_next_focus && (
            <div className="card" style={{ background: "var(--surface-2)" }}>
              <b>Next session focus</b>
              <div>{session.suggested_next_focus}</div>
            </div>
          )}
        </div>

        <div className="card col">
          <div className="h2">Action items from this session</div>
          {(!actions || actions.length === 0) ? <div className="muted">None.</div> : (
            <ul>{actions.map((a) => (
              <li key={a.id} style={{ textDecoration: a.completed_at ? "line-through" : "none" }}>
                {a.description} <span className="pill">{a.assigned_to}</span>
              </li>
            ))}</ul>
          )}

          <div className="h2" style={{ marginTop: 8 }}>Insights</div>
          {(!insights || insights.length === 0) ? <div className="muted">None.</div> : (
            <ul>{insights.map((i) => <li key={i.id}>{i.insight_text}</li>)}</ul>
          )}
        </div>
      </div>

      <div className="card col">
        <div className="h2">Transcript</div>
        {(!messages || messages.length === 0) ? <div className="muted">No transcript saved.</div> : (
          <div style={{ maxHeight: 500, overflowY: "auto" }}>
            {messages.map((m) => (
              <div key={m.id} className={`transcript-line ${m.speaker}`}>
                <span className="speaker">{m.speaker}:</span><span>{m.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
