import type { EventSettings, Participant, Performance, VoteDoc } from "./types";

export interface PerformanceResult {
  id: string;
  title: string;
  performerKeys: string[];
  performerNames: string[];
  voteCount: number;
  avg: number | null;
  median: number | null;
  stdDev: number | null;
  maxScoreCount: number;
  /** Posizione in classifica (1 = vincitore), null se sotto la soglia di voti. */
  rank: number | null;
}

export interface PersonResult {
  key: string;
  name: string;
  score: number;
  performances: number;
  rank: number;
}

export function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function stdDev(xs: number[]): number | null {
  const m = mean(xs);
  if (m === null) return null;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
}

export function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

export function namesFor(keys: string[], participants: Participant[]): string[] {
  const byKey = new Map(participants.map((p) => [p.key, p.displayName]));
  return keys.map((k) => byKey.get(k) ?? k);
}

/** Voti validi: esclude eventuali autovoti (difesa in profondità, l'API li blocca già). */
export function validVotes(votes: VoteDoc[], performances: Performance[]): VoteDoc[] {
  const byId = new Map(performances.map((p) => [p.id, p]));
  return votes.filter((v) => {
    const p = byId.get(v.performanceId);
    return p !== undefined && !p.performerKeys.includes(v.voterKey);
  });
}

/**
 * Classifica per esibizione. Spareggio: media → numero di voti massimi → mediana → numero di voti.
 * Stesso punteggio su tutti i criteri = stessa posizione.
 */
export function rankPerformances(
  performances: Performance[],
  participants: Participant[],
  votes: VoteDoc[],
  settings: Pick<EventSettings, "minVotes">,
  scoreMax: number,
): PerformanceResult[] {
  const valid = validVotes(votes, performances);
  const results: PerformanceResult[] = performances.map((p) => {
    const scores = valid.filter((v) => v.performanceId === p.id).map((v) => v.score);
    return {
      id: p.id,
      title: p.title,
      performerKeys: p.performerKeys,
      performerNames: namesFor(p.performerKeys, participants),
      voteCount: scores.length,
      avg: mean(scores),
      median: median(scores),
      stdDev: stdDev(scores),
      maxScoreCount: scores.filter((s) => s === scoreMax).length,
      rank: null,
    };
  });

  const ranked = results.filter((r) => r.avg !== null && r.voteCount >= Math.max(1, settings.minVotes));
  const cmp = (a: PerformanceResult, b: PerformanceResult) =>
    b.avg! - a.avg! ||
    b.maxScoreCount - a.maxScoreCount ||
    b.median! - a.median! ||
    b.voteCount - a.voteCount;
  ranked.sort(cmp);
  ranked.forEach((r, i) => {
    r.rank = i > 0 && cmp(ranked[i - 1], r) === 0 ? ranked[i - 1].rank : i + 1;
  });

  const unranked = results.filter((r) => r.rank === null);
  return [...ranked, ...unranked];
}

/** Classifica per persona: in un duetto il punteggio vale per ogni esibente. */
export function rankPeople(
  performanceResults: PerformanceResult[],
  participants: Participant[],
  aggregation: EventSettings["personAggregation"],
): PersonResult[] {
  const scoresByPerson = new Map<string, number[]>();
  for (const r of performanceResults) {
    if (r.rank === null || r.avg === null) continue;
    for (const k of r.performerKeys) {
      scoresByPerson.set(k, [...(scoresByPerson.get(k) ?? []), r.avg]);
    }
  }
  const names = new Map(participants.map((p) => [p.key, p.displayName]));
  const people = [...scoresByPerson.entries()].map(([key, scores]) => ({
    key,
    name: names.get(key) ?? key,
    score: aggregation === "best" ? Math.max(...scores) : mean(scores)!,
    performances: scores.length,
    rank: 0,
  }));
  people.sort((a, b) => b.score - a.score);
  people.forEach((p, i) => {
    p.rank = i > 0 && people[i - 1].score === p.score ? people[i - 1].rank : i + 1;
  });
  return people;
}
