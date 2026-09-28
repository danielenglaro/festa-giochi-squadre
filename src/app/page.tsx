"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Shell } from "@/components/ui";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const slug = code.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");

  return (
    <Shell>
      <div className="flex flex-1 flex-col justify-center gap-6">
        <header className="text-center">
          <div className="text-7xl animate-wiggle">🎤</div>
          <h1 className="mt-3 text-5xl font-extrabold">Punteggi Festa</h1>
          <p className="mt-2 text-lg text-muted">Vota le esibizioni dal telefono e scopri chi vince la serata.</p>
        </header>
        <Card>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (slug) router.push(`/e/${slug}`);
            }}
          >
            <label htmlFor="code" className="font-bold">Codice della festa</label>
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="es. karaoke-beppe"
              autoCapitalize="none"
              className="rounded-2xl border border-line bg-night px-4 py-3 text-lg outline-none focus:border-pink"
            />
            <Button type="submit" disabled={!slug}>Entra</Button>
          </form>
        </Card>
        <p className="text-center text-sm text-muted">Di solito basta inquadrare il QR code sullo schermo della festa 📺</p>
      </div>
    </Shell>
  );
}
