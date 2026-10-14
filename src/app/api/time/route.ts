import { NextResponse } from "next/server";

/** Ora del server: i dispositivi la usano per allineare il cronometro delle sfide (vedi useServerClock). */
export function GET() {
  return NextResponse.json({ now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}
