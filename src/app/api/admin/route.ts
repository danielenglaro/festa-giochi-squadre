import { FieldValue, type CollectionReference } from "firebase-admin/firestore";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { CHALLENGES } from "@/config/challenges";
import { EVENT_ID } from "@/config/defaultEvent";
import { TEAM_IDS, TEAMS, allSlipIds } from "@/config/teams";
import { advantageFor } from "@/lib/advantage";
import { generateCodes } from "@/lib/codes";
import { adminDb } from "@/lib/firebase/admin";
import { newHuntDoc, requirement } from "@/lib/hunt";
import { ADMIN_COOKIE, isAdminRequest, screenKey } from "@/lib/identity";
import { cleanDisplayName, nameKey } from "@/lib/names";
import { balanceTeams } from "@/lib/participants";
import { generatePassword } from "@/lib/passwords";
import { challengeResult, standings } from "@/lib/ranking";
import { PHASES, type ChallengeDoc, type EventDoc, type HuntDoc, type ParticipantDoc } from "@/lib/types";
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

const Action = z.discriminatedUnion("action", [
  /* Ospiti */
  z.object({ action: z.literal("addGuests"), names: z.array(z.string().max(100)).min(1).max(100) }),
  z.object({
    action: z.literal("updateGuest"),
    key: z.string().min(1),
    teamId: Team.nullable().optional(),
    character: z.string().max(60).optional(),
  }),
  z.object({ action: z.literal("removeGuest"), key: z.string().min(1) }),
  z.object({ action: z.literal("newPassword"), key: z.string().min(1) }),
  z.object({ action: z.literal("setGuestPhoto"), key: z.string().min(1), dataUrl: z.string().max(1_400_000) }),
  z.object({ action: z.literal("balanceTeams"), all: z.boolean() }),

  /* Serata */
  z.object({ action: z.literal("setPhase"), phase: Phase }),
  z.object({ action: z.literal("setOutfitVote"), status: z.enum(["closed", "open", "done"]) }),
  z.object({ action: z.literal("revealTeams"), revealed: z.boolean() }),
  z.object({ action: z.literal("setScreen"), screen: Phase.nullable(), message: z.string().max(200).nullable() }),
  z.object({ action: z.literal("revealStep"), delta: z.union([z.literal(1), z.literal(-1)]), total: z.number().int().min(1).max(50) }),

  /* Sfide */
  z.object({ action: z.literal("showChallenge"), id: ChallengeId }),
  z.object({ action: z.literal("startChallenge"), id: ChallengeId }),
  z.object({ action: z.literal("teamFinished"), id: ChallengeId, teamId: Team }),
  z.object({ action: z.literal("undoFinished"), id: ChallengeId }),
  z.object({ action: z.literal("addHit"), id: ChallengeId, teamId: Team, delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ action: z.literal("setTiebreak"), id: ChallengeId, order: z.array(Team).max(4) }),
  z.object({ action: z.literal("closeChallenge"), id: ChallengeId }),
  z.object({ action: z.literal("reopenChallenge"), id: ChallengeId }),
  z.object({ action: z.literal("resetChallenge"), id: ChallengeId }),
  z.object({ action: z.literal("addBonus"), teamId: Team, delta: z.number().int().min(-10).max(10) }),
  z.object({ action: z.literal("setStandingsTiebreak"), order: z.array(Team).max(4) }),

  /* Vantaggio e caccia */
  z.object({
    action: z.literal("setAdvantage"),
    advantage: z.object({ darts: z.boolean(), stagger: z.boolean(), jolly: z.boolean(), sabotage: z.boolean() }),
  }),
  z.object({ action: z.literal("setSabotage"), target: Team.nullable(), text: z.string().max(200) }),
  z.object({ action: z.literal("startHunt") }),
  z.object({ action: z.literal("dartsPassed"), teamId: Team }),
  z.object({ action: z.literal("sendHelp"), teamId: Team }),
  z.object({ action: z.literal("forceUnlock"), teamId: Team }),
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
      if (!(await ref.get()).exists) throw new ApiError(404, "Ospite non trovato");
      const patch: Record<string, unknown> = {};
      if (body.teamId !== undefined) patch.teamId = body.teamId;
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
      const patch: Partial<EventDoc> = { phase: body.phase, screen: null };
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
        const unassigned = (await loadParticipants(slug)).filter((p) => !p.teamId);
        if (unassigned.length) throw new ApiError(409, `Mancano ancora in squadra: ${unassigned.map((p) => p.displayName).join(", ")}`);
      }
      await ev.update({ teamsRevealed: body.revealed, ...(body.revealed ? { phase: "squadre" } : {}) });
      return;
    }

    case "setScreen":
      await ev.update({ screen: body.screen, screenMessage: body.message?.trim() || null });
      return;

    case "revealStep": {
      const event = await loadEvent(slug);
      await ev.update({ revealStep: Math.min(body.total - 1, Math.max(0, event.revealStep + body.delta)) });
      return;
    }

    /* ------------------------------ Sfide ------------------------------ */
    case "showChallenge": {
      const snap = await challengeRef(body.id).get();
      const batch = db.batch();
      if (!snap.exists) {
        batch.create(challengeRef(body.id), {
          status: "shown",
          finishOrder: [],
          hits: {},
          tiebreak: null,
          shownAt: Date.now(),
        } satisfies ChallengeDoc);
      }
      await batch.update(ev, { currentChallengeId: body.id, phase: "sfide", screen: null }).commit();
      return;
    }

    case "startChallenge": {
      const ch = CHALLENGES.find((c) => c.id === body.id)!;
      await updateChallenge(body.id, () => ({ status: "running" }));
      await addFeed(slug, `Via! ${ch.emoji} ${ch.title}`);
      return;
    }

    case "teamFinished": {
      const ch = CHALLENGES.find((c) => c.id === body.id)!;
      if (ch.mode !== "order") throw new ApiError(400, "In questa sfida contano i centri");
      let position = 0;
      await updateChallenge(body.id, (doc) => {
        if (doc.status !== "running") throw new ApiError(409, "La sfida non è in corso");
        if (doc.finishOrder.includes(body.teamId)) throw new ApiError(409, "Questa squadra ha già finito");
        position = doc.finishOrder.length + 1;
        const finishOrder = [...doc.finishOrder, body.teamId];
        // Quando restano in gara solo l'ultima squadra la mettiamo in fondo da sola e chiudiamo.
        if (finishOrder.length === TEAM_IDS.length - 1) {
          finishOrder.push(TEAM_IDS.find((t) => !finishOrder.includes(t))!);
          return { finishOrder, status: "done" };
        }
        return { finishOrder };
      });
      await addFeed(slug, `${TEAMS[body.teamId].article} arrivano ${position}° in “${ch.title}”!`, body.teamId);
      return;
    }

    case "undoFinished":
      await updateChallenge(body.id, (doc) => {
        // Annullare dopo la chiusura automatica toglie anche l'ultima squadra aggiunta d'ufficio.
        const drop = doc.status === "done" && doc.finishOrder.length === TEAM_IDS.length ? 2 : 1;
        return { finishOrder: doc.finishOrder.slice(0, -drop), status: "running" };
      });
      return;

    case "addHit":
      await updateChallenge(body.id, (doc) => {
        if (doc.status !== "running") throw new ApiError(409, "La sfida non è in corso");
        const value = Math.max(0, (doc.hits[body.teamId] ?? 0) + body.delta);
        return { hits: { ...doc.hits, [body.teamId]: value }, tiebreak: null };
      });
      return;

    case "setTiebreak":
      await updateChallenge(body.id, () => ({ tiebreak: body.order.length ? body.order : null }));
      return;

    case "closeChallenge": {
      const ch = CHALLENGES.find((c) => c.id === body.id)!;
      await updateChallenge(body.id, (doc) => {
        if (ch.mode === "hits" && challengeResult(ch, { ...doc, status: "done" }).ties.length) {
          throw new ApiError(409, "C'è una parità: fate lo spareggio e indicate l'ordine");
        }
        return { status: "done" };
      });
      await addFeed(slug, `${ch.emoji} “${ch.title}” è finita!`);
      return;
    }

    case "reopenChallenge":
      await updateChallenge(body.id, () => ({ status: "running" }));
      return;

    case "resetChallenge": {
      await challengeRef(body.id).delete();
      const event = await loadEvent(slug);
      if (event.currentChallengeId === body.id) await ev.update({ currentChallengeId: null });
      return;
    }

    case "addBonus": {
      await ev.update({ [`bonus.${body.teamId}`]: FieldValue.increment(body.delta), standingsTiebreak: null });
      return;
    }

    case "setStandingsTiebreak":
      await ev.update({ standingsTiebreak: body.order.length ? body.order : null });
      return;

    /* ------------------------------ Caccia ------------------------------ */
    case "setAdvantage":
      await ev.update({ advantage: body.advantage });
      return;

    case "setSabotage":
      await ev.update({ sabotage: body.target ? { target: body.target, text: body.text.trim() } : null });
      return;

    case "startHunt": {
      const [event, challenges, codes] = await Promise.all([loadEvent(slug), loadChallenges(slug), codesRef(slug).get()]);
      if (!codes.exists) throw new ApiError(409, "Mancano i codici dei foglietti: generali dalla pagina Prepara");
      const st = standings(event, challenges);
      const anyAdvantage = Object.values(event.advantage).some(Boolean);
      if (anyAdvantage && st.ties.length) throw new ApiError(409, "C'è una parità in classifica: risolvila prima di partire");
      const now = Date.now();
      const batch = db.batch();
      st.order.forEach((teamId, position) => {
        const a = advantageFor(position, event.advantage);
        const sabotage = event.advantage.sabotage && event.sabotage?.target === teamId ? event.sabotage.text || null : null;
        batch.set(
          huntCol(slug).doc(teamId),
          newHuntDoc({ startAt: now + a.delayMinutes * 60_000, darts: a.darts, jolly: a.jolly, sabotage }) satisfies HuntDoc,
        );
      });
      batch.update(ev, { phase: "caccia", huntStartedAt: now, huntEndedAt: null, winnerTeam: null, screen: null });
      batch.create(feedCol(slug).doc(), feedDoc("La caccia al tesoro è iniziata! 🗺️"));
      await batch.commit();
      return;
    }

    case "dartsPassed":
      await db.runTransaction(async (tx) => {
        const doc = await readHunt(tx, slug, body.teamId);
        const step = teamSteps(body.teamId)[doc.step];
        if (requirement(step, doc) !== "darts") throw new ApiError(409, "Questa squadra non è alle frecciette");
        advanceTeam(tx, slug, body.teamId, doc, `${TEAMS[body.teamId].article} hanno superato le frecciette! 🎯`);
      });
      return;

    case "sendHelp":
      await db.runTransaction(async (tx) => {
        const doc = await readHunt(tx, slug, body.teamId);
        const step = teamSteps(body.teamId)[doc.step];
        if (!step.aiuto) throw new ApiError(409, "Questo step non ha un aiuto");
        if (doc.helpShown.includes(step.n)) throw new ApiError(409, "Aiuto già inviato");
        tx.update(huntCol(slug).doc(body.teamId), { helpShown: [...doc.helpShown, step.n] });
      });
      return;

    case "forceUnlock":
      await db.runTransaction(async (tx) => {
        const doc = await readHunt(tx, slug, body.teamId);
        if (teamSteps(body.teamId)[doc.step].tipo === "finale") throw new ApiError(409, "Sono già all'ultimo step");
        advanceTeam(tx, slug, body.teamId, doc, `${TEAMS[body.teamId].article} passano alla tappa successiva`);
      });
      return;

    case "setWinner": {
      await ev.update({ winnerTeam: body.teamId, huntEndedAt: body.teamId ? Date.now() : null, ...(body.teamId ? { phase: "finale", screen: null } : {}) });
      if (body.teamId) await addFeed(slug, `🏆 ${TEAMS[body.teamId].article} hanno trovato il tesoro!`, body.teamId);
      return;
    }

    case "resetHunt":
      await deleteAll(huntCol(slug));
      await deleteAll(feedCol(slug));
      await ev.update({ huntStartedAt: null, huntEndedAt: null, winnerTeam: null });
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
        bonus: {},
        standingsTiebreak: null,
        sabotage: null,
        huntStartedAt: null,
        huntEndedAt: null,
        winnerTeam: null,
        revealStep: 0,
        screen: null,
        screenMessage: null,
        hiddenSlips: event.hiddenSlips ?? [],
      } satisfies Partial<EventDoc>);
      return;
    }
  }
}
