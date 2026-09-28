import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { nameKey } from "./names";

// Unico punto che decide "chi sei". Oggi l'identità è il nome (normalizzato) e il regista
// è chi scrive il nome segreto ADMIN_SECRET. Per passare al login Google basta cambiare
// questo modulo: la chiave diventa l'uid di Firebase Auth e l'admin una lista di email.

export const ADMIN_COOKIE = "pf_admin";
const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 48; // 48 ore: basta per la festa

function adminSecret(): string {
  const s = process.env.ADMIN_SECRET;
  if (!s || nameKey(s).length < 6) throw new Error("ADMIN_SECRET mancante o troppo corto (min 6 caratteri)");
  return s;
}

/** Il nome inserito è il nome segreto del regista? (confronto sulla chiave: maiuscole e spazi non contano) */
export function isAdminName(rawName: string): boolean {
  const a = Buffer.from(nameKey(rawName));
  const b = Buffer.from(nameKey(adminSecret()));
  return a.length === b.length && timingSafeEqual(a, b);
}

function adminToken(): string {
  return createHmac("sha256", adminSecret()).update("punteggi-festa-admin-v1").digest("hex");
}

export function adminCookie() {
  return {
    name: ADMIN_COOKIE,
    value: adminToken(),
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_COOKIE_MAX_AGE,
  };
}

export function isAdminRequest(req: NextRequest): boolean {
  const value = req.cookies.get(ADMIN_COOKIE)?.value;
  if (!value) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(adminToken());
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Chiave del partecipante che fa la richiesta, a partire dal nome inviato dal telefono. */
export function participantKeyFrom(body: { name?: unknown }): string {
  return typeof body.name === "string" ? nameKey(body.name) : "";
}
