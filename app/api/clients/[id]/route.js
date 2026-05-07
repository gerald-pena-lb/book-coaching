import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { INTAKE_FIELDS } from "@/lib/intakeFields";

function clientColsFromAnswers(answers) {
  const out = {};
  for (const f of INTAKE_FIELDS) {
    if (f.isClientCol && answers?.[f.key] !== undefined) out[f.key] = answers[f.key];
  }
  return out;
}

export async function GET(_req, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: client, error } = await supabase
    .from("clients").select("*").eq("id", id).single();
  if (error) return NextResponse.json({ error: error.message }, { status: 404 });

  const { data: intake } = await supabase
    .from("intake_forms").select("*").eq("client_id", id)
    .order("submitted_at", { ascending: false }).limit(1).single();

  const { data: strategy } = await supabase
    .from("coaching_strategies").select("*")
    .eq("client_id", id).eq("is_active", true).maybeSingle();

  return NextResponse.json({ client, intake, strategy });
}

export async function PATCH(req, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const body = await req.json();

  if (body.answers) {
    const cols = clientColsFromAnswers(body.answers);
    if (Object.keys(cols).length) {
      const { error } = await supabase
        .from("clients").update({ ...cols, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const { error: iErr } = await supabase
      .from("intake_forms").insert({ client_id: id, answers: body.answers });
    if (iErr) return NextResponse.json({ error: iErr.message }, { status: 400 });
  }

  if (body.client) {
    const { error } = await supabase
      .from("clients").update({ ...body.client, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const { data: client } = await supabase.from("clients").select("*").eq("id", id).single();
  return NextResponse.json({ client });
}

export async function DELETE(_req, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
