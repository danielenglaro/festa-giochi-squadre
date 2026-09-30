import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminCookie, isAdminName } from "@/lib/identity";
import { cleanDisplayName, nameKey } from "@/lib/names";
import { isJoined } from "@/lib/participants";
import { ApiError, handle } from "@/lib/server/http";
import { loadEvent } from "@/lib/server/data";
import { participantsCol } from "@/lib/server/paths";
import type { ParticipantDoc } from "@/lib/types";

const Body = z.object({
  name: z.string().max(100),
  /** true = "sì, sono proprio io": rientra con un nome già registrato. */
  confirm: z.boolean().optional(),
});

export type JoinResponse =
  | { role: "admin" }
  | { role: "participant"; key: string; displayName: string }
  | { role: "exists"; displayName: string };

export async function POST(req: NextRequest, ctx: RouteContext<"/api/events/[slug]/join">) {
  return handle(async () => {
    const { slug } = await ctx.params;
    const { name, confirm } = Body.parse(await req.json());
    const event = await loadEvent(slug);

    if (isAdminName(name)) {
      const res = NextResponse.json<JoinResponse>({ role: "admin" });
      res.cookies.set(adminCookie());
      return res;
    }

    const key = nameKey(name);
    const displayName = cleanDisplayName(name);
    if (key.length < 2) throw new ApiError(400, "Scrivi un nome di almeno 2 lettere");

    const ref = participantsCol(slug).doc(key);
    const snap = await ref.get();
    if (snap.exists) {
      const existing = snap.data() as ParticipantDoc;
      // Primo ingresso di un nome della lista invitati: entra subito.
      if (!isJoined(existing)) {
        await ref.update({ joinedAt: Date.now() });
        return NextResponse.json<JoinResponse>({ role: "participant", key, displayName: existing.displayName });
      }
      // Nome già entrato da un altro telefono (o da questo, dopo aver ricaricato): chiediamo conferma.
      if (!confirm) return NextResponse.json<JoinResponse>({ role: "exists", displayName: existing.displayName });
      return NextResponse.json<JoinResponse>({ role: "participant", key, displayName: existing.displayName });
    }

    if (event.joinLocked) {
      throw new ApiError(403, "Non ti trovo nella lista degli invitati: scegli il tuo nome tra i suggerimenti o chiedi al regista di aggiungerti");
    }
    const now = Date.now();
    await ref.create({ displayName, createdAt: now, joinedAt: now } satisfies ParticipantDoc);
    return NextResponse.json<JoinResponse>({ role: "participant", key, displayName });
  });
}
