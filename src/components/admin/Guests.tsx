"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState, useSyncExternalStore } from "react";
import { TEAM_IDS, TEAMS } from "@/config/teams";
import { photoUrlFor } from "@/lib/client/photos";
import { byName, matchParticipants } from "@/lib/participants";
import type { EventDoc, Participant } from "@/lib/types";
import { Avatar } from "../party";
import { PhotoCapture } from "../phone/PhotoCapture";
import { Button, Collapsible, inputClass } from "../ui";
import type { Actions } from "./useAdmin";

const noSubscribe = () => () => {};
const useOrigin = () => useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");

type Props = { event: EventDoc; participants: Participant[]; passwords: Record<string, string>; onPasswordsChanged: () => void } & Actions;

/** Elenco ospiti: aggiunta in blocco, squadra, credenziali, foto di riserva. */
export function Guests(props: Props) {
  const { participants, act, busy } = props;
  const [names, setNames] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState<{ key: string; mode: "credentials" | "photo" } | null>(null);

  const add = async () => {
    const list = names.split("\n").map((n) => n.trim()).filter(Boolean);
    if (!list.length) return;
    const r = await act<{ added: number; skipped: string[] }>({ action: "addGuests", names: list });
    if (r) {
      setNames("");
      setResult(`Aggiunti ${r.added}${r.skipped.length ? ` · già presenti: ${r.skipped.join(", ")}` : ""}`);
      props.onPasswordsChanged();
    }
  };

  const counts = TEAM_IDS.map((t) => participants.filter((p) => p.teamId === t).length);
  const shown = filter ? matchParticipants(filter, participants, 100) : [...participants].sort(byName);
  type Group = { id: string; title: string | null; color: string | null; ink: string | null; people: Participant[] };
  const groups: Group[] = [
    { id: "none", title: "Senza squadra", color: null, ink: null, people: shown.filter((p) => !p.teamId && !p.noTeam) },
    ...TEAM_IDS.map((t) => ({ id: t, title: TEAMS[t].name, color: TEAMS[t].color, ink: TEAMS[t].ink, people: shown.filter((p) => p.teamId === t) })),
    { id: "out", title: "📣 Fuori dalle squadre (solo outfit / andati via)", color: null, ink: null, people: shown.filter((p) => p.noTeam) },
  ].filter((g) => g.people.length > 0);
  const selected = open && participants.find((p) => p.key === open.key);

  return (
    <Collapsible
      open
      title={
        <span>
          👥 Ospiti <span className="text-base font-normal text-muted">({participants.length})</span>
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {TEAM_IDS.map((t, i) => (
            <span key={t} className="rounded-full px-3 py-1 font-bold" style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}>
              {TEAMS[t].name} {counts[i]}
            </span>
          ))}
          <span className="rounded-full bg-white/5 px-3 py-1">Senza squadra {participants.filter((p) => !p.teamId && !p.noTeam).length}</span>
          <span className="rounded-full bg-white/5 px-3 py-1">📣 Fuori {participants.filter((p) => p.noTeam).length}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" className="text-sm" disabled={busy} onClick={() => act({ action: "balanceTeams", all: false })}>
            🎲 Metti in squadra chi manca
          </Button>
          <Button
            variant="ghost"
            className="text-sm"
            disabled={busy || props.event.teamsRevealed}
            onClick={() => confirm("Rimescolare TUTTE le squadre da capo?") && act({ action: "balanceTeams", all: true })}
          >
            🔀 Rimescola tutti
          </Button>
        </div>

        <input className={inputClass} placeholder="🔍 Cerca un ospite…" value={filter} onChange={(e) => setFilter(e.target.value)} />

        {/* Senza ricerca: raggruppati per squadra (prima chi non ce l'ha ancora). Con la ricerca: i risultati e basta. */}
        {(filter ? [{ id: "found", title: null, color: null, ink: null, people: shown }] : groups).map((g) => (
          <section key={g.id} className="flex flex-col gap-1">
            {g.title && (
              <h3
                className="sticky top-0 z-10 flex items-center justify-between rounded-xl px-3 py-1.5 text-sm font-extrabold"
                style={{ background: g.color ?? "rgb(255 255 255 / 0.08)", color: g.ink ?? undefined }}
              >
                <span>{g.title}</span>
                <span>{g.people.length}</span>
              </h3>
            )}
            <ul className="flex flex-col divide-y divide-line">
              {g.people.map((p) => (
                <li key={p.key} className="flex items-center gap-3 border-l-4 py-2 pl-2" style={{ borderColor: p.teamId ? TEAMS[p.teamId].color : "transparent" }}>
                  <button onClick={() => setOpen({ key: p.key, mode: "photo" })} title="Scatta o cambia la foto">
                    <Avatar name={p.displayName} src={photoUrlFor(p)} size={44} />
                  </button>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">
                      {p.loggedInAt ? "🟢" : "⚪"} {p.displayName}
                    </span>
                    {p.character && <span className="block truncate text-sm text-muted">{p.character}</span>}
                  </span>
                  <span className="flex gap-1" role="group" aria-label={`Squadra di ${p.displayName}`}>
                    {TEAM_IDS.map((t) => (
                      <button
                        key={t}
                        title={TEAMS[t].name}
                        aria-pressed={p.teamId === t}
                        onClick={() => {
                          // Dopo l'annuncio delle squadre un tocco sbagliato sposterebbe l'ospite a festa in corso.
                          if (props.event.teamsRevealed) {
                            if (p.teamId === t || !confirm(`${p.noTeam ? "Far rientrare" : "Spostare"} ${p.displayName} nei ${TEAMS[t].name}?`)) return;
                            act({ action: "updateGuest", key: p.key, teamId: t });
                          } else act({ action: "updateGuest", key: p.key, teamId: p.teamId === t ? null : t });
                        }}
                        className={`h-7 w-7 rounded-full text-xs font-bold transition ${p.teamId === t ? "scale-110 ring-2 ring-ink" : "opacity-30 hover:opacity-70"}`}
                        style={{ background: TEAMS[t].color, color: TEAMS[t].ink }}
                      >
                        {TEAMS[t].name[0]}
                      </button>
                    ))}
                    <button
                      title="Fuori dalle squadre: fa solo il torneo outfit, o è andato via"
                      aria-pressed={!!p.noTeam}
                      onClick={() => {
                        if (p.noTeam) return;
                        const msg = `${p.displayName} esce dalle squadre (solo torneo outfit / andato via)?${p.teamId ? ` Da adesso i ${TEAMS[p.teamId].name} contano un giocatore in meno.` : ""}`;
                        if (props.event.teamsRevealed && !confirm(msg)) return;
                        act({ action: "updateGuest", key: p.key, noTeam: true });
                      }}
                      className={`h-7 w-7 rounded-full bg-white/10 text-sm transition ${p.noTeam ? "scale-110 ring-2 ring-ink" : "opacity-40 hover:opacity-80"}`}
                    >
                      📣
                    </button>
                  </span>
                  <button onClick={() => setOpen({ key: p.key, mode: "credentials" })} className="rounded-xl bg-white/5 px-2 py-1" title="Credenziali">
                    🔑
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <Collapsible title="➕ Aggiungi ospiti">
          <div className="flex flex-col gap-2">
            <textarea
              className={`${inputClass} min-h-28`}
              placeholder={"Un ospite per riga, Nome Cognome\nMario Rossi\nAnna Bianchi"}
              value={names}
              onChange={(e) => setNames(e.target.value)}
            />
            <Button onClick={add} disabled={busy || !names.trim()}>
              Aggiungi e genera le password
            </Button>
            {result && <p className="text-sm text-muted">{result}</p>}
          </div>
        </Collapsible>
      </div>

      {selected && open && (
        <Modal onClose={() => setOpen(null)}>
          {open.mode === "credentials" ? (
            <CredentialsCard {...props} guest={selected} password={props.passwords[selected.key]} />
          ) : (
            <div className="flex flex-col gap-3">
              <h3 className="text-2xl font-extrabold">📷 Foto di {selected.displayName}</h3>
              <PhotoCapture
                saveLabel="Salva la foto"
                onSave={async (dataUrl) => {
                  const r = await act({ action: "setGuestPhoto", key: selected.key, dataUrl });
                  if (!r) throw new Error("Salvataggio non riuscito");
                  setOpen(null);
                }}
                onCancel={() => setOpen(null)}
              />
            </div>
          )}
        </Modal>
      )}
    </Collapsible>
  );
}

/** Credenziali grandi da mostrare all'ospite, con un QR che lo fa entrare direttamente. */
function CredentialsCard({ guest, password, act, busy, onPasswordsChanged }: Props & { guest: Participant; password: string | undefined }) {
  const origin = useOrigin();
  const url = password ? `${origin}/#login=${encodeURIComponent(password)}` : "";
  const [confirmRemove, setConfirmRemove] = useState(false);
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <p className="text-sm uppercase tracking-widest text-muted">Nome</p>
      <p className="-mt-3 text-4xl font-extrabold">{guest.displayName}</p>
      <p className="text-sm uppercase tracking-widest text-muted">Password</p>
      <p className="-mt-3 font-mono text-5xl font-extrabold text-yellow">{password ?? "…"}</p>
      {url && (
        <div className="rounded-2xl bg-white p-3">
          <QRCodeSVG value={url} size={200} />
        </div>
      )}
      <p className="text-sm text-muted">Inquadrando il QR entra direttamente, senza scrivere nulla.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          variant="ghost"
          className="text-sm"
          disabled={busy}
          onClick={async () => (await act({ action: "newPassword", key: guest.key })) && onPasswordsChanged()}
        >
          🔄 Nuova password
        </Button>
        {guest.loggedInAt && (
          <Button
            variant="ghost"
            className="text-sm"
            disabled={busy}
            onClick={() =>
              confirm(`${guest.displayName} risulta entrato: rimetterlo in attesa? Se l'hai aperto tu da un telefono, prima premi "Esci" su quel telefono.`) &&
              act({ action: "resetLogin", key: guest.key })
            }
          >
            ⏪ Rimetti in attesa
          </Button>
        )}
        {confirmRemove ? (
          <Button variant="danger" className="text-sm" disabled={busy} onClick={() => act({ action: "removeGuest", key: guest.key })}>
            Sì, togli {guest.displayName}
          </Button>
        ) : (
          <Button variant="danger" className="text-sm" onClick={() => setConfirmRemove(true)}>
            Togli dalla lista
          </Button>
        )}
      </div>
    </div>
  );
}

export function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="relative max-h-[95vh] w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-night-2 p-6" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-4 top-4 text-2xl text-muted" aria-label="Chiudi">
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

/** Cerca un ospite e mostra subito le sue credenziali (accoglienza all'arrivo). */
export function WelcomeDesk(props: Props) {
  const [q, setQ] = useState("");
  const [key, setKey] = useState<string | null>(null);
  const matches = matchParticipants(q, props.participants, 6);
  const guest = key ? props.participants.find((p) => p.key === key) : null;
  return (
    <div className="flex flex-col gap-3">
      <input className={inputClass} placeholder="🔍 Chi è arrivato? Scrivi il nome…" value={q} onChange={(e) => (setQ(e.target.value), setKey(null))} />
      {!guest && matches.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {matches.map((p) => (
            <li key={p.key}>
              <button onClick={() => setKey(p.key)} className="rounded-full bg-white/10 px-4 py-2 font-bold hover:bg-white/20">
                {p.loggedInAt ? "🟢" : "⚪"} {p.displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
      {guest && (
        <div className="rounded-3xl bg-black/30 p-4">
          <CredentialsCard {...props} guest={guest} password={props.passwords[guest.key]} />
          <button onClick={() => (setKey(null), setQ(""))} className="mt-3 w-full text-sm text-muted underline">
            Fatto, prossimo ospite
          </button>
        </div>
      )}
    </div>
  );
}
