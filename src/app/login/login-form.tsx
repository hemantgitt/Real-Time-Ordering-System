"use client";

import { useState } from "react";
import { CircleAlert, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabaseBrowser } from "@/lib/supabase/browser";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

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
    "login-field h-[52px] w-full rounded-[14px] border border-[#1B2F2A]/15 bg-white pl-12 pr-4 text-[15px] text-[#1B2F2A] outline-none placeholder:text-[#1B2F2A]/40 focus:border-transparent focus:ring-2 focus:ring-[#1B2F2A]";
  const icon = "pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[#1B2F2A]/50";
  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <label className="block text-sm font-semibold">
        Email
        <span className="relative mt-1.5 block">
          <Mail aria-hidden className={icon} />
          <input type="email" required autoComplete="email" placeholder="you@restaurant.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </span>
      </label>
      <label className="block text-sm font-semibold">
        Password
        <span className="relative mt-1.5 block">
          <Lock aria-hidden className={icon} />
          <input
            type={show ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${field} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-[#1B2F2A]/55 hover:bg-[#F5EFE2]"
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </span>
      </label>
      <Button
        type="submit"
        disabled={busy}
        className="h-[52px] w-full rounded-[14px] bg-[#B5502A] text-base font-semibold text-white hover:bg-[#9d4423] disabled:opacity-70"
      >
        {busy ? (
          <>
            <Loader2 className="size-5 animate-spin motion-reduce:animate-none" />
            Signing in…
          </>
        ) : (
          "Sign in"
        )}
      </Button>
      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm font-medium text-red-700">
          <CircleAlert className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </form>
  );
}
