import { rankPeople, rankPerformances, type PerformanceResult, type PersonResult } from "./scoring";
import { computeStats, type StatCard } from "./stats";
import type { EventDoc, Participant, Performance, VoteDoc } from "./types";

export interface Results {
  performances: PerformanceResult[];
  people: PersonResult[];
  stats: StatCard[];
}

export function buildResults(
  event: EventDoc,
  performances: Performance[],
  participants: Participant[],
  votes: VoteDoc[],
): Results {
  // Esibizioni solo annunciate (voto mai aperto) non contano.
  const voted = performances.filter((p) => p.status !== "pending");
  const ranked = rankPerformances(voted, participants, votes, event.settings, event.scoreMax);
  return {
    performances: ranked,
    people: rankPeople(ranked, participants, event.settings.personAggregation),
    stats: computeStats({
      performances: voted,
      participants,
      votes,
      results: ranked,
      settings: event.settings,
      scoreMin: event.scoreMin,
      scoreMax: event.scoreMax,
    }),
  };
}

export type RevealSlide =
  | { kind: "intro" }
  | { kind: "rest"; items: PerformanceResult[] }
  | { kind: "podium"; rank: 1 | 2 | 3; items: PerformanceResult[] }
  | { kind: "people"; items: PersonResult[] }
  | { kind: "stat"; stat: StatCard }
  | { kind: "final"; items: PerformanceResult[] };

/**
 * Sequenza del reveal: dal fondo della classifica (tutto in una slide) poi 3°, 2°, 1° uno alla volta,
 * la classifica per persona se diversa da quella per esibizione, le statistiche e il riepilogo.
 */
export function buildRevealSlides(results: Results): RevealSlide[] {
  const ranked = results.performances.filter((r) => r.rank !== null);
  const slides: RevealSlide[] = [{ kind: "intro" }];

  const rest = ranked.filter((r) => r.rank! > 3).reverse();
  if (rest.length) slides.push({ kind: "rest", items: rest });
  for (const rank of [3, 2, 1] as const) {
    const items = ranked.filter((r) => r.rank === rank);
    if (items.length) slides.push({ kind: "podium", rank, items });
  }

  // La classifica per persona aggiunge informazione solo con duetti o esibizioni ripetute.
  const hasGroupsOrRepeats =
    ranked.some((r) => r.performerKeys.length > 1) || results.people.some((p) => p.performances > 1);
  if (hasGroupsOrRepeats && results.people.length) slides.push({ kind: "people", items: results.people });

  for (const stat of results.stats) slides.push({ kind: "stat", stat });
  slides.push({ kind: "final", items: results.performances });
  return slides;
}
