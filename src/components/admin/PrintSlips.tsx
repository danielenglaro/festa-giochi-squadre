"use client";

import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { Button, ErrorText, Spinner } from "../ui";
import { AdminGate, useHuntInfo } from "./useAdmin";

export default function PrintSlips() {
  return <AdminGate>{() => <Sheet />}</AdminGate>;
}

/** I 24 foglietti da ritagliare: colore della squadra, numero grande e codice. Niente nascondiglio! */
function Sheet() {
  const { info, error } = useHuntInfo();
  if (error) return <ErrorText>{error}</ErrorText>;
  if (!info) return <Spinner />;
  if (!info.codesReady) return <ErrorText>Genera prima i codici dalla pagina “Prepara la caccia”.</ErrorText>;
  const slips = [...info.slips].sort((a, b) => TEAM_IDS.indexOf(a.teamId as TeamId) - TEAM_IDS.indexOf(b.teamId as TeamId) || a.step - b.step);

  return (
    <div className="print-sheet min-h-screen bg-white p-6 text-black">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <p>
          {slips.length} foglietti. Stampa a colori, ritaglia lungo i bordi e nascondili seguendo la guida in “Prepara la caccia”.
        </p>
        <Button onClick={() => window.print()}>🖨️ Stampa</Button>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {slips.map((s) => {
          const team = TEAMS[s.teamId as TeamId];
          return (
            <div
              key={s.id}
              className="flex break-inside-avoid flex-col items-center justify-center gap-2 rounded-2xl border-[6px] border-dashed p-5 text-center"
              style={{ borderColor: team.color, background: `${team.color}22`, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
            >
              <span className="rounded-xl px-4 py-1 text-5xl font-extrabold" style={{ background: team.color, color: team.ink }}>
                {s.id}
              </span>
              <span className="text-sm font-bold uppercase tracking-widest">Squadra {team.name}</span>
              <span className="font-mono text-5xl font-extrabold tracking-[0.3em]">{s.code}</span>
              <span className="text-xs">Scrivete questo codice nell&apos;app</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
