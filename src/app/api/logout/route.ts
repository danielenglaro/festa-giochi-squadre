import { NextResponse } from "next/server";
import { GUEST_COOKIE } from "@/lib/identity";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(GUEST_COOKIE);
  return res;
}
