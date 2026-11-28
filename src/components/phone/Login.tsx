"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LoginResponse } from "@/app/api/login/route";
import { postJson } from "@/lib/client/api";
import { Button, Card, ErrorText } from "../ui";

/** Ingresso con la sola password (quella del festeggiato porta alla regia). */
export function LoginForm({ onLogin }: { onLogin: () => void }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await postJson<LoginResponse>(`/api/login`, { password });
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
      <form onSubmit={submit} className="flex flex-col gap-4 text-center">
        <h2 className="text-2xl font-extrabold">Benvenuto alla festa di Francesco! ⏳</h2>
        <label className="flex flex-col gap-2">
          <span className="text-muted">Entra con la password (fattela dare da Daniele)</span>
          <input
            className="w-full rounded-2xl border border-line bg-night px-4 py-3 text-center text-2xl outline-none focus:border-pink"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-label="Password"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="password"
          />
        </label>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy || !password.trim()} className="text-lg">
          {busy ? "Entro…" : "Entra"}
        </Button>
      </form>
    </Card>
  );
}
