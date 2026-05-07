import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import StrategyEditor from "@/components/client/StrategyEditor";

export const dynamic = "force-dynamic";

export default async function StrategyPage({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: client } = await supabase.from("clients").select("name").eq("id", id).single();
  const { data: strategy } = await supabase
    .from("coaching_strategies").select("stages, system_prompt")
    .eq("client_id", id).eq("is_active", true).maybeSingle();

  return (
    <div className="app-shell col">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 className="h1">{client?.name} — strategy</h1>
        <Link href={`/clients/${id}`}><button>Back to client</button></Link>
      </div>
      <StrategyEditor clientId={id} initial={strategy} autoDraft={sp?.fresh === "1" && !strategy} />
    </div>
  );
}
