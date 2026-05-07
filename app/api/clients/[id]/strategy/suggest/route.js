import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { suggestStrategy } from "@/lib/ai/strategySuggester";

export async function POST(_req, { params }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: client, error: cErr } = await supabase
    .from("clients").select("*").eq("id", id).single();
  if (cErr) return NextResponse.json({ error: cErr.message }, { status: 404 });

  const { data: intake } = await supabase
    .from("intake_forms").select("answers").eq("client_id", id)
    .order("submitted_at", { ascending: false }).limit(1).single();

  if (!intake?.answers) {
    return NextResponse.json({ error: "no intake form for this client" }, { status: 400 });
  }

  let draft;
  try {
    draft = await suggestStrategy({ ...intake.answers, name: client.name, book_topic: client.book_topic });
  } catch (e) {
    return NextResponse.json({ error: `Claude failed: ${e.message}` }, { status: 502 });
  }

  return NextResponse.json({ draft });
}
