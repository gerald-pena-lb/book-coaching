import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { finalizeSession } from "@/lib/ai/sessionFinalizer";

export const maxDuration = 60;

export async function POST(_req, { params }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: session, error: sErr } = await supabase
    .from("sessions").select("*").eq("id", id).single();
  if (sErr) return NextResponse.json({ error: sErr.message }, { status: 404 });

  const { data: messages } = await supabase
    .from("session_messages").select("speaker, text, created_at")
    .eq("session_id", id).order("created_at", { ascending: true });

  if (!messages?.length) {
    // Mark ended even if empty — coach may have stopped before any speech.
    await supabase.from("sessions")
      .update({ ended_at: new Date().toISOString() }).eq("id", id);
    return NextResponse.json({ ok: true, empty: true });
  }

  const transcript = messages.map((m) => `${m.speaker}: ${m.text}`).join("\n");

  const { data: strategy } = await supabase
    .from("coaching_strategies").select("system_prompt")
    .eq("client_id", session.client_id).eq("is_active", true).maybeSingle();

  let debrief;
  try {
    debrief = await finalizeSession({
      transcript,
      strategySystemPrompt: strategy?.system_prompt,
    });
  } catch (e) {
    return NextResponse.json({ error: `finalize failed: ${e.message}` }, { status: 502 });
  }

  // Persist debrief.
  await supabase.from("sessions").update({
    ended_at: new Date().toISOString(),
    summary: debrief.summary,
    prospect_sentiment: debrief.sentiment,
    key_insights: debrief.key_insights || [],
    suggested_next_focus: debrief.suggested_next_focus,
  }).eq("id", id);

  if (Array.isArray(debrief.action_items) && debrief.action_items.length) {
    await supabase.from("action_items").insert(
      debrief.action_items.map((a) => ({
        client_id: session.client_id,
        session_id: id,
        description: a.description,
        assigned_to: a.assigned_to === "coach" ? "coach" : "client",
        due_date: a.due_date || null,
      }))
    );
  }

  if (Array.isArray(debrief.key_insights) && debrief.key_insights.length) {
    await supabase.from("client_insights").insert(
      debrief.key_insights.map((i) => ({
        client_id: session.client_id,
        session_id: id,
        insight_text: typeof i === "string" ? i : i.text,
        source: typeof i === "string" ? "ai" : i.source || "ai",
      }))
    );
  }

  return NextResponse.json({ ok: true, debrief });
}
