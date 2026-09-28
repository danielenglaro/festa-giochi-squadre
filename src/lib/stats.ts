import { joinNames } from "./format";
import { mean, namesFor, round1, validVotes, type PerformanceResult } from "./scoring";
import type { EventSettings, Participant, Performance, StatId, VoteDoc } from "./types";

export interface StatCard {
  id: StatId;
  emoji: string;
  title: string;
  /** Il "vincitore" della statistica, in grande. */
  headline: string;
  detail: string;
  /** Solo per l'istogramma: conteggio dei voti per ogni punteggio da scoreMin a scoreMax. */
  histogram?: { score: number; count: number }[];
}

export interface StatsInput {
  performances: Performance[];
  participants: Participant[];
  votes: VoteDoc[];
  results: PerformanceResult[];
  settings: EventSettings;
  scoreMin: number;
  scoreMax: number;
}

/** Soglie minime per non premiare chi ha votato una volta sola. */
const MIN_VOTES_FOR_JUDGE = 2;
const MIN_COMMON_FOR_SOULMATES = 2;

const fmt = (x: number) => round1(x).toLocaleString("it-IT");
const points = (x: number) => `${fmt(x)} ${round1(x) === 1 ? "punto" : "punti"}`;
const perfLabel = (r: PerformanceResult) =>
  `${joinNames(r.performerNames)}${r.title ? ` – “${r.title}”` : ""}`;

function byVoter(votes: VoteDoc[]): Map<string, VoteDoc[]> {
  const m = new Map<string, VoteDoc[]>();
  for (const v of votes) m.set(v.voterKey, [...(m.get(v.voterKey) ?? []), v]);
  return m;
}

/** Restituisce tutti i vincitori a pari merito come nome unico ("Anna e Luca"). */
function bestBy<T>(items: T[], value: (t: T) => number, dir: "max" | "min"): T[] {
  if (!items.length) return [];
  const vals = items.map(value);
  const best = dir === "max" ? Math.max(...vals) : Math.min(...vals);
  return items.filter((_, i) => Math.abs(vals[i] - best) < 1e-9);
}

export function computeStats(input: StatsInput): StatCard[] {
  const { performances, participants, results, settings, scoreMin, scoreMax } = input;
  const votes = validVotes(input.votes, performances);
  const L = settings.labels;
  const nameOf = (k: string) => namesFor([k], participants)[0];
  const voted = results.filter((r) => r.voteCount >= 2 && r.stdDev !== null);
  const voters = [...byVoter(votes).entries()].filter(([, vs]) => vs.length >= MIN_VOTES_FOR_JUDGE);
  const cards: Partial<Record<StatId, StatCard | null>> = {};

  // 🎭 La più divisiva / 🤝 Standing ovation
  if (voted.length >= 2) {
    const divisive = bestBy(voted, (r) => r.stdDev!, "max")[0];
    const consensus = bestBy(voted, (r) => r.stdDev!, "min")[0];
    cards.divisive = {
      id: "divisive",
      emoji: "🎭",
      title: "La più divisiva",
      headline: perfLabel(divisive),
      detail: `Amata e odiata: voti sparsi di ±${points(divisive.stdDev!)} attorno alla media di ${fmt(divisive.avg!)}.`,
    };
    cards.consensus = {
      id: "consensus",
      emoji: "🤝",
      title: "Tutti d'accordo",
      headline: perfLabel(consensus),
      detail: `La giuria più compatta della serata: scarto di appena ±${points(consensus.stdDev!)} (media ${fmt(consensus.avg!)}).`,
    };
  }

  // 🧊 Giudice di ghiaccio / 🍭 Giudice di zucchero
  if (voters.length >= 2) {
    const avgOf = ([, vs]: [string, VoteDoc[]]) => mean(vs.map((v) => v.score))!;
    const strict = bestBy(voters, avgOf, "min");
    const generous = bestBy(voters, avgOf, "max");
    if (avgOf(strict[0]) !== avgOf(generous[0])) {
      cards.judges = {
        id: "judges",
        emoji: "⚖️",
        title: "Giudice di ghiaccio 🧊 vs Giudice di zucchero 🍭",
        headline: `${joinNames(strict.map(([k]) => nameOf(k)))} 🧊 · ${joinNames(generous.map(([k]) => nameOf(k)))} 🍭`,
        detail: `Media dei voti dati: ${fmt(avgOf(strict[0]))} contro ${fmt(avgOf(generous[0]))}.`,
      };
    }
  }

  // 🎯 Il giurato perfetto: voti più vicini alla media di ogni esibizione
  const avgByPerf = new Map(results.map((r) => [r.id, r.avg]));
  if (voters.length >= 2) {
    const distance = ([, vs]: [string, VoteDoc[]]) =>
      mean(vs.map((v) => Math.abs(v.score - (avgByPerf.get(v.performanceId) ?? v.score))))!;
    const perfect = bestBy(voters, distance, "min");
    cards.perfectJuror = {
      id: "perfectJuror",
      emoji: "🎯",
      title: "Il giurato perfetto",
      headline: joinNames(perfect.map(([k]) => nameOf(k))),
      detail: `Ha il polso della sala: in media si discosta di appena ${points(distance(perfect[0]))} dal voto del gruppo.`,
    };
  }

  // 💘 Anime gemelle: coppia di votanti con la minima differenza media sulle esibizioni votate da entrambi
  {
    const scoreMap = new Map(voters.map(([k, vs]) => [k, new Map(vs.map((v) => [v.performanceId, v.score]))]));
    const keys = [...scoreMap.keys()];
    const pairs: { a: string; b: string; diff: number; common: number }[] = [];
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const A = scoreMap.get(keys[i])!;
        const B = scoreMap.get(keys[j])!;
        const diffs = [...A.entries()].filter(([pid]) => B.has(pid)).map(([pid, s]) => Math.abs(s - B.get(pid)!));
        if (diffs.length >= MIN_COMMON_FOR_SOULMATES) {
          pairs.push({ a: keys[i], b: keys[j], diff: mean(diffs)!, common: diffs.length });
        }
      }
    }
    if (pairs.length) {
      const best = bestBy(pairs, (p) => p.diff, "min").sort((x, y) => y.common - x.common)[0];
      cards.soulmates = {
        id: "soulmates",
        emoji: "💘",
        title: "Anime gemelle del giudizio",
        headline: `${nameOf(best.a)} & ${nameOf(best.b)}`,
        detail:
          best.diff === 0
            ? `Hanno dato esattamente gli stessi voti su ${best.common} ${L.performances}. Si sono messi d'accordo?`
            : `Su ${best.common} ${L.performances} i loro voti differiscono in media di ${points(best.diff)}.`,
      };
    }
  }

  // 🔟 Pioggia di voti massimi
  {
    const total = votes.filter((v) => v.score === scoreMax).length;
    const top = bestBy(results.filter((r) => r.maxScoreCount > 0), (r) => r.maxScoreCount, "max");
    if (total > 0 && top.length) {
      cards.tens = {
        id: "tens",
        emoji: "🔟",
        title: `Pioggia di ${scoreMax}`,
        headline: top.map(perfLabel).join(" · "),
        detail: `${total} ${total === 1 ? "voto" : "voti"} da ${scoreMax} in tutta la serata; ${top[0].maxScoreCount} ${
          top.length > 1 ? "a testa" : top[0].maxScoreCount === 1 ? "è andato qui" : "sono andati qui"
        }.`,
      };
    }
  }

  // ⚡ Grilletto facile: tempo medio tra apertura del voto e primo voto
  {
    const openedAt = new Map(performances.map((p) => [p.id, p.openedAt]));
    const speed = voters
      .map(([k, vs]) => {
        const deltas = vs
          .map((v) => v.createdAt - (openedAt.get(v.performanceId) ?? v.createdAt))
          .filter((d) => d >= 0);
        return { k, avg: mean(deltas) };
      })
      .filter((s): s is { k: string; avg: number } => s.avg !== null);
    if (speed.length >= 2) {
      const fastest = bestBy(speed, (s) => s.avg, "min");
      cards.fastest = {
        id: "fastest",
        emoji: "⚡",
        title: "Grilletto facile",
        headline: joinNames(fastest.map((s) => nameOf(s.k))),
        detail: `Vota in media ${fmt(fastest[0].avg / 1000)} secondi dopo l'apertura del voto. Avrà ascoltato fino alla fine? 🤨`,
      };
    }
  }

  // 📊 Istogramma
  if (votes.length) {
    const histogram = [];
    for (let s = scoreMin; s <= scoreMax; s++) {
      histogram.push({ score: s, count: votes.filter((v) => v.score === s).length });
    }
    const avgAll = mean(votes.map((v) => v.score))!;
    cards.histogram = {
      id: "histogram",
      emoji: "📊",
      title: "Tutti i voti della serata",
      headline: `${votes.length} voti · media ${fmt(avgAll)}`,
      detail:
        avgAll >= (scoreMin + scoreMax) / 2 + 2
          ? "Una giuria di manica larga! 🍭"
          : avgAll <= (scoreMin + scoreMax) / 2 - 0.5
            ? "Una giuria esigente! 🧐"
            : "Una giuria equilibrata ⚖️",
      histogram,
    };
  }

  return settings.statsEnabled.map((id) => cards[id]).filter((c): c is StatCard => !!c);
}
