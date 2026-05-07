import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coaching_strategies")
    .select("*")
    .eq("client_id", id)
    .order("version", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ strategies: data });
}

export async function POST(req, { params }) {
  // Approve a new strategy version. Body: { stages, system_prompt }
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.stages || !body.system_prompt) {
    return NextResponse.json({ error: "stages and system_prompt required" }, { status: 400 });
  }

  // Deactivate current active.
  await supabase
    .from("coaching_strategies").update({ is_active: false })
    .eq("client_id", id).eq("is_active", true);

  // Find next version.
  const { data: latest } = await supabase
    .from("coaching_strategies").select("version")
    .eq("client_id", id).order("version", { ascending: false }).limit(1).maybeSingle();
  const nextVersion = (latest?.version || 0) + 1;

  const { data: strategy, error } = await supabase
    .from("coaching_strategies")
    .insert({
      client_id: id,
      version: nextVersion,
      stages: body.stages,
      system_prompt: body.system_prompt,
      approved_by: user.id,
      approved_at: new Date().toISOString(),
      is_active: true,
    })
    .select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // Set first-stage label on client if missing.
  if (body.stages?.[0]?.name) {
    await supabase
      .from("clients")
      .update({ current_stage: body.stages[0].name, updated_at: new Date().toISOString() })
      .eq("id", id);
  }

  return NextResponse.json({ strategy });
}
