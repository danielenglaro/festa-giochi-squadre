import { FieldValue, type DocumentReference } from "firebase-admin/firestore";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase/admin";
import { ADMIN_COOKIE, isAdminRequest } from "@/lib/identity";
import { cleanDisplayName, nameKey } from "@/lib/names";
import { buildResults, buildRevealSlides } from "@/lib/results";
import { CLOSE_COUNTDOWN_MS } from "@/lib/voting";
import { ApiError, handle } from "@/lib/server/http";
import { loadAll, loadEvent, performanceAverage } from "@/lib/server/data";
import { eventRef, participantsCol, performancesCol, votesCol } from "@/lib/server/paths";
import type { EventDoc, ParticipantDoc, Performance, PerformanceDoc, VoteDoc } from "@/lib/types";

const Action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("addParticipant"), name: z.string().max(100), song: z.string().max(120).optional() }),
  z.object({ action: z.literal("updateParticipant"), key: z.string().min(1), song: z.string().max(120) }),
  z.object({ action: z.literal("removeParticipant"), key: z.string().min(1) }),
  z.object({ action: z.literal("lockJoin"), locked: z.boolean() }),
  /** "Chi tocca adesso?": mette l'esibizione sul palco (TV e telefoni la mostrano), il voto si apre dopo. */
  z.object({
    action: z.literal("announcePerformance"),
    title: z.string().max(120),
    performerKeys: z.array(z.string().min(1)).min(1).max(20),
  }),
  z.object({ action: z.literal("deletePerformance"), id: z.string().min(1) }),
  /** Apre il voto dell'esibizione sul palco, o riapre una già votata (es. chiusa per sbaglio). */
  z.object({ action: z.literal("openVoting"), id: z.string().min(1) }),
  /** Prima pressione: parte il conto alla rovescia. Con immediate (o a conto già partito) chiude subito. */
  z.object({ action: z.literal("closeVoting"), immediate: z.boolean().optional() }),
  /** Azzera la gara (esibizioni e voti); con keepGuests=false anche la lista invitati. */
  z.object({ action: z.literal("reset"), keepGuests: z.boolean() }),
  z.object({ action: z.literal("finish") }),
  z.object({ action: z.literal("resume") }),
  z.object({ action: z.literal("startReveal") }),
  z.object({ action: z.literal("revealStep"), delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ action: z.literal("logout") }),
]);
export type AdminAction = z.infer<typeof Action>;

/** Il browser è il regista? */
export async function GET(req: NextRequest) {
  return NextResponse.json({ admin: isAdminRequest(req) });
}

export async function POST(req: NextRequest, ctx: RouteContext<"/api/events/[slug]/admin">) {
  return handle(async () => {
    if (!isAdminRequest(req)) throw new ApiError(401, "Solo il regista può farlo");
    const { slug } = await ctx.params;
    const body = Action.parse(await req.json());

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(ADMIN_COOKIE);
      return res;
    }

    await run(slug, body);
    return NextResponse.json({ ok: true });
  });
}

async function run(slug: string, body: Exclude<AdminAction, { action: "logout" }>) {
  const db = adminDb();
  const ev = eventRef(slug);
  const perfs = performancesCol(slug);

  switch (body.action) {
    case "addParticipant": {
      // Lista invitati: il nome resta "non entrato" finché la persona non lo sceglie dal telefono.
      const key = nameKey(body.name);
      if (key.length < 2) throw new ApiError(400, "Nome troppo corto");
      await loadEvent(slug);
      const doc: ParticipantDoc = { displayName: cleanDisplayName(body.name), createdAt: Date.now(), joinedAt: null };
      const song = body.song?.trim();
      if (song) doc.song = song;
      await participantsCol(slug)
        .doc(key)
        .create(doc)
        .catch(() => {
          throw new ApiError(409, "Esiste già qualcuno con questo nome");
        });
      return;
    }

    case "updateParticipant": {
      const ref = participantsCol(slug).doc(body.key);
      if (!(await ref.get()).exists) throw new ApiError(404, "Partecipante non trovato");
      const song = body.song.trim();
      await ref.update({ song: song || FieldValue.delete() });
      return;
    }

    case "removeParticipant": {
      const event = await loadEvent(slug);
      const performing = await perfs.where("performerKeys", "array-contains", body.key).limit(1).get();
      if (!performing.empty) throw new ApiError(409, "Si è già esibito: non si può più togliere dalla gara");
      const votes = await votesCol(slug).where("voterKey", "==", body.key).get();
      // A gara iniziata togliere chi ha votato cambierebbe la classifica.
      if (event.status !== "lobby" && !votes.empty) throw new ApiError(409, "Ha già votato: non si può più togliere dalla gara");
      const batch = db.batch();
      for (const d of votes.docs) {
        batch.delete(d.ref);
        batch.update(perfs.doc((d.data() as VoteDoc).performanceId), { voteCount: FieldValue.increment(-1) });
      }
      batch.delete(participantsCol(slug).doc(body.key));
      await batch.commit();
      return;
    }

    case "lockJoin":
      await ev.update({ joinLocked: body.locked });
      return;

    case "announcePerformance": {
      const { event, participants, performances } = await loadAll(slug);
      if (event.status === "finished" || event.status === "revealing") {
        throw new ApiError(409, "La gara è finita: riaprila prima");
      }
      const known = new Set(participants.map((p) => p.key));
      const keys = [...new Set(body.performerKeys)];
      if (keys.some((k) => !known.has(k))) throw new ApiError(400, "Uno degli esibenti non è tra i partecipanti");
      // Chi sale sul palco chiude l'eventuale voto in corso.
      await closeOpen(slug, event);
      const ref = perfs.doc();
      const batch = db.batch().create(ref, {
        title: body.title.trim(),
        position: Math.max(0, ...performances.map((p) => p.position)) + 1,
        performerKeys: keys,
        status: "pending",
        openedAt: null,
        closedAt: null,
        voteCount: 0,
      } satisfies PerformanceDoc);
      // Un annuncio sostituito prima di aprire il voto non è mai avvenuto: lo togliamo.
      const replaced = performances.find((p) => p.id === event.currentPerformanceId && p.status === "pending");
      if (replaced) batch.delete(perfs.doc(replaced.id));
      await batch.update(ev, { status: "running", currentPerformanceId: ref.id }).commit();
      return;
    }

    case "deletePerformance": {
      const event = await loadEvent(slug);
      const votes = await votesCol(slug).where("performanceId", "==", body.id).get();
      const batch = db.batch();
      votes.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(perfs.doc(body.id));
      if (event.currentPerformanceId === body.id) batch.update(ev, { currentPerformanceId: null });
      await batch.commit();
      return;
    }

    case "openVoting": {
      const event = await loadEvent(slug);
      if (event.status === "finished" || event.status === "revealing") {
        throw new ApiError(409, "La gara è finita: riaprila prima");
      }
      const target = await perfs.doc(body.id).get();
      if (!target.exists) throw new ApiError(404, "Esibizione non trovata");
      // Una sola votazione aperta alla volta.
      await closeOpen(slug, event);
      await db.batch()
        .update(perfs.doc(body.id), { status: "open", openedAt: Date.now(), closedAt: null, closesAt: null, revealedAvg: null })
        .update(ev, { status: "running", currentPerformanceId: body.id })
        .commit();
      return;
    }

    case "closeVoting": {
      const event = await loadEvent(slug);
      const open = await perfs.where("status", "==", "open").get();
      const countdownStarted = open.docs.some((d) => (d.data() as PerformanceDoc).closesAt);
      if (body.immediate || countdownStarted) {
        await closeOpen(slug, event);
      } else {
        const closesAt = Date.now() + CLOSE_COUNTDOWN_MS;
        await Promise.all(open.docs.map((d) => d.ref.update({ closesAt })));
      }
      return;
    }

    case "reset": {
      const subs = body.keepGuests ? ["performances", "votes"] : ["performances", "votes", "participants"];
      for (const sub of subs) {
        const snap = await ev.collection(sub).get();
        // I batch di Firestore accettano al massimo 500 operazioni.
        for (let i = 0; i < snap.docs.length; i += 450) {
          const batch = db.batch();
          snap.docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      await ev.update({ status: "lobby", currentPerformanceId: null, revealStep: 0 });
      return;
    }

    case "finish": {
      await closeOpen(slug, await loadEvent(slug));
      await ev.update({ status: "finished", currentPerformanceId: null });
      return;
    }

    case "resume":
      await ev.update({ status: "running", revealStep: 0 });
      return;

    case "startReveal": {
      const event = await loadEvent(slug);
      if (event.status === "running" || event.status === "lobby") await closeOpen(slug, event);
      await ev.update({ status: "revealing", revealStep: 0, currentPerformanceId: null });
      return;
    }

    case "revealStep": {
      const { event, performances, participants, votes } = await loadAll(slug);
      if (event.status !== "revealing") throw new ApiError(409, "Il reveal non è iniziato");
      const total = buildRevealSlides(buildResults(event, performances, participants, votes)).length;
      const step = Math.min(total - 1, Math.max(0, event.revealStep + body.delta));
      await ev.update({ revealStep: step });
      return;
    }
  }
}

/** Chiude l'eventuale votazione aperta; se richiesto salva la media da mostrare subito. */
async function closeOpen(slug: string, event: EventDoc) {
  const open = await performancesCol(slug).where("status", "==", "open").get();
  for (const d of open.docs) {
    const perf = { id: d.id, ...(d.data() as PerformanceDoc) } as Performance;
    const update: Partial<PerformanceDoc> = { status: "closed", closedAt: Date.now() };
    if (event.settings.showScoreAfterEach) update.revealedAvg = await performanceAverage(slug, perf);
    await (d.ref as DocumentReference).update(update);
  }
}
