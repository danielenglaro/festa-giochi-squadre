import { NextResponse, type NextRequest } from "next/server";
import { guestKeyFrom, isAdminRequest, isScreenRequest, screenKey } from "@/lib/identity";
import { ApiError, handle } from "@/lib/server/http";
import { loadEvent, loadParticipants } from "@/lib/server/data";
import { outfitResults } from "@/lib/server/outfit";
import { EVENT_ID } from "@/config/defaultEvent";

/** Classifica degli outfit: il regista la vede sempre, TV e ospiti solo durante la premiazione. */
export async function GET(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const event = await loadEvent(slug);
    const admin = isAdminRequest(req);
    const screen = isScreenRequest(req, slug);
    if (!admin && !(event.phase === "premiazione" && (screen || guestKeyFrom(req, slug)))) {
      throw new ApiError(403, "La classifica è segreta fino alla premiazione");
    }
    const participants = await loadParticipants(slug);
    return NextResponse.json(await outfitResults(slug, participants, screen ? screenKey(slug) : undefined));
  });
}
