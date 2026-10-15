import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { TEAMS } from "@/config/teams";
import { adminDb } from "@/lib/firebase/admin";
import { quizAnswerOk, quizRetryAt, requirement } from "@/lib/hunt";
import { ApiError, handle } from "@/lib/server/http";
import { feedDoc, requireTeam } from "@/lib/server/data";
import { advanceTeam, assertHuntRunning, readHunt, teamSteps } from "@/lib/server/hunt";
import { feedCol, huntCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

const Body = z.object({ option: z.string().trim().min(1).max(60) });

export type QuizResponse = { correct: true } | { correct: false };

/** Risposta al quiz (scelta o scritta): sbagliata → si riprova dopo 60 secondi, e la risposta resta barrata; giusta → indica il nascondiglio, o senza foglietto passa subito alla tappa dopo. */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const { teamId } = await requireTeam(req, slug);
    const { option } = Body.parse(await req.json());
    const steps = teamSteps(teamId);

    const result = await adminDb().runTransaction(async (tx): Promise<QuizResponse> => {
      const doc = await readHunt(tx, slug, teamId);
      await assertHuntRunning(tx, slug, doc);
      const step = steps[doc.step];
      if (step.tipo !== "quiz" || requirement(step, doc) !== "quiz") throw new ApiError(409, "Non c'è nessun quiz da risolvere adesso");
      const tried = doc.quizAttempts.filter((a) => a.n === step.n).map((a) => a.option);
      if (step.opzioni && (!step.opzioni.includes(option) || tried.includes(option))) throw new ApiError(400, "Scegli una delle risposte rimaste");
      const wait = (quizRetryAt(doc, step.n) ?? 0) - Date.now();
      if (wait > 0) throw new ApiError(429, `Aspettate ancora ${Math.ceil(wait / 1000)} secondi prima di riprovare`);
      const ref = huntCol(slug).doc(teamId);

      if (quizAnswerOk(step, option)) {
        tx.update(ref, { quizSolved: [...doc.quizSolved, step.n] });
        const feed = `${TEAMS[teamId].article} hanno risolto il quiz! 🧠`;
        // Quiz senza foglietto: la risposta giusta porta direttamente alla tappa dopo.
        if (step.foglietto) tx.create(feedCol(slug).doc(), feedDoc(feed, teamId));
        else advanceTeam(tx, slug, teamId, doc, feed);
        return { correct: true };
      }
      tx.update(ref, { quizAttempts: [...doc.quizAttempts, { n: step.n, option, at: Date.now() }] });
      return { correct: false };
    });
    return NextResponse.json(result);
  });
}
