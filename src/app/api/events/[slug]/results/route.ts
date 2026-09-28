import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/identity";
import { buildResults } from "@/lib/results";
import { ApiError, handle } from "@/lib/server/http";
import { loadAll } from "@/lib/server/data";

/** Classifica e statistiche: visibili a tutti solo a gara finita (al regista sempre, come anteprima). */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/events/[slug]/results">) {
  return handle(async () => {
    const { slug } = await ctx.params;
    const { event, performances, participants, votes } = await loadAll(slug);
    const finished = event.status === "finished" || event.status === "revealing";
    if (!finished && !isAdminRequest(req)) throw new ApiError(403, "I risultati arrivano alla fine della gara 🤫");
    return NextResponse.json(buildResults(event, performances, participants, votes), {
      headers: { "Cache-Control": "no-store" },
    });
  });
}
