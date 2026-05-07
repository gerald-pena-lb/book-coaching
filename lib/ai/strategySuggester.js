import { getAnthropic, MODEL, extractJson } from "./anthropic";

const STRATEGY_SYSTEM_PROMPT = `You are a senior book-coaching methodologist. Given an intake form filled out by a coaching client, design a personalized book-coaching strategy.

Output strict JSON with this shape:
{
  "stages": [
    {
      "name": "string (short, e.g. 'Idea Clarification')",
      "description": "1-2 sentences",
      "goals": ["bullet", "bullet"],
      "sample_questions": ["coaching question 1", "coaching question 2", "coaching question 3"]
    }
  ],
  "system_prompt": "A coaching system prompt to be used during live sessions with this specific client. Reference their book topic, audience, blockers, and goals. Tell the coach how to ask questions: open-ended, one question at a time, focused on the client's stated stage. Keep it under 600 words."
}

Rules:
- 4–7 stages, ordered from earliest (idea/clarity) to latest (revision/launch).
- Stages must be tailored to this client's specific topic, experience level, and blockers — not generic.
- Sample questions must be open-ended and probing.
- system_prompt must instruct: one question at a time; ask about feelings and blockers, not just facts; never write the book for the client.
- Return ONLY the JSON object. No prose, no code fences.`;

export async function suggestStrategy(intakeAnswers) {
  const client = getAnthropic();
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system: [
      { type: "text", text: STRATEGY_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
    ],
    messages: [
      {
        role: "user",
        content: `Intake form answers:\n\n${JSON.stringify(intakeAnswers, null, 2)}\n\nReturn the JSON strategy now.`,
      },
    ],
  });
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return extractJson(text);
}
