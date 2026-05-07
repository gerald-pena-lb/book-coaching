import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { INTAKE_FIELDS } from "@/lib/intakeFields";

function clientColsFromAnswers(answers) {
  const out = {};
  for (const f of INTAKE_FIELDS) {
    if (f.isClientCol && answers?.[f.key]) out[f.key] = answers[f.key];
  }
  return out;
}

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ clients: data });
}

export async function POST(req) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  const answers = body.answers || {};
  if (!answers.name) return NextResponse.json({ error: "name required" }, { status: 400 });

  const cols = clientColsFromAnswers(answers);
  const { data: client, error } = await supabase
    .from("clients")
    .insert({ ...cols, coach_id: user.id })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { error: ifErr } = await supabase
    .from("intake_forms")
    .insert({ client_id: client.id, answers });
  if (ifErr) return NextResponse.json({ error: ifErr.message }, { status: 400 });

  return NextResponse.json({ client });
}
