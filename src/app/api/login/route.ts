import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { EVENT_ID } from "@/config/defaultEvent";
import { adminCookie, guestCookie, isAdminName } from "@/lib/identity";
import { normalizePassword } from "@/lib/passwords";
import { ApiError, handle } from "@/lib/server/http";
import { clientIp, loginWait, noteWrongLogin } from "@/lib/server/loginLimit";
import { credentialsCol, participantsCol } from "@/lib/server/paths";
import type { ParticipantDoc } from "@/lib/types";

const Body = z.object({ password: z.string().max(100) });

export type LoginResponse = { role: "admin" } | { role: "guest"; key: string; displayName: string };

/**
 * Si entra con la sola parola segreta: ogni ospite ha la sua (sono tutte diverse), il festeggiato
 * scrive ADMIN_SECRET. L'abbinamento nome ↔ parola lo vede solo la regia.
 */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const { password } = Body.parse(await req.json());
    const ip = clientIp(req.headers);
    const wait = loginWait(ip);
    if (wait > 0) throw new ApiError(429, `Troppi tentativi sbagliati: riprova tra ${wait} secondi`);

    if (isAdminName(password)) {
      const res = NextResponse.json<LoginResponse>({ role: "admin" });
      res.cookies.set(adminCookie());
      return res;
    }

    const wrong = () => {
      noteWrongLogin(ip);
      return new ApiError(401, "Parola segreta sbagliata: controlla quella che ti ha dato il festeggiato");
    };
    const pwd = normalizePassword(password);
    if (pwd.length < 3) throw wrong();
    const match = await credentialsCol(slug).where("password", "==", pwd).limit(1).get();
    if (match.empty) throw wrong();
    const key = match.docs[0].id;
    const pSnap = await participantsCol(slug).doc(key).get();
    if (!pSnap.exists) throw wrong();

    const p = pSnap.data() as ParticipantDoc;
    if (!p.loggedInAt) await pSnap.ref.update({ loggedInAt: Date.now() });
    const res = NextResponse.json<LoginResponse>({ role: "guest", key, displayName: p.displayName });
    res.cookies.set(guestCookie(slug, key, p.createdAt));
    return res;
  });
}
