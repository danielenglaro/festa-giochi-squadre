"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card } from "./ui";

/** Schermata "inserisci il codice", usata solo quando non c'è un evento di default. */
export default function HomeCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const slug = code.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");

  return (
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
          placeholder="es. calzekissima-2026"
          autoCapitalize="none"
          className="rounded-2xl border border-line bg-night px-4 py-3 text-lg outline-none focus:border-pink"
        />
        <Button type="submit" disabled={!slug}>Entra</Button>
      </form>
    </Card>
  );
}
