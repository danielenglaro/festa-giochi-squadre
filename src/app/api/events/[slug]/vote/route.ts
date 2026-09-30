import { FieldValue } from "firebase-admin/firestore";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase/admin";
import { participantKeyFrom } from "@/lib/identity";
import { ApiError, handle } from "@/lib/server/http";
import { eventRef, participantsCol, performancesCol, voteId, votesCol } from "@/lib/server/paths";
import type { EventDoc, PerformanceDoc, VoteDoc } from "@/lib/types";
import { acceptsVotes } from "@/lib/voting";

const Body = z.object({
  name: z.string().max(100),
  performanceId: z.string().min(1).max(100),
  score: z.number().int(),
});

export async function POST(req: NextRequest, ctx: RouteContext<"/api/events/[slug]/vote">) {
  return handle(async () => {
    const { slug } = await ctx.params;
    const body = Body.parse(await req.json());
    const voterKey = participantKeyFrom(body);
    const now = Date.now();

    await adminDb().runTransaction(async (tx) => {
      const perfRef = performancesCol(slug).doc(body.performanceId);
      const voteRef = votesCol(slug).doc(voteId(body.performanceId, voterKey));
      const [eventSnap, perfSnap, voterSnap, voteSnap] = await Promise.all([
        tx.get(eventRef(slug)),
        tx.get(perfRef),
        tx.get(participantsCol(slug).doc(voterKey || "_")),
        tx.get(voteRef),
      ]);

      if (!eventSnap.exists) throw new ApiError(404, "Evento non trovato");
      const event = eventSnap.data() as EventDoc;
      if (!voterSnap.exists) throw new ApiError(401, "Non ti trovo tra i partecipanti: rientra col tuo nome");
      if (!perfSnap.exists) throw new ApiError(404, "Esibizione non trovata");
      const perf = perfSnap.data() as PerformanceDoc;
      if (event.status !== "running" || !acceptsVotes(perf, now)) throw new ApiError(409, "La votazione è chiusa ⏱️");
      if (perf.performerKeys.includes(voterKey)) throw new ApiError(403, "Non puoi votare te stesso 😉");
      if (body.score < event.scoreMin || body.score > event.scoreMax) {
        throw new ApiError(400, `Il voto va da ${event.scoreMin} a ${event.scoreMax}`);
      }

      if (voteSnap.exists) {
        tx.update(voteRef, { score: body.score, updatedAt: now });
      } else {
        tx.create(voteRef, {
          performanceId: body.performanceId,
          voterKey,
          score: body.score,
          createdAt: now,
          updatedAt: now,
        } satisfies VoteDoc);
        tx.update(perfRef, { voteCount: FieldValue.increment(1) });
      }
    });

    return NextResponse.json({ ok: true, score: body.score });
  });
}
