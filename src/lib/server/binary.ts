import { ApiError } from "./http";

// Le foto (ospiti e foto zoom scattate dall'app) stanno in Firestore come byte: niente Firebase Storage, niente piano a pagamento.
// Un documento può pesare al massimo 1 MiB: le foto arrivano già compresse dal browser.

export const MAX_BYTES = 950_000;

export interface StoredFile {
  mime: string;
  data: Buffer;
  at: number;
}

const ALLOWED = /^image\/(jpeg|png|webp)$/;

/** "data:image/jpeg;base64,…" → file da salvare. */
export function fromDataUrl(dataUrl: string, kind: "image"): StoredFile {
  const m = /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || !ALLOWED.test(m[1]) || !m[1].startsWith(kind)) throw new ApiError(400, "File non valido");
  const data = Buffer.from(m[2], "base64");
  if (data.length > MAX_BYTES) throw new ApiError(413, "File troppo grande");
  return { mime: m[1], data, at: Date.now() };
}

/** Risposta binaria; la cache del browser è privata e l'URL cambia quando cambia il file (?v=). */
export function fileResponse(file: StoredFile): Response {
  return new Response(new Uint8Array(file.data), {
    headers: { "Content-Type": file.mime, "Cache-Control": "private, max-age=86400" },
  });
}
