"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LoginResponse } from "@/app/api/login/route";
import { postJson } from "@/lib/client/api";
import { nameKey } from "@/lib/names";
import { matchParticipants } from "@/lib/participants";
import type { Participant } from "@/lib/types";
import { Button, Card, ErrorText } from "../ui";

const inputClass = "w-full rounded-2xl border border-line bg-night px-4 py-3 text-lg outline-none focus:border-pink";

export function LoginForm({ participants, onLogin }: { participants: Participant[]; onLogin: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const suggestions = matchParticipants(name, participants, 5);
  const exact = suggestions.some((p) => p.key === nameKey(name));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await postJson<LoginResponse>(`/api/login`, { name, password });
      if (r.role === "admin") return router.push("/admin");
      onLogin();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="animate-slide-up">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <h2 className="text-2xl font-extrabold">Benvenuto alla festa! 🎉</h2>
        <p className="text-muted">Entra con il nome e la password che ti ha dato il festeggiato.</p>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-bold">Nome e cognome</span>
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            placeholder="Mario Rossi"
          />
        </label>
        {suggestions.length > 0 && !exact && (
          <ul className="flex flex-wrap gap-2">
            {suggestions.map((p) => (
              <li key={p.key}>
                <button type="button" onClick={() => setName(p.displayName)} className="rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">
                  {p.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-sm font-bold">Password</span>
          <input
            className={inputClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="es. gatto42"
          />
        </label>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy || !name.trim()} className="text-lg">
          {busy ? "Entro…" : "Entra"}
        </Button>
      </form>
    </Card>
  );
}
