import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { startBracket, type Bracket } from "@/lib/outfit";
import { handle } from "@/lib/server/http";
import { loadEvent, loadParticipants, requireGuest } from "@/lib/server/data";
import { bracketView } from "@/lib/server/outfit";
import { bracketsCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

/** Il mio torneo outfit: lo crea al primo accesso (tutti quelli con la foto, tranne me). */
export async function GET(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const me = await requireGuest(req, slug);
    const [event, participants] = await Promise.all([loadEvent(slug), loadParticipants(slug)]);
    const people = new Map(participants.map((p) => [p.key, p]));
    const ref = bracketsCol(slug).doc(me.key);

    const bracket = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) return snap.data() as Bracket;
      if (event.outfitVote !== "open") return null;
      const pool = participants.filter((p) => p.photoAt && p.key !== me.key).map((p) => p.key);
      // Con meno di 2 foto non c'è torneo: non lo salviamo, così riprova quando arrivano altre foto.
      if (pool.length < 2) return startBracket(pool);
      const b = startBracket(pool);
      tx.create(ref, b);
      return b;
    });
    return NextResponse.json(bracketView(event.outfitVote, bracket, people));
  });
}
