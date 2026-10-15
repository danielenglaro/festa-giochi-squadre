import "server-only";
import type { Transaction } from "firebase-admin/firestore";
import { HUNT } from "@/config/hunt";
import { TEAM_IDS, TEAMS } from "@/config/teams";
import { advance, huntMe, type MediaKind } from "../hunt";
import type { HuntMe, HuntStep } from "../huntTypes";
import type { HuntDoc, TeamId } from "../types";
import { findAsset, type AssetInfo } from "./assets";
import { feedDoc } from "./data";
import { ApiError } from "./http";
import { eventRef, feedCol, huntCol, mediaCol, mediaId } from "./paths";

export const teamSteps = (teamId: TeamId): HuntStep[] => HUNT[teamId];

/** File della repo (assets/) per un media della caccia, se c'è. */
export function repoAsset(teamId: TeamId, n: number, kind: MediaKind): Promise<AssetInfo | null> {
  const step = HUNT[teamId][n];
  if (step?.tipo === "foto_zoom" && kind === "image") return findAsset(step.immagine, "image");
  if (step?.tipo === "vocale" && kind !== "image") return findAsset(`${step.audio}_${kind === "original" ? "originale" : "contrario"}`, "audio");
  return Promise.resolve(null);
}

/**
 * Versioni dei media disponibili (id → millisecondi dell'ultima modifica).
 * Una foto scattata dalla pagina Prepara ha la precedenza sul file in assets/.
 */
export async function mediaVersions(slug: string): Promise<Map<string, number>> {
  const versions = new Map<string, number>();
  const kinds = (s: HuntStep): MediaKind[] => (s.tipo === "foto_zoom" ? ["image"] : s.tipo === "vocale" ? ["original", "reversed"] : []);
  const wanted = TEAM_IDS.flatMap((t) => HUNT[t].flatMap((s) => kinds(s).map((kind) => [t, s.n, kind] as const)));
  await Promise.all(
    wanted.map(async ([t, n, kind]) => {
      const a = await repoAsset(t, n, kind);
      if (a) versions.set(mediaId(t, n, kind), a.version);
    }),
  );
  const snap = await mediaCol(slug).select().get();
  for (const d of snap.docs) versions.set(d.id, d.updateTime.toMillis());
  return versions;
}

export function mediaUrlFn(teamId: TeamId, versions: Map<string, number>) {
  return (n: number, kind: MediaKind) => {
    const id = mediaId(teamId, n, kind);
    const v = versions.get(id);
    return v ? `/api/hunt/media/${id}?v=${v}` : null;
  };
}

export async function buildHuntMe(slug: string, teamId: TeamId, doc: HuntDoc, winner: TeamId | null): Promise<HuntMe> {
  const versions = await mediaVersions(slug);
  return huntMe(teamId, teamSteps(teamId), doc, Date.now(), mediaUrlFn(teamId, versions), winner);
}

/** Legge l'avanzamento di una squadra dentro una transazione. */
export async function readHunt(tx: Transaction, slug: string, teamId: TeamId): Promise<HuntDoc> {
  const snap = await tx.get(huntCol(slug).doc(teamId));
  if (!snap.exists) throw new ApiError(409, "La caccia non è ancora iniziata");
  return snap.data() as HuntDoc;
}

/** Avanza la squadra di uno step e scrive la notizia per la TV. */
export function advanceTeam(tx: Transaction, slug: string, teamId: TeamId, doc: HuntDoc, feedText: string) {
  const steps = teamSteps(teamId);
  const patch = advance(doc, steps, Date.now());
  tx.update(huntCol(slug).doc(teamId), patch);
  tx.create(feedCol(slug).doc(), feedDoc(feedText, teamId));
  if (steps[patch.step].tipo === "finale") {
    // Un millisecondo dopo: sulla TV deve comparire sopra la notizia della tappa appena superata.
    tx.create(feedCol(slug).doc(), { ...feedDoc(`${TEAMS[teamId].article} stanno correndo verso il tesoro! 🏃`, teamId), at: Date.now() + 1 });
  }
}

/** Verifica che la caccia sia in corso per la squadra (partita e senza vincitore). */
export async function assertHuntRunning(tx: Transaction, slug: string, doc: HuntDoc) {
  const ev = await tx.get(eventRef(slug));
  if (ev.data()?.winnerTeam) throw new ApiError(409, "La caccia è finita!");
  if (Date.now() < doc.startAt) throw new ApiError(409, "Non siete ancora partiti: aspettate il via!");
}
