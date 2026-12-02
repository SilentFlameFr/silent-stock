"use client";

import { useActionState } from "react";
import { login } from "../actions";
import { IconFlame } from "@/components/icons";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null as { error?: string } | null);
  return (
    <main className="shell" style={{ justifyContent: "center", paddingBottom: 40 }}>
      <div className="card stack" style={{ padding: 24, gap: 16 }}>
        <div className="brand">
          <span style={{ color: "var(--gold)" }}><IconFlame size={32} /></span>
          <div>
            <h1 className="title">Silent Stock</h1>
            <div className="sub">Silent Flame · gestion du stock</div>
          </div>
        </div>
        <form action={action} className="form">
          <label className="field">
            Mot de passe
            <input className="input" type="password" name="password" autoComplete="current-password" required autoFocus />
          </label>
          {state?.error && <div className="notice">{state.error}</div>}
          <button className="btn block" disabled={pending}>{pending ? "Connexion…" : "Entrer"}</button>
        </form>
      </div>
    </main>
  );
}
