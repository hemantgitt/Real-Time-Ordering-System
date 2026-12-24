"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabaseBrowser } from "@/lib/supabase/browser";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const sb = supabaseBrowser();
    const { error: authError } = await sb.auth.signInWithPassword({ email, password });
    if (authError) {
      setError("Wrong email or password.");
      setBusy(false);
      return;
    }
    // Signed in is not enough: the account must also be on the staff list.
    const me = await fetch("/api/me", { cache: "no-store" });
    if (!me.ok) {
      await sb.auth.signOut();
      setError("This account is not allowed to use the dashboard.");
      setBusy(false);
      return;
    }
    window.location.href = "/dashboard";
  }

  const field =
    "mt-1 h-12 w-full rounded-2xl border border-[#1B2F2A]/15 bg-[#F5EFE2]/50 px-4 text-sm outline-none focus:border-[#B5502A]";
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block text-sm font-semibold">
        Email
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={busy}
        className="h-12 w-full rounded-full bg-[#B5502A] text-base font-semibold text-white hover:bg-[#9d4423]"
      >
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
