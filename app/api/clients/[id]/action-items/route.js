import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(req, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const body = await req.json();
  const { data, error } = await supabase
    .from("action_items")
    .insert({
      client_id: id,
      description: body.description,
      assigned_to: body.assigned_to || "client",
      due_date: body.due_date || null,
      session_id: body.session_id || null,
    })
    .select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ action_item: data });
}

export async function PATCH(req, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const update = {};
  if ("completed_at" in body) update.completed_at = body.completed_at;
  if ("description" in body) update.description = body.description;
  if ("due_date" in body) update.due_date = body.due_date;

  const { data, error } = await supabase
    .from("action_items").update(update)
    .eq("id", body.id).eq("client_id", id)
    .select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ action_item: data });
}
