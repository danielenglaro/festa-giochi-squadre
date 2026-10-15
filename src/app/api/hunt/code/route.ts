import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { TEAMS } from "@/config/teams";
import { adminDb } from "@/lib/firebase/admin";
import { CODE_MESSAGES, normalizeCode } from "@/lib/codes";
import { checkStepCode, codeLockMs, foundSlips, requirement } from "@/lib/hunt";
import { ApiError, handle } from "@/lib/server/http";
import { requireTeam } from "@/lib/server/data";
import { advanceTeam, assertHuntRunning, readHunt, teamSteps } from "@/lib/server/hunt";
import { codesRef, huntCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

const Body = z.object({ code: z.string().max(20) });

/** "Ho trovato un foglietto": se il codice è quello giusto lo step successivo si sblocca da solo. */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const { teamId } = await requireTeam(req, slug);
    const { code } = Body.parse(await req.json());
    const steps = teamSteps(teamId);
    const team = TEAMS[teamId];

    const result = await adminDb().runTransaction(async (tx) => {
      const doc = await readHunt(tx, slug, teamId);
      await assertHuntRunning(tx, slug, doc);
      const codes = ((await tx.get(codesRef(slug))).data() ?? {}) as Record<string, string>;
      const now = Date.now();
      if (now < doc.codeLockUntil) {
        throw new ApiError(429, `Codice sbagliato: riprovate tra ${Math.ceil((doc.codeLockUntil - now) / 1000)} secondi`);
      }
      const step = steps[doc.step];
      const check = checkStepCode(code, step, team.prefix, foundSlips(steps, doc), codes);

      // Due compagni scrivono lo stesso codice insieme: per il secondo è "già usato", ma è un successo.
      const last = doc.completed.at(-1);
      const justDone = last && now - last.at < 15_000 ? steps[last.n].foglietto : null;
      if (check === "used" && justDone && codes[justDone] === normalizeCode(code)) {
        return { ok: true, message: "Foglietto giusto! Ecco il prossimo indizio 🎉" };
      }

      if (check === "ok") {
        if (requirement(step, doc) === "quiz") return { ok: false, message: "Prima rispondete alla domanda del quiz!" };
        advanceTeam(tx, slug, teamId, doc, step.foglietto ? `${team.article} hanno trovato il foglietto ${step.foglietto}! 🔎` : `${team.article} hanno trovato il numero giusto! 🔢`);
        tx.update(huntCol(slug).doc(teamId), { wrongStreak: 0 });
        return { ok: true, message: "Foglietto giusto! Ecco il prossimo indizio 🎉" };
      }

      // Solo i codici inventati fanno aspettare (10 s, 20 s… fino a 60 s); quelli di altre squadre o già usati no.
      const streak = check === "wrong" ? doc.wrongStreak + 1 : doc.wrongStreak;
      tx.update(huntCol(slug).doc(teamId), {
        wrongCodes: doc.wrongCodes + 1,
        wrongStreak: streak,
        codeLockUntil: check === "wrong" ? now + codeLockMs(streak) : doc.codeLockUntil,
      });
      return { ok: false, message: CODE_MESSAGES[check] };
    });
    return NextResponse.json(result);
  });
}
