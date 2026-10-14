"use client";

import Link from "next/link";
import { useState } from "react";
import { TEAM_IDS, TEAMS, type TeamId } from "@/config/teams";
import { useEventData } from "@/lib/client/useEventData";
import { ZONES, type HuntStep } from "@/lib/huntTypes";
import { PhotoCapture } from "../phone/PhotoCapture";
import { Button, Card, Collapsible, ErrorText, Shell, Spinner } from "../ui";
import { AdminGate, useAdminActions, useHuntInfo, type Actions } from "./useAdmin";

export default function Prepare() {
  return <AdminGate>{() => <PrepareInner />}</AdminGate>;
}

function PrepareInner() {
  const { info, error, reload } = useHuntInfo();
  const data = useEventData();
  const actions = useAdminActions();
  if (error) return <ErrorText>{error}</ErrorText>;
  if (!info || !data.event) return <Spinner />;
  const hidden = new Set(data.event.hiddenSlips ?? []);

  return (
    <Shell wide>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-extrabold">🧭 Prepara la caccia</h1>
        <span className="flex gap-2 text-sm">
          <Link href={"/admin"} className="rounded-xl bg-white/5 px-3 py-1.5">
            ← Regia
          </Link>
          <Link href="/admin/anteprima" className="rounded-xl bg-white/5 px-3 py-1.5">
            🔍 Anteprima indizi
          </Link>
          <a href={"/admin/foglietti"} target="_blank" className="rounded-xl bg-white/5 px-3 py-1.5">
            🖨️ Stampa foglietti
          </a>
        </span>
      </header>
      <ErrorText>{actions.error}</ErrorText>

      {(info.missingPlaceholders.length > 0 || !info.codesReady) && (
        <Card className="border-yellow">
          <h2 className="mb-2 text-xl font-extrabold">⚠️ Da sistemare</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {info.missingPlaceholders.map((p) => (
              <li key={p}>
                Manca <code className="text-yellow">{p}</code> in <code>src/config/hunt.ts</code> (soggetto del quadro)
              </li>
            ))}
            {!info.codesReady && (
              <li>
                I codici dei foglietti non ci sono ancora.{" "}
                <Button className="ml-2 px-3 py-1 text-sm" onClick={async () => (await actions.act({ action: "regenerateCodes" })) && reload()}>
                  Genera i codici
                </Button>
              </li>
            )}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <HideGuide info={info} hidden={hidden} {...actions} />
        <div className="flex flex-col gap-4">
          <Media steps={info.steps} media={info.media} onSaved={reload} {...actions} />
          <Collapsible title="🔢 Codici dei foglietti">
            <p className="mb-3 text-sm text-muted">
              Rigenerali solo <b>prima</b> di stampare: i foglietti già stampati smetterebbero di funzionare.
            </p>
            <Button
              variant="danger"
              onClick={async () => confirm("Generare codici nuovi? Quelli già stampati non funzioneranno più.") && (await actions.act({ action: "regenerateCodes" })) && reload()}
            >
              Rigenera tutti i codici
            </Button>
          </Collapsible>
        </div>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Guida "Nascondi i foglietti": per stanza, così si gira la casa una volta. */
/* ------------------------------------------------------------------ */

function HideGuide({ info, hidden, act }: { info: NonNullable<ReturnType<typeof useHuntInfo>["info"]>; hidden: Set<string> } & Actions) {
  const done = info.slips.filter((s) => hidden.has(s.id)).length;
  return (
    <Card>
      <h2 className="text-2xl font-extrabold">📍 Nascondi i foglietti</h2>
      <p className="mb-2 text-muted">Stanza per stanza: prendi i foglietti indicati, nascondili e spunta.</p>
      <div className="mb-4 h-3 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-green transition-all" style={{ width: `${(done / info.slips.length) * 100}%` }} />
      </div>
      <p className="mb-4 font-bold tabular-nums">
        {done} di {info.slips.length} nascosti {done === info.slips.length && "🎉"}
      </p>
      <div className="flex flex-col gap-5">
        {ZONES.map((zone) => {
          const slips = info.slips.filter((s) => s.zona === zone).sort((a, b) => a.id.localeCompare(b.id));
          if (!slips.length) return null;
          const zoneDone = slips.every((s) => hidden.has(s.id));
          return (
            <section key={zone}>
              <h3 className={`mb-2 text-lg font-extrabold ${zoneDone ? "text-green" : ""}`}>
                {zoneDone ? "✓" : "🚪"} {zone} <span className="text-sm font-normal text-muted">({slips.length})</span>
              </h3>
              <ul className="flex flex-col gap-2">
                {slips.map((s) => {
                  const team = TEAMS[s.teamId as TeamId];
                  const isHidden = hidden.has(s.id);
                  return (
                    <li key={s.id}>
                      <label className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3 transition ${isHidden ? "bg-green/10 opacity-60" : "bg-white/5"}`}>
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-2xl font-extrabold" style={{ background: team.color, color: team.ink }}>
                          {s.id}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block font-bold ${isHidden ? "line-through" : ""}`}>{s.nascondiglio}</span>
                          <span className="block text-sm text-muted">
                            Squadra {team.name} · codice {s.code || "—"}
                          </span>
                        </span>
                        <input
                          type="checkbox"
                          className="h-7 w-7 accent-green"
                          checked={isHidden}
                          onChange={(e) => act({ action: "setSlipHidden", slip: s.id, hidden: e.target.checked })}
                        />
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-muted">
        Niente foglietto per la postazione delle frecciette (ci sei tu) e per il tesoro nella casa di fronte.
      </p>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Media: foto zoom e vocali, direttamente dal telefono.               */
/* ------------------------------------------------------------------ */

function Media({ steps, media, onSaved, act }: { steps: Record<TeamId, HuntStep[]>; media: Record<string, number>; onSaved: () => void } & Actions) {
  const url = (id: string) => (media[id] ? `/api/hunt/media/${id}?v=${media[id]}` : null);
  return (
    <Card>
      <h2 className="mb-4 text-2xl font-extrabold">📸 Foto e vocali</h2>
      <div className="flex flex-col gap-4">
        {TEAM_IDS.map((t) => (
          <section key={t} className="flex flex-col gap-3 rounded-2xl p-3" style={{ background: `${TEAMS[t].color}22` }}>
            <h3 className="font-extrabold">{TEAMS[t].name}</h3>
            {steps[t].map((s) =>
              s.tipo === "foto_zoom" ? (
                <PhotoSlot key={s.n} step={s} current={url(`${t}-${s.n}-image`)} onSave={async (dataUrl) => {
                  if (!(await act({ action: "uploadMedia", teamId: t, n: s.n, kind: "image", dataUrl }))) throw new Error("Salvataggio non riuscito");
                  onSaved();
                }} />
              ) : s.tipo === "vocale" ? (
                <VoiceSlot key={s.n} step={s} original={url(`${t}-${s.n}-original`)} reversed={url(`${t}-${s.n}-reversed`)} />
              ) : null,
            )}
          </section>
        ))}
      </div>
    </Card>
  );
}

function PhotoSlot({ step, current, onSave }: { step: Extract<HuntStep, { tipo: "foto_zoom" }>; current: string | null; onSave: (dataUrl: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-black/20 p-3">
      <p className="font-bold">
        {current ? "✅" : "⬜"} Tappa {step.n + 1} · Foto zoom: {step.nascondiglio}
      </p>
      <p className="text-sm text-muted">
        📷 {step.cosaFotografare}. Primo piano stretto, ma con un dettaglio riconoscibile. Scattala da qui oppure metti il file{" "}
        <code>assets/{step.immagine}.jpg</code> nella repo.
      </p>
      {current && !editing && (
        // eslint-disable-next-line @next/next/no-img-element -- immagine protetta servita dalle nostre API
        <img src={current} alt={step.nascondiglio} className="max-h-48 rounded-xl object-cover" />
      )}
      {editing ? (
        <PhotoCapture showWarning={false} saveLabel="Salva la foto" onSave={async (d) => (await onSave(d), setEditing(false))} onCancel={() => setEditing(false)} />
      ) : (
        <Button variant="ghost" className="text-sm" onClick={() => setEditing(true)}>
          {current ? "Rifai la foto" : "📷 Scatta la foto"}
        </Button>
      )}
    </div>
  );
}

/** Stato del vocale: i file li mette il festeggiato in assets/audio/ (originale e al contrario). */
function VoiceSlot({ step, original, reversed }: { step: Extract<HuntStep, { tipo: "vocale" }>; original: string | null; reversed: string | null }) {
  const files = [
    { label: "Al contrario (quello che sentono le squadre)", name: `assets/${step.audio}_contrario.mp3`, url: reversed },
    { label: "Originale (si sblocca con l'aiuto)", name: `assets/${step.audio}_originale.mp3`, url: original },
  ];
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-black/20 p-3">
      <p className="font-bold">
        {original && reversed ? "✅" : "⬜"} Tappa {step.n + 1} · Vocale: {step.nascondiglio}
      </p>
      <p className="rounded-xl bg-white/5 p-3 italic">“{step.testo_registrazione}”</p>
      {files.map((f) => (
        <div key={f.name} className="grid gap-1 text-sm">
          <span className="text-muted">{f.label}</span>
          {f.url ? (
            <audio controls src={f.url} className="w-full" />
          ) : (
            <span className="rounded-lg bg-yellow/10 px-2 py-1 text-yellow">
              Manca il file <code>{f.name}</code>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
