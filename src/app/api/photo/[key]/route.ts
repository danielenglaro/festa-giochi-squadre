import type { NextRequest } from "next/server";
import { guestKeyFrom, isAdminRequest, isScreenRequest } from "@/lib/identity";
import { fileResponse, type StoredFile } from "@/lib/server/binary";
import { ApiError, handle } from "@/lib/server/http";
import { photosCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

/** Foto di un ospite: la vedono solo gli ospiti entrati, il regista e la TV. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/photo/[key]">) {
  return handle(async () => {
    const { key } = await ctx.params;
    const slug = EVENT_ID;
    if (!guestKeyFrom(req, slug) && !isAdminRequest(req) && !isScreenRequest(req, slug)) throw new ApiError(401, "Non autorizzato");
    const snap = await photosCol(slug).doc(key).get();
    if (!snap.exists) throw new ApiError(404, "Foto non trovata");
    return fileResponse(snap.data() as StoredFile);
  });
}
