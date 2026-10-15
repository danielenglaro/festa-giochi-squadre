import { FieldValue } from "firebase-admin/firestore";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { cleanDisplayName } from "@/lib/names";
import { handle } from "@/lib/server/http";
import { requireGuest } from "@/lib/server/data";
import { participantsCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

/** Chi sono? (dal cookie) */
export async function GET(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const me = await requireGuest(req, slug);
    // Entrato da questo telefono (anche senza riscrivere la password): pallino verde in regia e arrivo sulla TV.
    if (!me.loggedInAt) await participantsCol(slug).doc(me.key).update({ loggedInAt: Date.now() });
    return NextResponse.json({ key: me.key, displayName: me.displayName });
  });
}

const Body = z.object({ character: z.string().max(60) });

/** "Dove dovevi andare stasera?" (tema: ho sbagliato evento) */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const me = await requireGuest(req, slug);
    const { character } = Body.parse(await req.json());
    const clean = cleanDisplayName(character);
    await participantsCol(slug).doc(me.key).update({ character: clean || FieldValue.delete() });
    return NextResponse.json({ ok: true });
  });
}
