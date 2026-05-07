import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ELEVENLABS_API_KEY not set" }, { status: 500 });

  const res = await fetch(
    "https://api.elevenlabs.io/v1/speech-to-text/get-websocket-token",
    { headers: { "xi-api-key": apiKey } }
  );
  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ error: `ElevenLabs token error: ${text}` }, { status: 502 });
  }
  const j = await res.json();
  return NextResponse.json({ token: j.token });
}
