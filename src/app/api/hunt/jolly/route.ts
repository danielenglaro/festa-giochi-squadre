import { NextResponse, type NextRequest } from "next/server";
import { TEAMS } from "@/config/teams";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError, handle } from "@/lib/server/http";
import { feedDoc, requireTeam } from "@/lib/server/data";
import { assertHuntRunning, readHunt, teamSteps } from "@/lib/server/hunt";
import { feedCol, huntCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

/** La squadra usa un jolly: si sblocca l'aiuto dello step corrente. */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const { teamId } = await requireTeam(req, slug);
    const steps = teamSteps(teamId);

    await adminDb().runTransaction(async (tx) => {
      const doc = await readHunt(tx, slug, teamId);
      await assertHuntRunning(tx, slug, doc);
      const step = steps[doc.step];
      if (doc.jollyLeft <= 0) throw new ApiError(409, "Non avete più jolly");
      if (!step.aiuto) throw new ApiError(409, "Per questo step non ci sono aiuti");
      if (doc.helpShown.includes(step.n)) throw new ApiError(409, "L'aiuto è già sbloccato");
      tx.update(huntCol(slug).doc(teamId), {
        jollyLeft: doc.jollyLeft - 1,
        jollyUsed: [...doc.jollyUsed, step.n],
        helpShown: [...doc.helpShown, step.n],
      });
      tx.create(feedCol(slug).doc(), feedDoc(`${TEAMS[teamId].article} hanno usato un jolly 🃏`, teamId));
    });
    return NextResponse.json({ ok: true });
  });
}
