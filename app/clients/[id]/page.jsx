import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import ActionItemsList from "@/components/client/ActionItemsList";
import SessionList from "@/components/client/SessionList";
import InsightsList from "@/components/client/InsightsList";

export const dynamic = "force-dynamic";

export default async function ClientPage({ params }) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: client }, { data: strategy }, { data: actions }, { data: sessions }, { data: insights }] =
    await Promise.all([
      supabase.from("clients").select("*").eq("id", id).single(),
      supabase.from("coaching_strategies").select("stages, system_prompt, version, approved_at")
        .eq("client_id", id).eq("is_active", true).maybeSingle(),
      supabase.from("action_items").select("*").eq("client_id", id)
        .order("completed_at", { ascending: true, nullsFirst: true })
        .order("created_at", { ascending: false }),
      supabase.from("sessions").select("id, started_at, ended_at, summary, prospect_sentiment")
        .eq("client_id", id).order("started_at", { ascending: false }).limit(20),
      supabase.from("client_insights").select("*").eq("client_id", id)
        .order("created_at", { ascending: false }).limit(10),
    ]);

  if (!client) {
    return <div className="app-shell"><div className="card">Client not found.</div></div>;
  }

  return (
    <div className="app-shell col" style={{ gap: 16 }}>
      <header className="row" style={{ justifyContent: "space-between" }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="h1">{client.name}</h1>
          <span className="muted">{client.book_topic || "No book topic yet"}</span>
        </div>
        <div className="row">
          <Link href={`/clients/${id}/strategy`}><button>Edit strategy</button></Link>
          <Link href={`/clients/${id}/edit`}><button>Edit intake</button></Link>
          <Link href={strategy ? `/clients/${id}/live` : `/clients/${id}/strategy`}>
            <button className="primary" disabled={!strategy} title={!strategy ? "Approve a strategy first" : ""}>
              Start live session
            </button>
          </Link>
        </div>
      </header>

      <div className="grid" style={{ gridTemplateColumns: "2fr 1fr" }}>
        <div className="col">
          <SessionList clientId={id} sessions={sessions} />
          <InsightsList insights={insights} />
        </div>
        <div className="col">
          <div className="card col">
            <div className="h2">Strategy</div>
            {strategy ? (
              <>
                <div className="muted" style={{ fontSize: 13 }}>
                  v{strategy.version} · approved {new Date(strategy.approved_at).toLocaleDateString()}
                </div>
                <div className="col" style={{ gap: 4, marginTop: 4 }}>
                  {strategy.stages.map((s, i) => (
                    <div key={i} className="row">
                      <span className={`pill ${client.current_stage === s.name ? "active" : ""}`}>{s.name}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="muted">No active strategy. <Link href={`/clients/${id}/strategy`}>Create one</Link>.</div>
            )}
          </div>
          <ActionItemsList clientId={id} initial={actions || []} />
        </div>
      </div>
    </div>
  );
}
