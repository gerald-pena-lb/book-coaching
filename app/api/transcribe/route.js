import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Calibration-only REST transcription. Receives a small WAV blob (5s) and
// returns cleaned English text. The browser passes this to the coach record so
// the diarization mapping knows which speaker is the coach.
export async function POST(req) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ELEVENLABS_API_KEY not set" }, { status: 500 });

  const inForm = await req.formData();
  const audio = inForm.get("audio");
  if (!audio) return NextResponse.json({ error: "audio required" }, { status: 400 });

  const out = new FormData();
  out.append("file", audio, "calibration.wav");
  out.append("model_id", "scribe_v2");
  out.append("language_code", "en");

  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": apiKey },
    body: out,
  });
  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: `ElevenLabs error: ${text}` }, { status: 502 });
  }
  const j = await res.json();
  const text = (j.text || "").trim();

  // Persist on the coach row so future sessions can reuse the calibration.
  await supabase
    .from("coaches").update({ voice_calibration_text: text, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);

  return NextResponse.json({ text });
}
