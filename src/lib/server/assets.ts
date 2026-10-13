import "server-only";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { StoredFile } from "./binary";

// Foto e audio della caccia messi nella repo, in assets/ (NON in public/: non devono essere scaricabili
// da chiunque conosca il nome). Li serve la route dei media, solo alle squadre che li hanno sbloccati.

const ROOT = path.join(process.cwd(), "assets");

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
};
const IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp"];
const AUDIO_EXT = [".mp3", ".m4a", ".aac", ".wav", ".ogg"];

export interface AssetInfo {
  file: string;
  mime: string;
  version: number;
}

/** Cerca "foto/rossi_forno" con qualsiasi estensione ammessa. */
export async function findAsset(base: string, kind: "image" | "audio"): Promise<AssetInfo | null> {
  for (const ext of kind === "image" ? IMAGE_EXT : AUDIO_EXT) {
    for (const e of [ext, ext.toUpperCase()]) {
      const file = path.join(ROOT, `${base}${e}`);
      const s = await stat(file).catch(() => null);
      if (s?.isFile()) return { file, mime: TYPES[ext], version: Math.round(s.mtimeMs) };
    }
  }
  return null;
}

export async function readAsset(a: AssetInfo): Promise<StoredFile> {
  return { mime: a.mime, data: await readFile(a.file), at: a.version };
}

/** Nome del file atteso, per dire al festeggiato cosa manca. */
export const expectedName = (base: string, kind: "image" | "audio") => `assets/${base}${kind === "image" ? ".jpg" : ".mp3"}`;
