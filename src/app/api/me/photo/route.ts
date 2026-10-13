import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { savePhoto } from "@/lib/server/photos";
import { handle } from "@/lib/server/http";
import { requireGuest } from "@/lib/server/data";
import { EVENT_ID } from "@/config/defaultEvent";

const Body = z.object({ dataUrl: z.string().max(1_400_000) });

/** Selfie dell'outfit, già compresso dal telefono. */
export async function POST(req: NextRequest) {
  return handle(async () => {
    const slug = EVENT_ID;
    const me = await requireGuest(req, slug);
    const { dataUrl } = Body.parse(await req.json());
    await savePhoto(slug, me.key, dataUrl);
    return NextResponse.json({ ok: true });
  });
}
