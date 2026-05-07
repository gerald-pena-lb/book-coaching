import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const body = await req.json();
  if (!body.text || !body.speaker) {
    return NextResponse.json({ error: "speaker and text required" }, { status: 400 });
  }
  const { error } = await supabase.from("session_messages").insert({
    session_id: id,
    speaker: body.speaker,
    text: body.text,
    start_ms: body.start_ms ?? null,
    end_ms: body.end_ms ?? null,
    is_final: body.is_final ?? true,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
