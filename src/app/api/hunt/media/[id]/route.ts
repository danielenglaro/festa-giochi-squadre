import type { NextRequest } from "next/server";
import { isTeamId } from "@/config/teams";
import { isAdminRequest } from "@/lib/identity";
import { readAsset } from "@/lib/server/assets";
import { fileResponse, type StoredFile } from "@/lib/server/binary";
import { ApiError, handle } from "@/lib/server/http";
import { loadHunt, requireTeam } from "@/lib/server/data";
import { repoAsset } from "@/lib/server/hunt";
import { mediaCol } from "@/lib/server/paths";
import { EVENT_ID } from "@/config/defaultEvent";

/**
 * Foto e vocali della caccia ("rossi-1-image", "blu-4-reversed", "blu-4-original"), dalla pagina Prepara o da assets/.
 * Una squadra vede solo i propri media degli step già sbloccati; l'audio originale solo con l'aiuto.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/hunt/media/[id]">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const slug = EVENT_ID;
    const [teamId, nRaw, kind] = id.split("-");
    const n = Number(nRaw);
    if (!isTeamId(teamId) || !Number.isInteger(n) || !["image", "original", "reversed"].includes(kind)) {
      throw new ApiError(404, "Non trovato");
    }

    if (!isAdminRequest(req)) {
      const me = await requireTeam(req, slug);
      const doc = await loadHunt(slug, me.teamId);
      const unlocked = me.teamId === teamId && doc && Date.now() >= doc.startAt && n <= doc.step;
      const originalOk = kind !== "original" || (doc && (doc.helpShown.includes(n) || n < doc.step));
      if (!unlocked || !originalOk) throw new ApiError(403, "Non ancora sbloccato");
    }

    // Prima una foto scattata dalla pagina Prepara, poi il file in assets/.
    const snap = await mediaCol(slug).doc(id).get();
    if (snap.exists) return fileResponse(snap.data() as StoredFile);
    const asset = await repoAsset(teamId, n, kind as "image" | "original" | "reversed");
    if (!asset) throw new ApiError(404, "Non ancora caricato");
    return fileResponse(await readAsset(asset));
  });
}
