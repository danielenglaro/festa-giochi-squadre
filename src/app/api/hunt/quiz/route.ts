import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { COMMON } from "@/config/hunt";
import { TEAMS } from "@/config/teams";
import { adminDb } from "@/lib/firebase/admin";
import { pickPenalty, quizAlreadyTried, quizAnswerOk, requirement } from "@/lib/hunt";
import { ApiError, handle } from "@/lib/server/http";
import { feedDoc, requireTeam } from "@/lib/server/data";
import { assertHuntRunning, readHunt, teamSteps } from "@/lib/server/hunt";
import { feedCol, huntCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

const Body = z.object({ option: z.string().trim().min(1).max(60) });

export type QuizResponse = { correct: true; successo: string } | { correct: false; penalty: string };

/** Risposta al quiz (scelta o scritta): sbagliata → penalità a caso e la risposta resta barrata; giusta → indica il nascondiglio. */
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
      if (step.opzioni && !step.opzioni.includes(option)) throw new ApiError(400, "Scegli una delle risposte rimaste");
      if (quizAlreadyTried(tried, option)) throw new ApiError(400, step.opzioni ? "Scegli una delle risposte rimaste" : "Questa l'avete già provata!");
      const ref = huntCol(slug).doc(teamId);

      if (quizAnswerOk(step, option)) {
        tx.update(ref, { quizSolved: [...doc.quizSolved, step.n] });
        tx.create(feedCol(slug).doc(), feedDoc(`${TEAMS[teamId].article} hanno risolto il quiz! 🧠`, teamId));
        return { correct: true, successo: step.testo_successo };
      }
      const penalty = pickPenalty(COMMON.penalita, doc.quizAttempts.at(-1)?.penalty);
      tx.update(ref, { quizAttempts: [...doc.quizAttempts, { n: step.n, option, penalty, at: Date.now() }] });
      return { correct: false, penalty };
    });
    return NextResponse.json(result);
  });
}
