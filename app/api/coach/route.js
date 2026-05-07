import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAnthropic, MODEL, enforceSingleQuestion, extractJson } from "@/lib/ai/anthropic";
import { buildCoachSystem, formatClientMemory } from "@/lib/ai/coachingPrompt";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function loadContext(supabase, clientId) {
  const [{ data: strategy }, { data: recentSessions }, { data: actionsRows }, { data: insightsRows }] = await Promise.all([
    supabase.from("coaching_strategies").select("stages, system_prompt")
      .eq("client_id", clientId).eq("is_active", true).maybeSingle(),
    supabase.from("sessions").select("summary, suggested_next_focus")
      .eq("client_id", clientId).not("summary", "is", null)
      .order("started_at", { ascending: false }).limit(3),
    supabase.from("action_items").select("description")
      .eq("client_id", clientId).is("completed_at", null),
    supabase.from("client_insights").select("insight_text")
      .eq("client_id", clientId).order("created_at", { ascending: false }).limit(5),
  ]);
  return {
    strategy,
    clientMemory: formatClientMemory({
      recentSummaries: (recentSessions || []).map((s) => s.summary).filter(Boolean),
      openActionItems: (actionsRows || []).map((a) => a.description),
      recentInsights: (insightsRows || []).map((i) => i.insight_text),
    }),
  };
}

export async function POST(req) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const {
    clientId,
    sessionId,
    currentStage,
    conversationHistory = [],
    latestText = "",
    pregenerate = false,
    goDeeper = false,
    previousSuggestion,
  } = body;

  if (!clientId) return NextResponse.json({ error: "clientId required" }, { status: 400 });

  const { strategy, clientMemory } = await loadContext(supabase, clientId);
  if (!strategy) return NextResponse.json({ error: "no active strategy" }, { status: 400 });

  const system = buildCoachSystem({ strategy, clientMemory, currentStage });

  let userPrompt;
  if (goDeeper && previousSuggestion) {
    userPrompt =
      `Recent transcript (speaker-tagged):\n${conversationHistory.map((m) => `${m.speaker}: ${m.text}`).join("\n")}\n\n` +
      `Previous suggestion: ${previousSuggestion}\n\n` +
      `Generate ONE deeper follow-up. Return JSON: {"suggestions":[{"text":"..."}],"prospect_sentiment":"..."}.`;
  } else if (pregenerate) {
    userPrompt =
      `Recent transcript (speaker-tagged):\n${conversationHistory.map((m) => `${m.speaker}: ${m.text}`).join("\n")}\n\n` +
      `Latest line: ${latestText}\n\n` +
      `Generate exactly 2 ranked suggestions. Return JSON: {"suggestions":[{"text":"..."},{"text":"..."}],"prospect_sentiment":"..."}.`;
  } else {
    userPrompt =
      `Recent transcript (speaker-tagged):\n${conversationHistory.map((m) => `${m.speaker}: ${m.text}`).join("\n")}\n\n` +
      `Latest line: ${latestText}\n\n` +
      `Generate ONE suggestion. Return JSON: {"suggestions":[{"text":"..."}],"prospect_sentiment":"..."}.`;
  }

  let parsed;
  try {
    const client = getAnthropic();
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userPrompt }],
    });
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    parsed = extractJson(text);
  } catch (e) {
    return NextResponse.json({ error: `coach failed: ${e.message}` }, { status: 502 });
  }

  const suggestions = (parsed.suggestions || [])
    .map((s) => ({ ...s, text: enforceSingleQuestion(s.text) }))
    .filter((s) => s.text);

  // Best-effort log.
  if (sessionId) {
    const mode = goDeeper ? "go_deeper" : pregenerate ? "pregen" : "on_demand";
    const ctx = conversationHistory.slice(-6).map((m) => `${m.speaker}: ${m.text}`).join("\n");
    void supabase.from("suggestions_log").insert(
      suggestions.map((s) => ({
        session_id: sessionId,
        mode,
        context_window: ctx,
        suggestion_text: s.text,
        was_shown: !pregenerate,
      }))
    );
  }

  return NextResponse.json({
    stage: currentStage,
    suggestions,
    prospectSentiment: parsed.prospect_sentiment || null,
  });
}
