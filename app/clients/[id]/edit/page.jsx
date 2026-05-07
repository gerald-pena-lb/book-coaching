import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import ClientIntakeForm from "@/components/client/ClientIntakeForm";

export const dynamic = "force-dynamic";

export default async function EditClient({ params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: intake } = await supabase
    .from("intake_forms").select("answers")
    .eq("client_id", id).order("submitted_at", { ascending: false }).limit(1).maybeSingle();

  return (
    <div className="app-shell col">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 className="h1">Edit intake</h1>
        <Link href={`/clients/${id}`}><button>Cancel</button></Link>
      </div>
      <div className="card">
        <ClientIntakeForm clientId={id} defaults={intake?.answers || {}} />
      </div>
    </div>
  );
}
