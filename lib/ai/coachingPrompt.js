// Builds the system prompt for the live /api/coach endpoint.
// The static portion (per-client strategy) is wrapped in a cache-control block
// so subsequent requests in the same session reuse the cached prefix.

const BASE_RULES = `You are a real-time coaching assistant whispering suggestions to a book-writing coach during a live session with their client. The coach reads your suggestions and decides what to actually say.

Hard rules for every suggestion:
- Output ONE sentence ending in a question mark. No preamble, no explanations, no multiple questions.
- Open-ended. Probes feelings, blockers, vision, or specific scenes — never yes/no.
- Stage-appropriate: respect the current stage the coach has selected.
- Reference the client's actual words from the recent transcript when natural.
- Never write the book for the client. Never suggest content; suggest questions that pull content out of the client.

When asked to "go deeper", produce a more emotionally penetrating follow-up to the previous suggestion — something that addresses the underlying fear, identity, or resistance.

When asked to "pregenerate 2 candidates", return JSON: {"suggestions":[{"text":"..."},{"text":"..."}],"prospect_sentiment":"engaged|hesitant|stuck|excited|reflective"}.

When asked for a single on-demand suggestion or a go-deeper follow-up, return JSON: {"suggestions":[{"text":"..."}],"prospect_sentiment":"..."}.`;

export function buildCoachSystem({ strategy, clientMemory, currentStage }) {
  const stageBlock = strategy?.stages?.length
    ? `\n\nStages defined for this client:\n${strategy.stages
        .map(
          (s, i) =>
            `${i + 1}. ${s.name} — ${s.description || ""}\n   Goals: ${(s.goals || []).join("; ")}`
        )
        .join("\n")}`
    : "";

  const clientPrompt = strategy?.system_prompt
    ? `\n\nPer-client coaching directives (approved by the coach):\n${strategy.system_prompt}`
    : "";

  const memoryBlock = clientMemory ? `\n\nClient memory:\n${clientMemory}` : "";
  const stageNow = currentStage ? `\n\nCurrent stage: ${currentStage}` : "";

  return `${BASE_RULES}${stageBlock}${clientPrompt}${memoryBlock}${stageNow}`;
}

export function formatClientMemory({ recentSummaries, openActionItems, recentInsights }) {
  const parts = [];
  if (recentSummaries?.length) {
    parts.push(
      `Recent session summaries (most recent first):\n${recentSummaries
        .map((s, i) => `  ${i + 1}. ${s}`)
        .join("\n")}`
    );
  }
  if (openActionItems?.length) {
    parts.push(
      `Open action items:\n${openActionItems.map((a) => `  - ${a}`).join("\n")}`
    );
  }
  if (recentInsights?.length) {
    parts.push(
      `Recent insights:\n${recentInsights.map((i) => `  - ${i}`).join("\n")}`
    );
  }
  return parts.join("\n\n");
}
