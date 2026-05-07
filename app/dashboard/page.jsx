import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import ClientCard from "@/components/dashboard/ClientCard";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: clients } = await supabase
    .from("clients")
    .select("id, name, book_topic, status, current_stage, updated_at")
    .order("updated_at", { ascending: false });

  // Per-client open action items count + last session date.
  const ids = (clients || []).map((c) => c.id);
  let actionCounts = {};
  let lastSessions = {};
  if (ids.length) {
    const { data: actions } = await supabase
      .from("action_items")
      .select("client_id")
      .in("client_id", ids)
      .is("completed_at", null);
    for (const a of actions || []) {
      actionCounts[a.client_id] = (actionCounts[a.client_id] || 0) + 1;
    }
    const { data: ses } = await supabase
      .from("sessions")
      .select("client_id, started_at")
      .in("client_id", ids)
      .order("started_at", { ascending: false });
    for (const s of ses || []) {
      if (!lastSessions[s.client_id]) lastSessions[s.client_id] = s.started_at;
    }
  }

  return (
    <div className="app-shell col" style={{ gap: 16 }}>
      <header className="row" style={{ justifyContent: "space-between" }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="h1">Your clients</h1>
          <span className="muted">Signed in as {user?.email}</span>
        </div>
        <div className="row">
          <Link href="/clients/new"><button className="primary">+ New client</button></Link>
          <form action="/auth/signout" method="post">
            <button type="submit">Sign out</button>
          </form>
        </div>
      </header>

      {(!clients || clients.length === 0) ? (
        <div className="card col" style={{ alignItems: "flex-start" }}>
          <div className="muted">No clients yet.</div>
          <Link href="/clients/new"><button className="primary">Add your first client</button></Link>
        </div>
      ) : (
        <div className="grid">
          {clients.map((c) => (
            <ClientCard
              key={c.id}
              client={c}
              openActions={actionCounts[c.id] || 0}
              lastSessionAt={lastSessions[c.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
