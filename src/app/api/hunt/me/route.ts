import { NextResponse, type NextRequest } from "next/server";
import { ApiError, handle } from "@/lib/server/http";
import { loadEvent, loadHunt, requireTeam } from "@/lib/server/data";
import { buildHuntMe } from "@/lib/server/hunt";
import { EVENT_ID } from "@/config/defaultEvent";

/** Gli step sbloccati della mia squadra, senza soluzioni né nascondigli. */
export async function GET(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const { teamId } = await requireTeam(req, slug);
    const [event, doc] = await Promise.all([loadEvent(slug), loadHunt(slug, teamId)]);
    if (!doc) throw new ApiError(409, "La caccia non è ancora iniziata");
    return NextResponse.json(await buildHuntMe(slug, teamId, doc, event.winnerTeam));
  });
}
