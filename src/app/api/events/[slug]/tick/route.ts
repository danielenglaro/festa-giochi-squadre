import { NextResponse, type NextRequest } from "next/server";
import { closeOpen } from "@/lib/server/closing";
import { loadEvent } from "@/lib/server/data";
import { handle } from "@/lib/server/http";

/**
 * Chiude le votazioni il cui conto alla rovescia è già scaduto. Lo chiamano TV e telefoni allo zero,
 * così il voto si chiude anche se la pagina del regista è chiusa o senza rete. Innocuo: non può
 * chiudere nulla prima del tempo.
 */
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/events/[slug]/tick">) {
  return handle(async () => {
    const { slug } = await ctx.params;
    await closeOpen(slug, await loadEvent(slug), { onlyExpired: true });
    return NextResponse.json({ ok: true });
  });
}
