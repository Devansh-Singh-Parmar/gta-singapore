"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import ModalShell from "./ModalShell";
import { useGameStore } from "@/game/state/store";

export default function AuthModal() {
  const closeModal = useGameStore((s) => s.closeModal);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "register") {
        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, displayName }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Registration failed.");
      }
      const result = await signIn("credentials", { email, password, redirect: false });
      if (result?.error) throw new Error("Invalid email or password.");
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title={mode === "login" ? "Welcome Back" : "Create Account"} icon={mode === "login" ? "🔑" : "✨"} accent="gold">
      <div className="mb-5 flex gap-1 rounded-lg bg-white/5 p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`flex-1 rounded-md py-2 font-hud text-sm font-bold tracking-wide transition ${
            mode === "login" ? "bg-gold text-[#221200] shadow" : "text-white/50 hover:text-white/80"
          }`}
        >
          Log In
        </button>
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`flex-1 rounded-md py-2 font-hud text-sm font-bold tracking-wide transition ${
            mode === "register" ? "bg-gold text-[#221200] shadow" : "text-white/50 hover:text-white/80"
          }`}
        >
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === "register" && (
          <div>
            <label className="mb-1 block font-hud text-[11px] font-semibold uppercase tracking-wide text-white/40">Display Name</label>
            <input
              placeholder="Uncle Lim's Protégé"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-gold/50 focus:bg-white/10"
            />
          </div>
        )}
        <div>
          <label className="mb-1 block font-hud text-[11px] font-semibold uppercase tracking-wide text-white/40">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-gold/50 focus:bg-white/10"
          />
        </div>
        <div>
          <label className="mb-1 block font-hud text-[11px] font-semibold uppercase tracking-wide text-white/40">Password</label>
          <input
            type="password"
            required
            minLength={8}
            placeholder="8+ characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-gold/50 focus:bg-white/10"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-xs text-red-soft">{error}</div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-1 w-full rounded-lg py-3 font-hud text-sm font-bold tracking-[1.5px] text-[#221200] transition active:scale-[0.98] disabled:opacity-50"
          style={{ background: "var(--gradient-gold)", boxShadow: "var(--glow-gold)" }}
        >
          {busy ? "…" : mode === "login" ? "LOG IN" : "CREATE ACCOUNT"}
        </button>
      </form>

      <p className="mt-4 text-center text-[11px] text-white/35">
        Signing in saves your Kiasu Points, Respect, and mission progress to the cloud.
      </p>
    </ModalShell>
  );
}
