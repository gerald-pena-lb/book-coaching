import Link from "next/link";
import ClientIntakeForm from "@/components/client/ClientIntakeForm";

export default function NewClientPage() {
  return (
    <div className="app-shell col">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 className="h1">New client</h1>
        <Link href="/dashboard"><button>Cancel</button></Link>
      </div>
      <div className="card">
        <ClientIntakeForm />
      </div>
    </div>
  );
}
