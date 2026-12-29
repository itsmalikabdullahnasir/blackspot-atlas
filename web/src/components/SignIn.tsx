"use client";
import { createAuthClient, isAuthError } from "@neon/auth/next";
import { useState } from "react";

export const authClient = createAuthClient();
const TROUBLE: Record<string, string> = { invalid_credentials: "Wrong email or password.", user_already_exists: "This email already has an account. Sign in instead." };

export function SignIn({ onDone }: { onDone: () => void }) {
  const [fresh, setFresh] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    setBusy(true);
    setMessage("");
    try {
      if (fresh) await authClient.signUp.email({ email, password, name: String(f.get("name")) });
      else await authClient.signIn.email({ email, password });
      onDone();
    } catch (error) {
      setMessage(TROUBLE[isAuthError(error) ? (error.code ?? "") : ""] ?? "That did not work. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="grid max-w-md gap-4 rounded-xl bg-verge p-7">
      <h2 className="!text-2xl">{fresh ? "Create an account to report" : "Sign in to report"}</h2>
      <p className="text-soft">An account keeps out spam. Your name and email are never shown.</p>
      {fresh && <label><span className="label">Name</span><input className="field" name="name" required maxLength={60} autoComplete="name" /></label>}
      <label><span className="label">Email</span><input className="field" name="email" type="email" required autoComplete="email" /></label>
      <label><span className="label">Password (at least 8 characters)</span><input className="field" name="password" type="password" minLength={8} required autoComplete={fresh ? "new-password" : "current-password"} /></label>
      <button className="btn" disabled={busy}>{fresh ? "Create account" : "Sign in"}</button>
      {message && <p role="alert" className="font-semibold text-stop">{message}</p>}
      <button type="button" className="min-h-11 cursor-pointer underline" onClick={() => { setFresh(!fresh); setMessage(""); }}>{fresh ? "I already have an account" : "I need an account"}</button>
    </form>
  );
}
