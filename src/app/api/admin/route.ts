import { FieldValue, type CollectionReference } from "firebase-admin/firestore";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { CHALLENGES } from "@/config/challenges";
import { missingPlaceholders } from "@/config/hunt";
import { EVENT_ID } from "@/config/defaultEvent";
import { TEAM_IDS, TEAMS, allSlipIds } from "@/config/teams";
import { dartsFor } from "@/lib/advantage";
import { generateCodes } from "@/lib/codes";
import { adminDb } from "@/lib/firebase/admin";
import { newHuntDoc, requirement } from "@/lib/hunt";
import { ADMIN_COOKIE, isAdminRequest, screenKey } from "@/lib/identity";
import { cleanDisplayName, nameKey } from "@/lib/names";
import { balanceTeams, teamSize } from "@/lib/participants";
import { generatePassword } from "@/lib/passwords";
import { challengeComplete, standings } from "@/lib/ranking";
import { fmtStopwatch } from "@/lib/format";
import { PHASES, type ChallengeDoc, type EventDoc, type HuntDoc, type ParticipantDoc, type TeamId } from "@/lib/types";
import { fromDataUrl } from "@/lib/server/binary";
import { ApiError, handle } from "@/lib/server/http";
import { addFeed, feedDoc, loadChallenges, loadEvent, loadParticipants } from "@/lib/server/data";
import { advanceTeam, readHunt, teamSteps } from "@/lib/server/hunt";
import { savePhoto } from "@/lib/server/photos";
import {
  PRIVATE_SUBCOLLECTIONS,
  PUBLIC_SUBCOLLECTIONS,
  bracketsCol,
  challengesCol,
  codesRef,
  credentialsCol,
  eventRef,
  feedCol,
  huntCol,
  mediaCol,
  mediaId,
  participantsCol,
  photosCol,
} from "@/lib/server/paths";

const Team = z.enum(TEAM_IDS);
const ChallengeId = z.enum(CHALLENGES.map((c) => c.id) as [string, ...string[]]);
const Phase = z.enum(PHASES);

/** Inizio del messaggio quando mancano indizi: la regia lo riconosce e chiede se partire lo stesso. */
const MISSING_CLUES = "Mancano ancora degli indizi:";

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
  z.object({ action: z.literal("revealTeams"), revealed: z.boolean() }),
  z.object({ action: z.literal("revealStep"), delta: z.union([z.literal(1), z.literal(-1)]), total: z.number().int().min(1).max(50) }),

  /* Sfide */
  z.object({ action: z.literal("showChallenge"), id: ChallengeId }),
  /** Parte il cronometro della squadra (una alla volta). */
  z.object({ action: z.literal("startRun"), id: ChallengeId, teamId: Team }),
  /** Ferma il cronometro e salva il tempo. */
  z.object({ action: z.literal("stopRun"), id: ChallengeId }),
  /** Ferma senza salvare: la squadra rifarà la prova. */
  z.object({ action: z.literal("cancelRun"), id: ChallengeId }),
  /** Cancella il tempo di una squadra, che potrà rigiocare. */
  z.object({ action: z.literal("clearTime"), id: ChallengeId, teamId: Team }),
  z.object({ action: z.literal("resetChallenge"), id: ChallengeId }),
  /** Correzione a mano del tempo totale (ms, anche negativa). */
  z.object({ action: z.literal("adjustTime"), teamId: Team, deltaMs: z.number().int().min(-600_000).max(600_000) }),
  z.object({ action: z.literal("setStandingsTiebreak"), order: z.array(Team).max(4) }),

  /* Caccia */
  z.object({ action: z.literal("showHuntRules"), show: z.boolean() }),
  /** `force`: parte anche con indizi ancora da scrivere (per le prove). */
  z.object({ action: z.literal("startHunt"), force: z.boolean().optional() }),
  z.object({ action: z.literal("dartsPassed"), teamId: Team }),
  /** `step`: la tappa che la regia sta guardando; se nel frattempo la squadra è andata avanti, non si fa nulla. */
  z.object({ action: z.literal("sendHelp"), teamId: Team, step: z.number().int().optional() }),
  z.object({ action: z.literal("forceUnlock"), teamId: Team, step: z.number().int().optional() }),
  z.object({ action: z.literal("setWinner"), teamId: Team.nullable() }),
  z.object({ action: z.literal("resetHunt") }),

  /* Preparazione */
  z.object({ action: z.literal("regenerateCodes") }),
  z.object({ action: z.literal("setSlipHidden"), slip: z.string().max(4), hidden: z.boolean() }),
  z.object({
    action: z.literal("uploadMedia"),
    teamId: Team,
    n: z.number().int().min(0).max(7),
    kind: z.literal("image"),
    dataUrl: z.string().max(1_400_000),
  }),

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

  /** Soglia delle freccette ricalcolata sui giocatori attuali, per le squadre che non le hanno ancora superate. */
  const refreshDartsThresholds = async (teams: TeamId[]) => {
    const event = await loadEvent(slug);
    if (!event.huntStartedAt || event.winnerTeam || !teams.length) return;
    const [challenges, guests] = await Promise.all([loadChallenges(slug), loadParticipants(slug)]);
    const { order } = standings(event, challenges);
    await db.runTransaction(async (tx) => {
      const docs = await Promise.all(teams.map((t) => tx.get(huntCol(slug).doc(t))));
      teams.forEach((t, i) => {
        if (!docs[i].exists) return;
        const doc = docs[i].data() as HuntDoc;
        const dartsStep = teamSteps(t).findIndex((s) => s.tipo === "sfida_frecciette");
        if (doc.step > dartsStep) return;
        tx.update(docs[i].ref, { dartsThreshold: dartsFor(order.indexOf(t), teamSize(guests, t)) });
      });
    });
  };

  switch (body.action) {
    /* ------------------------------ Ospiti ------------------------------ */
    case "addGuests": {
      // Una sola lettura per tutti i nomi (non una per nome): con 25 ospiti la differenza si sente.
      const names = body.names.map(cleanDisplayName).filter((n) => nameKey(n).length >= 2);
      const [, existing, already] = await Promise.all([
        loadEvent(slug),
        credentialsCol(slug).get(),
        names.length ? db.getAll(...names.map((n) => participantsCol(slug).doc(nameKey(n)))) : Promise.resolve([]),
      ]);
      const exists = new Set(already.filter((d) => d.exists).map((d) => d.id));
      const taken = new Set(existing.docs.map((d) => d.data().password as string));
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
      const before = (snap.data() as ParticipantDoc).teamId;
      const patch: Record<string, unknown> = {};
      if (body.teamId !== undefined) patch.teamId = body.teamId;
      if (body.teamId) patch.noTeam = false;
      if (body.noTeam !== undefined) patch.noTeam = body.noTeam;
      if (body.noTeam) patch.teamId = null;
      if (body.character !== undefined) patch.character = cleanDisplayName(body.character) || FieldValue.delete();
      await ref.update(patch);
      // A caccia in corso cambia chi tira le freccette: soglia di nuovo in proporzione ai giocatori rimasti.
      const after = "teamId" in patch ? (patch.teamId as TeamId | null) : before;
      if (before !== after) await refreshDartsThresholds([before, after].filter((t): t is TeamId => !!t));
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
      const existing = await credentialsCol(slug).get();
      const password = generatePassword(Math.random, new Set(existing.docs.map((d) => d.data().password as string)));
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
      // Entrare nel torneo apre il voto; passare alle squadre lo chiude (si può riaprire).
      const event = await loadEvent(slug);
      if (body.phase === "outfit" && event.outfitVote === "closed") patch.outfitVote = "open";
      if (body.phase !== "outfit" && event.outfitVote === "open" && PHASES.indexOf(body.phase) > PHASES.indexOf("outfit")) {
        patch.outfitVote = "done";
      }
      if (body.phase === "premiazione") patch.revealStep = 0;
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
      // Si fissa adesso quanti giocano: serve a riportare a 5 il tempo delle sfide a persona.
      const players = teamSize(await loadParticipants(slug), body.teamId);
      await db.runTransaction(async (tx) => {
        const challenges = await tx.get(challengesCol(slug));
        const busy = challenges.docs.find((d) => (d.data() as ChallengeDoc).run);
        if (busy) throw new ApiError(409, `Stanno già giocando ${TEAMS[(busy.data() as ChallengeDoc).run!.teamId].article}: ferma prima il loro cronometro`);
        const doc = challenges.docs.find((d) => d.id === body.id);
        if (!doc) throw new ApiError(409, "Prima mostra la sfida");
        if ((doc.data() as ChallengeDoc).times[body.teamId] !== undefined) throw new ApiError(409, "Questa squadra ha già un tempo: usa “Rifai” per farla rigiocare");
        tx.update(challengeRef(body.id), { run: { teamId: body.teamId, startedAt: Date.now(), players }, status: "running" });
      });
      await addFeed(slug, `${ch.emoji} Tocca ${TEAMS[body.teamId].article.replace(/^I /, "ai ")}! ⏱️`, body.teamId);
      return;
    }

    case "stopRun": {
      const ch = CHALLENGES.find((c) => c.id === body.id)!;
      let result: { teamId: TeamId; ms: number } | null = null;
      await updateChallenge(body.id, (doc) => {
        if (!doc.run) throw new ApiError(409, "Nessuna squadra sta giocando");
        const ms = Math.max(0, Date.now() - doc.run.startedAt);
        result = { teamId: doc.run.teamId, ms };
        const times = { ...doc.times, [doc.run.teamId]: ms };
        const players = { ...doc.players, ...(doc.run.players ? { [doc.run.teamId]: doc.run.players } : {}) };
        return { times, players, run: null, status: challengeComplete({ times }) ? "done" : "running" };
      });
      const r = result as { teamId: TeamId; ms: number } | null;
      if (r) await addFeed(slug, `${TEAMS[r.teamId].article}: ${fmtStopwatch(r.ms)} in “${ch.title}”`, r.teamId);
      await ev.update({ standingsTiebreak: null });
      return;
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
      if (event.currentChallengeId === body.id) await ev.update({ currentChallengeId: null });
      return;
    }

    case "adjustTime":
      await ev.update({ [`adjustMs.${body.teamId}`]: FieldValue.increment(body.deltaMs), standingsTiebreak: null });
      return;

    case "setStandingsTiebreak":
      await ev.update({ standingsTiebreak: body.order.length ? body.order : null });
      return;

    /* ------------------------------ Caccia ------------------------------ */
    case "showHuntRules":
      await ev.update({ huntRules: body.show });
      return;

    case "startHunt": {
      const [event, challenges, codes, guests] = await Promise.all([loadEvent(slug), loadChallenges(slug), codesRef(slug).get(), loadParticipants(slug)]);
      if (!codes.exists) throw new ApiError(409, "Mancano i codici dei foglietti: generali dalla pagina Prepara");
      const todo = missingPlaceholders();
      if (todo.length && !body.force) throw new ApiError(409, `${MISSING_CLUES} ${todo.join(", ")}`);
      // Ripartire cancellerebbe l'avanzamento di tutte le squadre: prima va azzerata la caccia apposta.
      if (event.huntStartedAt) throw new ApiError(409, "La caccia è già partita. Per ricominciarla da capo usa «Azzera la caccia al tesoro».");
      const st = standings(event, challenges);
      // Le soglie delle freccette dipendono dalla posizione: con una parità non sapremmo chi è davanti.
      if (st.ties.length) throw new ApiError(409, "C'è una parità in classifica: risolvila prima di partire");
      const now = Date.now();
      const batch = db.batch();
      st.order.forEach((teamId, position) => {
        batch.set(huntCol(slug).doc(teamId), newHuntDoc({ startAt: now, darts: dartsFor(position, teamSize(guests, teamId)) }) satisfies HuntDoc);
      });
      batch.update(ev, { phase: "caccia", huntStartedAt: now, huntEndedAt: null, winnerTeam: null, huntRules: false });
      batch.create(feedCol(slug).doc(), feedDoc("La caccia al tesoro è iniziata! 🗺️"));
      await batch.commit();
      return;
    }

    case "dartsPassed":
      await db.runTransaction(async (tx) => {
        const doc = await readHunt(tx, slug, body.teamId);
        const step = teamSteps(body.teamId)[doc.step];
        if (requirement(step, doc) !== "darts") throw new ApiError(409, "Questa squadra non è alle freccette");
        advanceTeam(tx, slug, body.teamId, doc, `${TEAMS[body.teamId].article} hanno superato le freccette! 🎯`);
      });
      return;

    case "sendHelp":
      await db.runTransaction(async (tx) => {
        const doc = await readHunt(tx, slug, body.teamId);
        if (body.step !== undefined && body.step !== doc.step) throw new ApiError(409, "Nel frattempo la squadra è andata avanti: nessun aiuto inviato");
        const step = teamSteps(body.teamId)[doc.step];
        if (!step.aiuto) throw new ApiError(409, "Questo step non ha un aiuto");
        if (doc.helpShown.includes(step.n)) throw new ApiError(409, "Aiuto già inviato");
        tx.update(huntCol(slug).doc(body.teamId), { helpShown: [...doc.helpShown, step.n] });
      });
      return;

    case "forceUnlock":
      await db.runTransaction(async (tx) => {
        const doc = await readHunt(tx, slug, body.teamId);
        if (body.step !== undefined && body.step !== doc.step) throw new ApiError(409, "Nel frattempo la squadra è andata avanti da sola");
        if (teamSteps(body.teamId)[doc.step].tipo === "finale") throw new ApiError(409, "Sono già all'ultimo step");
        advanceTeam(tx, slug, body.teamId, doc, `${TEAMS[body.teamId].article} passano alla tappa successiva`);
      });
      return;

    case "setWinner": {
      await ev.update({ winnerTeam: body.teamId, huntEndedAt: body.teamId ? Date.now() : null, phase: body.teamId ? "finale" : "caccia" });
      if (body.teamId) await addFeed(slug, `🏆 ${TEAMS[body.teamId].article} hanno trovato il tesoro!`, body.teamId);
      return;
    }

    case "resetHunt":
      await deleteAll(huntCol(slug));
      await deleteAll(feedCol(slug));
      await ev.update({ huntStartedAt: null, huntEndedAt: null, winnerTeam: null, huntRules: false });
      return;

    /* --------------------------- Preparazione --------------------------- */
    case "regenerateCodes":
      await codesRef(slug).set(generateCodes(allSlipIds()));
      return;

    case "setSlipHidden":
      await ev.update({ hiddenSlips: body.hidden ? FieldValue.arrayUnion(body.slip) : FieldValue.arrayRemove(body.slip) });
      return;

    case "uploadMedia": {
      const step = teamSteps(body.teamId)[body.n];
      // Gli audio arrivano come file in assets/; dall'app si caricano solo le foto zoom.
      if (step?.tipo !== "foto_zoom") throw new ApiError(400, "Questo step non ha una foto");
      const file = fromDataUrl(body.dataUrl, "image");
      await mediaCol(slug).doc(mediaId(body.teamId, body.n, body.kind)).set(file);
      return;
    }

    case "reset": {
      // Codici dei foglietti e media della caccia restano sempre: sono la preparazione.
      const subs = body.keepGuests
        ? ["challenges", "hunt", "feed", "outfitBrackets"]
        : [...PUBLIC_SUBCOLLECTIONS, ...PRIVATE_SUBCOLLECTIONS].filter((s) => s !== "huntMedia" && s !== "private");
      for (const sub of subs) await deleteAll(ev.collection(sub));
      if (body.keepGuests) {
        const parts = await participantsCol(slug).get();
        const batch = db.batch();
        parts.docs.forEach((d) => batch.update(d.ref, { outfitDoneAt: null }));
        await batch.commit();
      }
      const event = await loadEvent(slug);
      await ev.update({
        phase: "arrivi",
        outfitVote: "closed",
        teamsRevealed: false,
        currentChallengeId: null,
        adjustMs: {},
        standingsTiebreak: null,
        huntStartedAt: null,
        huntEndedAt: null,
        winnerTeam: null,
        revealStep: 0,
        huntRules: false,
        hiddenSlips: event.hiddenSlips ?? [],
      } satisfies Partial<EventDoc>);
      return;
    }
  }
}
