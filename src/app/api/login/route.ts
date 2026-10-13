import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminCookie, guestCookie, isAdminName } from "@/lib/identity";
import { nameKey } from "@/lib/names";
import { normalizePassword } from "@/lib/passwords";
import { ApiError, handle } from "@/lib/server/http";
import { loadEvent } from "@/lib/server/data";
import { credentialsCol, participantsCol } from "@/lib/server/paths";
import type { ParticipantDoc } from "@/lib/types";
import { EVENT_ID } from "@/config/defaultEvent";

const Body = z.object({ name: z.string().max(100), password: z.string().max(60).optional() });

export type LoginResponse = { role: "admin" } | { role: "guest"; key: string; displayName: string };

export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const { name, password } = Body.parse(await req.json());
    await loadEvent(slug);

    if (isAdminName(name)) {
      const res = NextResponse.json<LoginResponse>({ role: "admin" });
      res.cookies.set(adminCookie());
      return res;
    }

    const key = nameKey(name);
    const wrong = new ApiError(401, "Nome o password sbagliati: controlla le credenziali che ti ha dato il festeggiato");
    if (key.length < 2 || !password) throw wrong;
    const [pSnap, cSnap] = await Promise.all([participantsCol(slug).doc(key).get(), credentialsCol(slug).doc(key).get()]);
    if (!pSnap.exists || !cSnap.exists) throw wrong;
    if (normalizePassword(cSnap.data()!.password) !== normalizePassword(password)) throw wrong;

    const p = pSnap.data() as ParticipantDoc;
    if (!p.loggedInAt) await pSnap.ref.update({ loggedInAt: Date.now() });
    const res = NextResponse.json<LoginResponse>({ role: "guest", key, displayName: p.displayName });
    res.cookies.set(guestCookie(slug, key));
    return res;
  });
}
