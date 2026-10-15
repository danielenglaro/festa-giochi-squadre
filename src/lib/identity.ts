import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { nameKey } from "./names";

// Unico punto che decide "chi sei".
// - Ospite: entra con Nome Cognome + password data dal regista; poi un cookie firmato lo ricorda.
// - Regista: scrive il nome segreto ADMIN_SECRET al posto del nome.
// - TV: il link aperto dalla regia porta una chiave che permette di vedere le foto.

export const ADMIN_COOKIE = "pf_admin";
export const GUEST_COOKIE = "pf_guest";
const COOKIE_MAX_AGE = 60 * 60 * 48; // 48 ore: basta per la festa

function secret(): string {
  const s = process.env.ADMIN_SECRET;
  if (!s || nameKey(s).length < 6) throw new Error("ADMIN_SECRET mancante o troppo corto (min 6 caratteri)");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("hex");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const cookie = (name: string, value: string) => ({
  name,
  value,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: COOKIE_MAX_AGE,
});

/* ------------------------------ Regista ------------------------------ */

/** Il nome inserito è il nome segreto del regista? (maiuscole e spazi non contano) */
export function isAdminName(rawName: string): boolean {
  return safeEqual(nameKey(rawName), nameKey(secret()));
}

const adminToken = () => sign("punteggi-festa-admin-v1");
export const adminCookie = () => cookie(ADMIN_COOKIE, adminToken());

export function isAdminRequest(req: NextRequest): boolean {
  const value = req.cookies.get(ADMIN_COOKIE)?.value;
  return !!value && safeEqual(value, adminToken());
}

/* ------------------------------ Ospiti ------------------------------ */

/**
 * Il cookie vale per QUELL'ospite: oltre alla chiave (dal nome) porta il momento in cui è stato creato.
 * Se il festeggiato cancella e ricrea un ospite con lo stesso nome, il vecchio cookie non vale più.
 */
export const guestCookie = (slug: string, key: string, createdAt: number) =>
  cookie(GUEST_COOKIE, `${slug}:${key}:${createdAt}.${sign(`guest:${slug}:${key}:${createdAt}`)}`);

/** Ospite autenticato dal cookie (chiave e creazione da confrontare con la lista), o null. */
export function guestFrom(req: NextRequest, slug: string): { key: string; createdAt: number } | null {
  const value = req.cookies.get(GUEST_COOKIE)?.value;
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  const [s, key, created] = value.slice(0, dot).split(":");
  if (s !== slug || !key || !created) return null;
  if (!safeEqual(value.slice(dot + 1), sign(`guest:${slug}:${key}:${created}`))) return null;
  return { key, createdAt: Number(created) };
}

/** Chiave dell'ospite autenticato dal cookie, o null. */
export const guestKeyFrom = (req: NextRequest, slug: string): string | null => guestFrom(req, slug)?.key ?? null;

/* -------------------------------- TV -------------------------------- */

/** Chiave del link della TV: serve solo a mostrare le foto degli ospiti. */
export const screenKey = (slug: string) => sign(`screen:${slug}`).slice(0, 24);

export function isScreenRequest(req: NextRequest, slug: string): boolean {
  const k = req.nextUrl.searchParams.get("k");
  return !!k && safeEqual(k, screenKey(slug));
}
