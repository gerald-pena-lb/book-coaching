import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req) {
  const supabase = await createClient();
  const url = new URL(req.url);
  const clientId = url.searchParams.get("client_id");
  let q = supabase.from("sessions").select("*").order("started_at", { ascending: false });
  if (clientId) q = q.eq("client_id", clientId);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ sessions: data });
}

export async function POST(req) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.client_id) return NextResponse.json({ error: "client_id required" }, { status: 400 });
  const { data, error } = await supabase
    .from("sessions").insert({
      client_id: body.client_id,
      coach_id: user.id,
      stage_at_start: body.stage_at_start || null,
    }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ session: data });
}
