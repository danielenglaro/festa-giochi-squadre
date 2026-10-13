import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase/admin";
import { applyPick, type Bracket } from "@/lib/outfit";
import { ApiError, handle } from "@/lib/server/http";
import { loadEvent, loadParticipants, requireGuest } from "@/lib/server/data";
import { bracketView } from "@/lib/server/outfit";
import { bracketsCol, participantsCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

const Body = z.object({ winner: z.string().min(1).max(100) });

/** Scelta di un duello: il server controlla che il vincitore sia uno dei due. Non si torna indietro. */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const me = await requireGuest(req, slug);
    const { winner } = Body.parse(await req.json());
    const [event, participants] = await Promise.all([loadEvent(slug), loadParticipants(slug)]);
    if (event.outfitVote !== "open") throw new ApiError(409, "Il voto degli outfit è chiuso");
    const ref = bracketsCol(slug).doc(me.key);

    const bracket = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new ApiError(409, "Torneo non trovato: ricarica la pagina");
      let next: Bracket;
      try {
        next = applyPick(snap.data() as Bracket, winner);
      } catch (e) {
        throw new ApiError(409, (e as Error).message);
      }
      tx.set(ref, next);
      if (next.champion) tx.update(participantsCol(slug).doc(me.key), { outfitDoneAt: Date.now() });
      return next;
    });
    return NextResponse.json(bracketView(event.outfitVote, bracket, new Map(participants.map((p) => [p.key, p]))));
  });
}
