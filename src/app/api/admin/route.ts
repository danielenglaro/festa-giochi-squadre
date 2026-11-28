import { FieldValue, type CollectionReference } from "firebase-admin/firestore";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { CHALLENGES, COUNTDOWN_MS } from "@/config/challenges";
import { EVENT_ID, PAST_EVENT_IDS } from "@/config/defaultEvent";
import { TEAM_IDS, TEAMS } from "@/config/teams";
import { adminDb } from "@/lib/firebase/admin";
import { ADMIN_COOKIE, isAdminRequest, screenKey } from "@/lib/identity";
import { cleanDisplayName, nameKey } from "@/lib/names";
import { balanceTeams, teamSize } from "@/lib/participants";
import { generatePassword } from "@/lib/passwords";
import { challengeComplete, runGoAt } from "@/lib/ranking";
import { fmtStopwatch } from "@/lib/format";
import { OUTFIT_PHASES, PHASES, outfitOn, type ChallengeDoc, type ChallengeRun, type EventDoc, type ParticipantDoc, type TeamId } from "@/lib/types";
import { ApiError, handle } from "@/lib/server/http";
import { addFeed, loadEvent, loadParticipants } from "@/lib/server/data";
import { savePhoto } from "@/lib/server/photos";
import {
  PRIVATE_SUBCOLLECTIONS,
  PUBLIC_SUBCOLLECTIONS,
  bracketsCol,
  challengesCol,
  credentialsCol,
  eventRef,
  feedCol,
  participantsCol,
  photosCol,
} from "@/lib/server/paths";

const Team = z.enum(TEAM_IDS);
const ChallengeId = z.enum(CHALLENGES.map((c) => c.id) as [string, ...string[]]);
const Phase = z.enum(PHASES);

const Action = z.discriminatedUnion("action", [
  /* Ospiti */
  z.object({ action: z.literal("addGuests"), names: z.array(z.string().max(100)).min(1).max(100) }),
  z.object({
    action: z.literal("updateGuest"),
    key: z.string().min(1),
    teamId: Team.nullable().optional(),
    /** Fuori dalle squadre (solo outfit, o andato via). */
    noTeam: z.boolean().optional(),
    character: z.string().max(60).optional(),
  }),
  z.object({ action: z.literal("removeGuest"), key: z.string().min(1) }),
  z.object({ action: z.literal("newPassword"), key: z.string().min(1) }),
  z.object({ action: z.literal("resetLogin"), key: z.string().min(1) }),
  z.object({ action: z.literal("setGuestPhoto"), key: z.string().min(1), dataUrl: z.string().max(1_400_000) }),
  z.object({ action: z.literal("balanceTeams"), all: z.boolean() }),

  /* Serata */
  z.object({ action: z.literal("setPhase"), phase: Phase }),
  z.object({ action: z.literal("setOutfitVote"), status: z.enum(["closed", "open", "done"]) }),
  /** Gara dei costumi sì/no (torneo + premiazione). */
  z.object({ action: z.literal("setOutfitContest"), on: z.boolean() }),
  z.object({ action: z.literal("revealTeams"), revealed: z.boolean() }),
  z.object({ action: z.literal("revealStep"), delta: z.union([z.literal(1), z.literal(-1)]), total: z.number().int().min(1).max(50) }),

  /* Sfide */
  z.object({ action: z.literal("showChallenge"), id: ChallengeId }),
  /** Parte il cronometro della squadra (una alla volta). */
  z.object({ action: z.literal("startRun"), id: ChallengeId, teamId: Team }),
  /** Ferma il cronometro e salva il tempo. */
  z.object({ action: z.literal("stopRun"), id: ChallengeId }),
  /** Fa ripartire il cronometro di una squadra fermata per sbaglio, da dove si era fermato. */
  z.object({ action: z.literal("resumeRun"), id: ChallengeId, teamId: Team }),
  /** Ferma senza salvare: la squadra rifarà la prova. */
  z.object({ action: z.literal("cancelRun"), id: ChallengeId }),
  /** Cancella il tempo di una squadra, che potrà rigiocare. */
  z.object({ action: z.literal("clearTime"), id: ChallengeId, teamId: Team }),
  z.object({ action: z.literal("resetChallenge"), id: ChallengeId }),
  /** Corregge a mano il tempo cronometrato di una squadra in un gioco (anche finito, anche se non aveva un tempo). */
  z.object({ action: z.literal("setTime"), id: ChallengeId, teamId: Team, ms: z.number().int().min(0).max(3_600_000) }),
  /** Quanti giocano per una squadra in un gioco, prima del suo "Via!" (null = quanti sono in squadra). */
  z.object({ action: z.literal("setPlayers"), id: ChallengeId, teamId: Team, players: z.number().int().min(1).max(30).nullable() }),
  /** Accende/spegne la correzione per i giocatori in un gioco "a persona". */
  z.object({ action: z.literal("setScaling"), id: ChallengeId, on: z.boolean() }),
  z.object({ action: z.literal("setStandingsTiebreak"), order: z.array(Team).max(4) }),
  /** Cancella tutti i tempi e le notizie dei minigiochi (le squadre restano). */
  z.object({ action: z.literal("resetChallenges") }),

  z.object({ action: z.literal("reset"), keepGuests: z.boolean() }),
  z.object({ action: z.literal("logout") }),
]);
export type AdminAction = z.infer<typeof Action>;

/** Il browser è il regista? (con la chiave per il link della TV) */
export async function GET(req: NextRequest) {
  const slug = EVENT_ID;
  const admin = isAdminRequest(req);
  return NextResponse.json({ admin, screenKey: admin ? screenKey(slug) : null });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    if (!isAdminRequest(req)) throw new ApiError(401, "Solo il festeggiato può farlo");
    const slug = EVENT_ID;
    const body = Action.parse(await req.json());

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(ADMIN_COOKIE);
      return res;
    }

    const result = await run(slug, body);
    return NextResponse.json(result ?? { ok: true });
  });
}

/** Password già usate: di questa festa e di quelle passate (mai ridare una password vecchia). */
async function takenPasswords(slug: string): Promise<Set<string>> {
  const snaps = await Promise.all([slug, ...PAST_EVENT_IDS].map((e) => credentialsCol(e).get()));
  return new Set(snaps.flatMap((s) => s.docs.map((d) => d.data().password as string)));
}

async function deleteAll(ref: CollectionReference) {
  const db = adminDb();
  const snap = await ref.get();
  // I batch di Firestore accettano al massimo 500 operazioni.
  for (let i = 0; i < snap.docs.length; i += 450) {
    const batch = db.batch();
    snap.docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

async function run(slug: string, body: Exclude<AdminAction, { action: "logout" }>): Promise<object | void> {
  const db = adminDb();
  const ev = eventRef(slug);
  const challengeRef = (id: string) => challengesCol(slug).doc(id);

  /** Aggiorna una sfida dentro una transazione. */
  const updateChallenge = (id: string, fn: (doc: ChallengeDoc) => Partial<ChallengeDoc>) =>
    db.runTransaction(async (tx) => {
      const snap = await tx.get(challengeRef(id));
      if (!snap.exists) throw new ApiError(409, "Prima mostra la sfida");
      tx.update(challengeRef(id), fn(snap.data() as ChallengeDoc));
    });

  switch (body.action) {
    /* ------------------------------ Ospiti ------------------------------ */
    case "addGuests": {
      // Una sola lettura per tutti i nomi (non una per nome): con 25 ospiti la differenza si sente.
      const names = body.names.map(cleanDisplayName).filter((n) => nameKey(n).length >= 2);
      const [, taken, already] = await Promise.all([
        loadEvent(slug),
        takenPasswords(slug),
        names.length ? db.getAll(...names.map((n) => participantsCol(slug).doc(nameKey(n)))) : Promise.resolve([]),
      ]);
      const exists = new Set(already.filter((d) => d.exists).map((d) => d.id));
      const batch = db.batch();
      const added: string[] = [];
      const skipped: string[] = [];
      for (const name of names) {
        const key = nameKey(name);
        if (exists.has(key) || added.includes(key)) {
          skipped.push(name);
          continue;
        }
        const password = generatePassword(Math.random, taken);
        taken.add(password);
        batch.create(participantsCol(slug).doc(key), {
          displayName: name,
          createdAt: Date.now() + added.length,
          teamId: null,
          loggedInAt: null,
          photoAt: null,
        } satisfies ParticipantDoc);
        batch.create(credentialsCol(slug).doc(key), { password });
        added.push(key);
      }
      await batch.commit();
      return { added: added.length, skipped };
    }

    case "updateGuest": {
      const ref = participantsCol(slug).doc(body.key);
      const snap = await ref.get();
      if (!snap.exists) throw new ApiError(404, "Ospite non trovato");
      const patch: Record<string, unknown> = {};
      if (body.teamId !== undefined) patch.teamId = body.teamId;
      if (body.teamId) patch.noTeam = false;
      if (body.noTeam !== undefined) patch.noTeam = body.noTeam;
      if (body.noTeam) patch.teamId = null;
      if (body.character !== undefined) patch.character = cleanDisplayName(body.character) || FieldValue.delete();
      await ref.update(patch);
      return;
    }

    case "removeGuest":
      await db
        .batch()
        .delete(participantsCol(slug).doc(body.key))
        .delete(credentialsCol(slug).doc(body.key))
        .delete(photosCol(slug).doc(body.key))
        .delete(bracketsCol(slug).doc(body.key))
        .commit();
      return;

    // Segnato come entrato per sbaglio (es. aperto da un altro telefono): torna in attesa, sparisce dagli arrivi.
    case "resetLogin": {
      const ref = participantsCol(slug).doc(body.key);
      if (!(await ref.get()).exists) throw new ApiError(404, "Ospite non trovato");
      await ref.update({ loggedInAt: null });
      return;
    }

    case "newPassword": {
      const password = generatePassword(Math.random, await takenPasswords(slug));
      await credentialsCol(slug).doc(body.key).set({ password });
      return { password };
    }

    case "setGuestPhoto":
      if (!(await participantsCol(slug).doc(body.key).get()).exists) throw new ApiError(404, "Ospite non trovato");
      await savePhoto(slug, body.key, body.dataUrl);
      return;

    case "balanceTeams": {
      const assignments = balanceTeams(await loadParticipants(slug), body.all);
      const batch = db.batch();
      for (const [key, teamId] of Object.entries(assignments)) batch.update(participantsCol(slug).doc(key), { teamId });
      await batch.commit();
      return;
    }

    /* ------------------------------ Serata ------------------------------ */
    case "setPhase": {
      const patch: Partial<EventDoc> = { phase: body.phase };
      // Entrare nel torneo apre il voto; passare alle fasi dopo lo chiude (si può riaprire).
      const event = await loadEvent(slug);
      if (!outfitOn(event) && OUTFIT_PHASES.includes(body.phase)) throw new ApiError(409, "La gara dei costumi è spenta: riaccendila dalla regia");
      if (body.phase === "outfit" && event.outfitVote === "closed") patch.outfitVote = "open";
      if (body.phase !== "outfit" && event.outfitVote === "open" && PHASES.indexOf(body.phase) > PHASES.indexOf("outfit")) {
        patch.outfitVote = "done";
      }
      if (body.phase === "premiazione") patch.revealStep = 0;
      await ev.update(patch);
      return;
    }

    case "setOutfitContest": {
      const event = await loadEvent(slug);
      const patch: Partial<EventDoc> = { outfitContest: body.on };
      // Spenta mentre si è in una sua fase: si passa alla fase giusta (dopo il torneo le squadre, dopo i giochi la classifica).
      if (!body.on && event.phase === "outfit") Object.assign(patch, { phase: "squadre", outfitVote: event.outfitVote === "open" ? "done" : event.outfitVote });
      if (!body.on && event.phase === "premiazione") patch.phase = "classifica";
      await ev.update(patch);
      return;
    }

    case "setOutfitVote":
      await ev.update({ outfitVote: body.status });
      return;

    case "revealTeams": {
      if (body.revealed) {
        const unassigned = (await loadParticipants(slug)).filter((p) => !p.teamId && !p.noTeam);
        if (unassigned.length) throw new ApiError(409, `Mancano ancora in squadra: ${unassigned.map((p) => p.displayName).join(", ")}`);
      }
      await ev.update({ teamsRevealed: body.revealed, ...(body.revealed ? { phase: "squadre" } : {}) });
      return;
    }

    case "revealStep": {
      const event = await loadEvent(slug);
      await ev.update({ revealStep: Math.min(body.total - 1, Math.max(0, event.revealStep + body.delta)) });
      return;
    }

    /* ------------------------------ Sfide ------------------------------ */
    // Una squadra alla volta, a cronometro: il tempo parte e si ferma qui sul server, così tutti i
    // dispositivi vedono lo stesso tempo. Il tempo dà la posizione nella sfida (e i punti).
    case "showChallenge": {
      const snap = await challengeRef(body.id).get();
      const batch = db.batch();
      if (!snap.exists) {
        batch.create(challengeRef(body.id), { status: "shown", times: {}, run: null, shownAt: Date.now() } satisfies ChallengeDoc);
      }
      await batch.update(ev, { currentChallengeId: body.id, phase: "sfide" }).commit();
      return;
    }

    case "startRun": {
      const ch = CHALLENGES.find((c) => c.id === body.id)!;
      let run: ChallengeRun | null = null;
      // Si fissa adesso quanti giocano (quelli scelti dalla regia prima del Via, altrimenti quanti sono in squadra):
      // serve a riportare a 5 il tempo dei giochi a persona. Da qui in poi per questo gioco non cambia più.
      const inTeam = teamSize(await loadParticipants(slug), body.teamId);
      await db.runTransaction(async (tx) => {
        const challenges = await tx.get(challengesCol(slug));
        const busy = challenges.docs.find((d) => (d.data() as ChallengeDoc).run);
        if (busy) throw new ApiError(409, `Stanno già giocando ${TEAMS[(busy.data() as ChallengeDoc).run!.teamId].article}: ferma prima il loro cronometro`);
        const doc = challenges.docs.find((d) => d.id === body.id);
        if (!doc) throw new ApiError(409, "Prima mostra la sfida");
        if ((doc.data() as ChallengeDoc).times[body.teamId] !== undefined) throw new ApiError(409, "Questa squadra ha già un tempo: usa “Rifai” per farla rigiocare");
        const players = (doc.data() as ChallengeDoc).players?.[body.teamId] ?? inTeam;
        // Prima il 3-2-1 su TV e telefoni: il tempo comincia a contare alla fine.
        const goAt = Date.now() + COUNTDOWN_MS;
        run = { teamId: body.teamId, startedAt: goAt, goAt, players };
        tx.update(challengeRef(body.id), { run, status: "running" });
      });
      await addFeed(slug, `${ch.emoji} Tocca ${TEAMS[body.teamId].article.replace(/^I /, "ai ")}! ⏱️`, body.teamId);
      // Il telecomando cambia schermata con questa risposta, senza aspettare il tempo reale (sui telefoni a volte tarda).
      return { run };
    }

    case "resumeRun": {
      let run: ChallengeRun | null = null;
      await db.runTransaction(async (tx) => {
        const challenges = await tx.get(challengesCol(slug));
        const busy = challenges.docs.find((d) => (d.data() as ChallengeDoc).run);
        if (busy) throw new ApiError(409, `Stanno già giocando ${TEAMS[(busy.data() as ChallengeDoc).run!.teamId].article}: ferma prima il loro cronometro`);
        const doc = challenges.docs.find((d) => d.id === body.id);
        const data = doc?.data() as ChallengeDoc | undefined;
        const ms = data?.times[body.teamId];
        if (!data || ms === undefined) throw new ApiError(409, "Questa squadra non ha un tempo da riprendere");
        // Riparte da dove si era fermato, dopo un altro 3-2-1: alla fine del conto è come se fosse partito `ms` prima.
        // Il numero di giocatori resta quello del Via.
        const goAt = Date.now() + COUNTDOWN_MS;
        run = { teamId: body.teamId, startedAt: goAt - ms, goAt, players: data.players?.[body.teamId], resumed: true };
        if (run.players === undefined) delete run.players;
        const times = { ...data.times };
        delete times[body.teamId];
        tx.update(challengeRef(body.id), { run, times, status: "running" });
      });
      await ev.update({ standingsTiebreak: null });
      return { run };
    }

    case "stopRun": {
      const ch = CHALLENGES.find((c) => c.id === body.id)!;
      let result: { teamId: TeamId; ms: number } | null = null;
      await updateChallenge(body.id, (doc) => {
        if (!doc.run) throw new ApiError(409, "Nessuna squadra sta giocando");
        if (Date.now() < runGoAt(doc.run)) throw new ApiError(409, "Il cronometro non è ancora partito: aspetta il VIA (o usa Annulla)");
        const ms = Math.max(0, Date.now() - doc.run.startedAt);
        result = { teamId: doc.run.teamId, ms };
        const times = { ...doc.times, [doc.run.teamId]: ms };
        const players = { ...doc.players, ...(doc.run.players ? { [doc.run.teamId]: doc.run.players } : {}) };
        return { times, players, run: null, status: challengeComplete({ times }) ? "done" : "running" };
      });
      const r = result as { teamId: TeamId; ms: number } | null;
      await Promise.all([
        r ? addFeed(slug, `${TEAMS[r.teamId].article}: ${fmtStopwatch(r.ms)} in “${ch.title}”`, r.teamId) : null,
        ev.update({ standingsTiebreak: null }),
      ]);
      return { stopped: r };
    }

    case "cancelRun":
      await updateChallenge(body.id, (doc) => ({ run: null, status: Object.keys(doc.times).length ? doc.status : "shown" }));
      return;

    case "clearTime":
      await updateChallenge(body.id, (doc) => {
        if (doc.run?.teamId === body.teamId) throw new ApiError(409, "Questa squadra sta giocando adesso");
        const times = { ...doc.times };
        delete times[body.teamId];
        const players = { ...doc.players };
        delete players[body.teamId];
        return { times, players, status: Object.keys(times).length || doc.run ? "running" : "shown" };
      });
      await ev.update({ standingsTiebreak: null });
      return;

    case "resetChallenge": {
      await challengeRef(body.id).delete();
      const event = await loadEvent(slug);
      await ev.update({ standingsTiebreak: null, ...(event.currentChallengeId === body.id ? { currentChallengeId: null } : {}) });
      return;
    }

    case "setTime": {
      // Se la squadra non aveva un tempo (es. cronometro dimenticato) i giocatori si fissano adesso.
      const players = teamSize(await loadParticipants(slug), body.teamId);
      await updateChallenge(body.id, (doc) => {
        if (doc.run?.teamId === body.teamId) throw new ApiError(409, "Questa squadra sta giocando adesso: prima fermala");
        const times = { ...doc.times, [body.teamId]: body.ms };
        const patch: Partial<ChallengeDoc> = { times, status: doc.run ? "running" : challengeComplete({ times }) ? "done" : "running" };
        if (doc.players?.[body.teamId] === undefined) patch.players = { ...doc.players, [body.teamId]: players };
        return patch;
      });
      // I punti cambiano: lo spareggio già deciso potrebbe non valere più.
      await ev.update({ standingsTiebreak: null });
      return;
    }

    case "setPlayers":
      // Solo prima del Via: dopo, per questo gioco il numero resta quello (anche a cronometro fermato).
      await updateChallenge(body.id, (doc) => {
        if (doc.run?.teamId === body.teamId || doc.times[body.teamId] !== undefined) {
          throw new ApiError(409, "Questa squadra ha già giocato: il numero si cambia dal prossimo gioco");
        }
        const players = { ...doc.players };
        if (body.players === null) delete players[body.teamId];
        else players[body.teamId] = body.players;
        return { players };
      });
      return;

    case "setScaling":
      if (!CHALLENGES.find((c) => c.id === body.id)?.perPerson) throw new ApiError(400, "In questo gioco i tempi non si correggono");
      await updateChallenge(body.id, () => ({ scaling: body.on }));
      await ev.update({ standingsTiebreak: null });
      return;

    case "setStandingsTiebreak":
      await ev.update({ standingsTiebreak: body.order.length ? body.order : null });
      return;

    case "resetChallenges":
      await deleteAll(challengesCol(slug));
      await deleteAll(feedCol(slug));
      await ev.update({ currentChallengeId: null, standingsTiebreak: null });
      return;

    case "reset": {
      const subs = body.keepGuests ? ["challenges", "feed", "outfitBrackets"] : [...PUBLIC_SUBCOLLECTIONS, ...PRIVATE_SUBCOLLECTIONS];
      for (const sub of subs) await deleteAll(ev.collection(sub));
      if (body.keepGuests) {
        const parts = await participantsCol(slug).get();
        const batch = db.batch();
        parts.docs.forEach((d) => batch.update(d.ref, { outfitDoneAt: null }));
        await batch.commit();
      }
      await ev.update({
        phase: "arrivi",
        outfitVote: "closed",
        teamsRevealed: false,
        currentChallengeId: null,
        standingsTiebreak: null,
        revealStep: 0,
      } satisfies Partial<EventDoc>);
      return;
    }
  }
}
