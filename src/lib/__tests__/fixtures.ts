import type { EventSettings, Participant, Performance, VoteDoc } from "../types";
import { STAT_IDS } from "../types";

export const settings: EventSettings = {
  labels: { performance: "esibizione", performances: "esibizioni", performer: "cantante", performanceTitle: "canzone", emoji: "🎤" },
  showScoreAfterEach: false,
  minVotes: 1,
  personAggregation: "avg",
  statsEnabled: [...STAT_IDS],
};

export const people = (...names: string[]): Participant[] =>
  names.map((n, i) => ({ key: n.toLowerCase(), displayName: n, createdAt: i }));

export const perf = (id: string, performerKeys: string[], openedAt = 0): Performance => ({
  id,
  title: `Canzone ${id}`,
  position: 0,
  performerKeys,
  status: "closed",
  openedAt,
  closedAt: null,
  voteCount: 0,
});

export const vote = (performanceId: string, voterKey: string, score: number, createdAt = 1000): VoteDoc => ({
  performanceId,
  voterKey,
  score,
  createdAt,
  updatedAt: createdAt,
});
