import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LiveSessionView from "./LiveSessionView";

export const dynamic = "force-dynamic";

export default async function LivePage({ params }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).single();
  if (!client) redirect("/dashboard");

  const { data: strategy } = await supabase
    .from("coaching_strategies").select("stages, system_prompt")
    .eq("client_id", id).eq("is_active", true).maybeSingle();
  if (!strategy) redirect(`/clients/${id}/strategy`);

  const { data: coach } = await supabase
    .from("coaches").select("voice_calibration_text")
    .eq("user_id", user.id).maybeSingle();

  const { data: openActionsRows } = await supabase
    .from("action_items").select("description")
    .eq("client_id", id).is("completed_at", null);
  const { data: recentSessions } = await supabase
    .from("sessions").select("summary")
    .eq("client_id", id).not("summary", "is", null)
    .order("started_at", { ascending: false }).limit(3);
  const { data: insightsRows } = await supabase
    .from("client_insights").select("insight_text")
    .eq("client_id", id).order("created_at", { ascending: false }).limit(5);

  // Create a session row immediately so messages can be persisted as they stream.
  const { data: session, error } = await supabase
    .from("sessions")
    .insert({
      client_id: id,
      coach_id: user.id,
      stage_at_start: client.current_stage || strategy.stages[0]?.name,
    })
    .select().single();
  if (error) {
    return <div className="app-shell"><div className="card">Failed to start session: {error.message}</div></div>;
  }

  return (
    <LiveSessionView
      client={client}
      strategy={strategy}
      sessionId={session.id}
      initialStage={client.current_stage || strategy.stages[0]?.name}
      calibrationText={coach?.voice_calibration_text || ""}
      memory={{
        summaries: (recentSessions || []).map((s) => s.summary).filter(Boolean),
        openActions: (openActionsRows || []).map((a) => a.description),
        insights: (insightsRows || []).map((i) => i.insight_text),
      }}
    />
  );
}
