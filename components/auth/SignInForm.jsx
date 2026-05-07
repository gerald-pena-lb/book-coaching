"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

export default function SignInForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [mode, setMode] = useState("signin"); // 'signin' | 'signup'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const supabase = createClient();
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName || email.split("@")[0] } },
        });
        if (error) throw error;
      }
      const next = search.get("next") || "/dashboard";
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err.message || "Auth failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="col" onSubmit={onSubmit}>
      {mode === "signup" && (
        <div className="field">
          <label>Display name</label>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
      )}
      <div className="field">
        <label>Email</label>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="field">
        <label>Password</label>
        <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && <div style={{ color: "var(--danger)" }}>{error}</div>}
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
          {mode === "signin" ? "Need an account?" : "Have an account?"}
        </button>
        <button type="submit" className="primary" disabled={pending}>
          {pending ? "..." : mode === "signin" ? "Sign in" : "Sign up"}
        </button>
      </div>
    </form>
  );
}
