"use client";

import { useCallback, useEffect, useState } from "react";
import { getJson, postJson } from "@/lib/client/api";
import type { BracketView, Contestant } from "@/lib/server/outfit";
import type { OutfitVoteStatus } from "@/lib/types";
import { celebrate } from "../celebrate";
import { Avatar } from "../party";
import { Button, ErrorText, Notice, Spinner } from "../ui";

/** Torneo outfit personale: due foto alla volta, tocchi la preferita, fino al tuo campione. */
export function OutfitTournament({ status }: { status: OutfitVoteStatus }) {
  const [view, setView] = useState<BracketView | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [finalIntro, setFinalIntro] = useState(false);

  const load = useCallback(() => {
    getJson<BracketView>(`/api/outfit/bracket`)
      .then(setView)
      .catch((e) => setError((e as Error).message));
  }, []);

  // Ricarica quando il regista apre/chiude il voto.
  useEffect(load, [load, status]);

  useEffect(() => {
    if (view?.champion) celebrate();
  }, [view?.champion]);

  const pick = async (winner: string) => {
    if (picked) return;
    setPicked(winner);
    setError(null);
    try {
      const [next] = await Promise.all([
        postJson<BracketView>(`/api/outfit/pick`, { winner }),
        new Promise((r) => setTimeout(r, 450)), // il tempo di vedere la scelta
      ]);
      if (next.round?.label === "Finale" && view?.round?.label !== "Finale") setFinalIntro(true);
      setView(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPicked(null);
    }
  };

  if (!view) return error ? <ErrorText>{error}</ErrorText> : <Spinner label="Preparo il tuo torneo…" />;

  if (view.champion) {
    return (
      <div className="flex flex-col items-center gap-4 py-4 text-center animate-slide-up">
        <p className="text-2xl font-extrabold">Il tuo campione è…</p>
        <Photo c={view.champion} className="h-[50vh] w-full animate-pop" />
        <h2 className="text-4xl font-extrabold">{view.champion.name}</h2>
        {view.champion.character && <p className="text-xl text-cyan">{view.champion.character}</p>}
        <p className="text-muted">Grazie del voto! La classifica di tutti si scopre alla premiazione 👑</p>
      </div>
    );
  }

  if (status !== "open") {
    return (
      <Notice emoji="🔒" title={status === "done" ? "Il voto degli outfit è chiuso" : "Il voto non è ancora aperto"}>
        {status === "done" ? "La classifica si scopre alla premiazione, a fine serata 👑" : "Tra poco potrai scegliere l'outfit migliore!"}
      </Notice>
    );
  }

  if (view.empty) {
    return (
      <Notice emoji="📸" title="Servono altre foto">
        Per il torneo servono almeno due ospiti con la foto. Riprova tra poco!
        <Button variant="ghost" className="mt-4" onClick={load}>
          Riprova
        </Button>
      </Notice>
    );
  }

  if (finalIntro) {
    return (
      <div className="flex flex-col items-center gap-6 py-10 text-center">
        <div className="text-8xl animate-wiggle">🔥</div>
        <h2 className="text-5xl font-extrabold animate-pop">La finale!</h2>
        <p className="text-muted">Restano gli ultimi due: scegli il tuo campione.</p>
        <Button onClick={() => setFinalIntro(false)} className="w-full text-lg">
          Vai alla finale
        </Button>
      </div>
    );
  }

  const { duel, round, progress } = view;
  if (!duel || !round) return <Spinner />;
  const pct = progress.total ? (progress.done / progress.total) * 100 : 0;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-extrabold">{round.label}</h2>
          <span className="text-sm text-muted">
            {round.count > 1 ? `Sfida ${round.index} di ${round.count}` : "Ultima sfida"}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-pink to-yellow transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-center text-sm text-muted">Tocca l&apos;outfit che preferisci</p>
      </div>
      <div key={`${duel.a.key}-${duel.b.key}`} className="grid grid-cols-1 gap-3 landscape:grid-cols-2 animate-slide-up">
        {[duel.a, duel.b].map((c) => (
          <button
            key={c.key}
            onClick={() => pick(c.key)}
            disabled={!!picked}
            className={`relative overflow-hidden rounded-3xl border-4 text-left transition duration-300 ${
              picked === c.key ? "scale-[1.02] border-yellow" : picked ? "scale-95 border-transparent opacity-30" : "border-transparent active:scale-[0.98]"
            }`}
          >
            <Photo c={c} className="h-[34vh] w-full landscape:h-[60vh]" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-4 pb-3 pt-10">
              <span className="block text-xl font-extrabold">{c.name}</span>
              {c.character && <span className="block text-cyan">{c.character}</span>}
            </span>
            {picked === c.key && <span className="absolute right-3 top-3 text-5xl animate-pop">💛</span>}
          </button>
        ))}
      </div>
      {round.bye && round.index === 1 && (
        <p className="text-center text-sm text-muted">{round.bye.name} passa direttamente al turno successivo</p>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function Photo({ c, className = "" }: { c: Contestant; className?: string }) {
  return c.photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto servite dalle nostre API
    <img src={c.photoUrl} alt={c.name} className={`bg-black/30 object-cover ${className}`} />
  ) : (
    <div className={`flex items-center justify-center bg-white/5 ${className}`}>
      <Avatar name={c.name} src={null} size={120} />
    </div>
  );
}
