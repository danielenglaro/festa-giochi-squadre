import { NextResponse, type NextRequest } from "next/server";
import { COMMON, HUNT, missingPlaceholders } from "@/config/hunt";
import { TEAM_IDS, type TeamId } from "@/config/teams";
import { isAdminRequest } from "@/lib/identity";
import type { HuntStep, SlipInfo } from "@/lib/huntTypes";
import { ApiError, handle } from "@/lib/server/http";
import { mediaVersions } from "@/lib/server/hunt";
import { codesRef, credentialsCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

export interface AdminHuntInfo {
  steps: Record<TeamId, HuntStep[]>;
  slips: SlipInfo[];
  /** id media → versione; per sapere cosa è già stato caricato. */
  media: Record<string, number>;
  missingPlaceholders: string[];
  codesReady: boolean;
  /** Penalità dei quiz (per l'anteprima). */
  penalties: string[];
}

/** Dati riservati per la regia: password degli ospiti e contenuti completi della caccia. */
export async function GET(req: NextRequest) {
  return handle(async () => {
    if (!isAdminRequest(req)) throw new ApiError(401, "Solo il festeggiato può vederlo");
    const slug = EVENT_ID;
    const what = req.nextUrl.searchParams.get("what");

    if (what === "credentials") {
      const snap = await credentialsCol(slug).get();
      return NextResponse.json({ passwords: Object.fromEntries(snap.docs.map((d) => [d.id, d.data().password as string])) });
    }

    if (what === "hunt") {
      const [codesSnap, versions] = await Promise.all([codesRef(slug).get(), mediaVersions(slug)]);
      const codes = (codesSnap.data() ?? {}) as Record<string, string>;
      const slips: SlipInfo[] = TEAM_IDS.flatMap((teamId) =>
        HUNT[teamId]
          .filter((s) => s.foglietto)
          .map((s) => ({ id: s.foglietto!, teamId, step: s.n, nascondiglio: s.nascondiglio, zona: s.zona ?? "Sala", code: codes[s.foglietto!] ?? "" })),
      );
      return NextResponse.json({
        steps: HUNT,
        slips,
        media: Object.fromEntries(versions),
        missingPlaceholders: missingPlaceholders(),
        codesReady: codesSnap.exists,
        penalties: COMMON.penalita,
      } satisfies AdminHuntInfo);
    }

    throw new ApiError(400, "Cosa vuoi vedere?");
  });
}
