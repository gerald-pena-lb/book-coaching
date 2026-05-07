import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-4-6";

let _client = null;
export function getAnthropic() {
  if (!_client) {
    _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return _client;
}

export function enforceSingleQuestion(text) {
  if (!text) return text;
  const idx = text.indexOf("?");
  if (idx === -1) return text.trim();
  return text.slice(0, idx + 1).trim();
}

export function extractJson(text) {
  // Claude often returns prose around JSON. Strip code fences and parse the
  // first {...} or [...] block we find.
  const cleaned = text.replace(/```json\s*/g, "").replace(/```/g, "");
  const match = cleaned.match(/[\[{][\s\S]*[\]}]/);
  if (!match) throw new Error("no JSON in model output");
  return JSON.parse(match[0]);
}
