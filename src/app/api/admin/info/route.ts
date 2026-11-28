import { NextResponse, type NextRequest } from "next/server";
import { EVENT_ID } from "@/config/defaultEvent";
import { isAdminRequest } from "@/lib/identity";
import { ApiError, handle } from "@/lib/server/http";
import { credentialsCol } from "@/lib/server/paths";

/** Dati riservati per la regia: le password degli ospiti. */
export async function GET(req: NextRequest) {
  return handle(async () => {
    if (!isAdminRequest(req)) throw new ApiError(401, "Solo il festeggiato può vederlo");
    const slug = EVENT_ID;
    const what = req.nextUrl.searchParams.get("what");

    if (what === "credentials") {
      const snap = await credentialsCol(slug).get();
      return NextResponse.json({ passwords: Object.fromEntries(snap.docs.map((d) => [d.id, d.data().password as string])) });
    }

    throw new ApiError(400, "Cosa vuoi vedere?");
  });
}
