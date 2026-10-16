"use client";

import { useCallback, useEffect, useState } from "react";
import type { LoginResponse } from "@/app/api/login/route";
import { TEAMS } from "@/config/teams";
import { IDENTITY_CHANGED, getJson, postJson, setExpectedGuest } from "@/lib/client/api";
import { photoUrlFor } from "@/lib/client/photos";
import { useEventData, type EventData } from "@/lib/client/useEventData";
import type { EventDoc, Participant } from "@/lib/types";
import { NeonTitle } from "./NeonTitle";
import { Avatar, TeamBackdrop } from "./party";
import { HuntPhone } from "./phone/HuntPhone";
import { LoginForm } from "./phone/Login";
import { OutfitTournament } from "./phone/OutfitTournament";
import { AdvantagePhone, ChallengePhone, TeamReveal } from "./phone/PhaseViews";
import { PhotoCapture } from "./phone/PhotoCapture";
import { Button, Card, ErrorText, EventGate, Notice, Shell, Spinner } from "./ui";

export default function PhoneApp() {
  const data = useEventData();
  /** undefined = sto controllando il cookie; null = non entrato. */
  const [myKey, setMyKey] = useState<string | null | undefined>(undefined);

  const whoAmI = useCallback(() => {
    // Chiede al server chi è entrato in questo browser, senza dare per scontato chi eravamo.
    setExpectedGuest(null);
    return getJson<{ key: string }>(`/api/me`)
      .then((r) => setMyKey(r.key))
      // Solo il server che dice "non sei entrato" riporta al login: con la rete che va e viene resta com'era.
      .catch((e: Error & { status?: number }) => {
        if (e.status === 401 || e.status === 403) setMyKey(null);
        else setMyKey((k) => (k === undefined ? null : k));
      });
  }, []);

  useEffect(() => setExpectedGuest(myKey ?? null), [myKey]);

  // L'accesso vale per tutto il browser: tornando su questa scheda, o se il server segnala che è entrato
  // qualcun altro, ricontrolliamo chi siamo.
  useEffect(() => {
    const recheck = () => document.visibilityState === "visible" && void whoAmI();
    const changed = () => void whoAmI();
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener(IDENTITY_CHANGED, changed);
    return () => {
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener(IDENTITY_CHANGED, changed);
    };
  }, [whoAmI]);

  useEffect(() => {
    // Il QR mostrato dal festeggiato porta la password nel frammento: #login=<password>
    const m = /^#login=(.+)$/.exec(window.location.hash);
    if (m) {
      history.replaceState(null, "", window.location.pathname);
      postJson<LoginResponse>(`/api/login`, { password: decodeURIComponent(m[1]) })
        .catch(() => {})
        .finally(whoAmI);
    } else {
      void whoAmI();
    }
  }, [whoAmI]);

  const me = myKey ? data.participants.find((p) => p.key === myKey) : undefined;
  // Tolto dalla lista dal festeggiato: si torna all'ingresso.
  const removed = !!myKey && !data.loading && data.participants.length > 0 && !me;

  const logout = async () => {
    await postJson(`/api/logout`, {}).catch(() => {});
    setMyKey(null);
  };

  const team = data.event?.teamsRevealed && me?.teamId ? me.teamId : null;

  return (
    <Shell>
      <TeamBackdrop teamId={team} />
      <EventGate {...data}>
        {data.event && (
          <>
            <header className="py-2">
              <NeonTitle title={data.event.title} edition={data.event.edition} size="sm" flicker="once" />
            </header>
            {myKey === undefined ? (
              <Spinner label="Ti riconosco…" />
            ) : !myKey || removed ? (
              <LoginForm onLogin={whoAmI} />
            ) : !me ? (
              <Spinner />
            ) : (
              <>
                <MeBar me={me} event={data.event} onLogout={logout} />
                <Main me={me} data={data} event={data.event} />
              </>
            )}
          </>
        )}
      </EventGate>
    </Shell>
  );
}

function MeBar({ me, event, onLogout }: { me: Participant; event: EventDoc; onLogout: () => void }) {
  const team = event.teamsRevealed && me.teamId ? TEAMS[me.teamId] : null;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-black/25 px-3 py-2 text-sm backdrop-blur">
      <Avatar name={me.displayName} src={photoUrlFor(me)} size={36} ring={team?.color} />
      <span className="min-w-0 flex-1">
        <b className="block truncate">{me.displayName}</b>
        {team ? <span className="font-bold">Squadra {team.name}</span> : me.character && <span className="text-muted">{me.character}</span>}
      </span>
      <button onClick={onLogout} className="text-muted underline">
        Esci
      </button>
    </div>
  );
}

function Main({ me, data, event }: { me: Participant; data: EventData; event: EventDoc }) {
  const [editingPhoto, setEditingPhoto] = useState(false);
  const [later, setLater] = useState(false);

  // Durante arrivi e torneo si chiede la foto dell'outfit (senza non si è in gara); si può rimandare.
  const askPhoto = !me.photoAt && !later && (event.phase === "arrivi" || event.phase === "outfit");
  if (askPhoto || editingPhoto) {
    return (
      <SelfieStep
       
        me={me}
        onDone={() => setEditingPhoto(false)}
        onCancel={() => {
          setEditingPhoto(false);
          setLater(true);
        }}
        cancelLabel={me.photoAt ? "Annulla" : "Più tardi (senza foto non partecipi al torneo outfit)"}
      />
    );
  }

  // Fuori dalle squadre (solo outfit, o andato via): nelle fasi a squadre fa il tifo.
  if (me.noTeam && (event.phase === "squadre" || event.phase === "vantaggio" || event.phase === "caccia")) {
    return (
      <Notice emoji="📣" title="Stasera fai il tifo!">
        Il torneo dei vestiti è anche tuo: guarda lo schermo.
      </Notice>
    );
  }

  switch (event.phase) {
    case "arrivi":
      return <Welcome me={me} onChangePhoto={() => setEditingPhoto(true)} />;
    case "outfit":
      return <OutfitTournament status={event.outfitVote} />;
    case "squadre":
      return event.teamsRevealed ? (
        <TeamReveal me={me} participants={data.participants} />
      ) : (
        <Notice emoji="🥁" title="Tra poco le squadre…">Tieni d&apos;occhio lo schermo!</Notice>
      );
    case "sfide":
      return <ChallengePhone event={event} challenges={data.challenges} teamId={me.teamId} />;
    case "vantaggio":
      return <AdvantagePhone event={event} challenges={data.challenges} teamId={me.teamId} participants={data.participants} />;
    case "caccia":
      return me.teamId ? (
        <HuntPhone teamId={me.teamId} state={data.hunt.find((h) => h.teamId === me.teamId)} winner={event.winnerTeam} />
      ) : (
        <Notice emoji="🤔" title="Non sei in nessuna squadra">Chiedi al festeggiato!</Notice>
      );
    case "finale":
      return event.winnerTeam ? (
        <Notice emoji="🏆" title={`${TEAMS[event.winnerTeam].article} hanno trovato il tesoro!`}>
          {event.winnerTeam === me.teamId ? "Siete i campioni! 🎉" : "Complimenti ai vincitori! Guardate lo schermo."}
        </Notice>
      ) : (
        <Notice emoji="🏁" title="La caccia è finita" />
      );
    case "premiazione":
      return <Notice emoji="👑" title="Premiazione del miglior outfit">Guarda lo schermo! 👀</Notice>;
  }
}

function SelfieStep({
  me,
  onDone,
  onCancel,
  cancelLabel,
}: {
  me: Participant;
  onDone: () => void;
  onCancel: () => void;
  cancelLabel: string;
}) {
  return (
    <Card className="animate-slide-up">
      <h2 className="mb-1 text-2xl font-extrabold">📸 La foto del tuo outfit</h2>
      <p className="mb-4 text-muted">Servirà per il torneo del miglior costume, {me.displayName.split(" ")[0]}!</p>
      <PhotoCapture
        onSave={async (dataUrl) => {
          await postJson(`/api/me/photo`, { dataUrl });
          onDone();
        }}
        onCancel={onCancel}
        cancelLabel={cancelLabel}
      />
    </Card>
  );
}

function Welcome({ me, onChangePhoto }: { me: Participant; onChangePhoto: () => void }) {
  const [character, setCharacter] = useState(me.character ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Foto e risposta già fatte: schermata d'attesa, così non sembra che manchi qualcosa.
  const [editing, setEditing] = useState(!(me.photoAt && me.character));
  // Uscendo dal campo si salva soltanto; col pulsante, se c'è tutto, si passa all'attesa.
  const save = async (done = false) => {
    setError(null);
    try {
      await postJson(`/api/me`, { character });
      setSaved(true);
      if (done && me.photoAt && character.trim()) setEditing(false);
    } catch (e) {
      setSaved(false);
      setError((e as Error).message);
    }
  };

  if (!editing) {
    return (
      <Card className="flex flex-col items-center gap-4 py-10 text-center animate-pop">
        <span className="text-7xl">🎉</span>
        <span className="text-3xl font-extrabold">Tutto pronto!</span>
        <span className="text-lg text-muted">
          Goditi la festa: quando si parte
          <br />
          te ne accorgerai su questo telefono.
        </span>
        <span className="flex gap-2 py-2" aria-hidden>
          {[0, 0.2, 0.4].map((d) => (
            <span key={d} className="h-3 w-3 animate-pulse rounded-full bg-pink" style={{ animationDelay: `${d}s` }} />
          ))}
        </span>
        <button onClick={() => setEditing(true)} className="text-sm text-muted underline">
          Cambia foto o risposta
        </button>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col items-center gap-4 text-center animate-slide-up">
      <Avatar name={me.displayName} src={photoUrlFor(me)} size={160} />
      <button onClick={onChangePhoto} className="text-sm text-muted underline">
        {me.photoAt ? "Cambia foto" : "📸 Aggiungi la foto del tuo outfit"}
      </button>
      <label className="flex w-full flex-col items-center gap-3">
        <span className="flex flex-col items-center gap-1">
          <span className="text-2xl font-extrabold">Ah ma non era…? 🤔</span>
          <span className="text-muted">Dove dovevi andare stasera?</span>
        </span>
        <input
          value={character}
          onChange={(e) => (setCharacter(e.target.value), setSaved(false))}
          onBlur={() => save()}
          placeholder="es. Funerale, Matrimonio, Sala operatoria…"
          maxLength={40}
          className="w-full rounded-2xl border border-line bg-night px-4 py-3 text-center text-xl outline-none focus:border-pink"
        />
        <Button variant="ghost" onClick={() => save(true)} className="w-full text-lg">
          {saved ? "✓ Salvato" : "Salva"}
        </Button>
        <ErrorText>{error}</ErrorText>
      </label>
    </Card>
  );
}
