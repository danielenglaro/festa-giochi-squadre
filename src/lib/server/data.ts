import { ApiError } from "./http";
import { eventRef, participantsCol, performancesCol, votesCol } from "./paths";
import type { EventDoc, Participant, ParticipantDoc, Performance, PerformanceDoc, VoteDoc } from "../types";

export async function loadEvent(slug: string): Promise<EventDoc> {
  const snap = await eventRef(slug).get();
  if (!snap.exists) throw new ApiError(404, "Evento non trovato");
  return snap.data() as EventDoc;
}

export async function loadAll(slug: string) {
  const [event, perfSnap, partSnap, voteSnap] = await Promise.all([
    loadEvent(slug),
    performancesCol(slug).orderBy("position").get(),
    participantsCol(slug).get(),
    votesCol(slug).get(),
  ]);
  return {
    event,
    performances: perfSnap.docs.map((d) => ({ id: d.id, ...(d.data() as PerformanceDoc) }) as Performance),
    participants: partSnap.docs.map((d) => ({ key: d.id, ...(d.data() as ParticipantDoc) }) as Participant),
    votes: voteSnap.docs.map((d) => d.data() as VoteDoc),
  };
}

/** Media arrotondata dei voti di un'esibizione (esclusi eventuali autovoti). */
export async function performanceAverage(slug: string, perf: Pick<Performance, "id" | "performerKeys">) {
  const snap = await votesCol(slug).where("performanceId", "==", perf.id).get();
  const scores = snap.docs
    .map((d) => d.data() as VoteDoc)
    .filter((v) => !perf.performerKeys.includes(v.voterKey))
    .map((v) => v.score);
  return scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null;
}
