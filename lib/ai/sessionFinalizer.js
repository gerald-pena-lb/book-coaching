import { getAnthropic, MODEL, extractJson } from "./anthropic";

const FINALIZE_SYSTEM = `You analyze a completed book-coaching session transcript and produce a structured debrief.

Output strict JSON:
{
  "summary": "3–5 sentences. What was discussed, where the client is emotionally and creatively, what shifted.",
  "sentiment": "engaged|hesitant|stuck|excited|reflective|frustrated|breakthrough",
  "action_items": [
    { "description": "string", "assigned_to": "client" | "coach", "due_date": null }
  ],
  "key_insights": [
    { "text": "string", "source": "client" | "coach" | "ai" }
  ],
  "suggested_next_focus": "1–2 sentences telling the coach what to focus on next session"
}

Rules:
- Action items must be concrete and verifiable (e.g. "Draft chapter 1 outline (3 bullet points per scene)").
- Insights are non-obvious realizations the client voiced or that emerged from the conversation.
- Return ONLY the JSON. No prose, no code fences.`;

export async function finalizeSession({ transcript, strategySystemPrompt }) {
  const client = getAnthropic();
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 3000,
    system: [
      { type: "text", text: FINALIZE_SYSTEM, cache_control: { type: "ephemeral" } },
      ...(strategySystemPrompt
        ? [{ type: "text", text: `Per-client context:\n${strategySystemPrompt}` }]
        : []),
    ],
    messages: [
      {
        role: "user",
        content: `Transcript (speaker-tagged):\n\n${transcript}\n\nReturn the JSON debrief now.`,
      },
    ],
  });
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return extractJson(text);
}
