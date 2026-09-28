"use client";

// Comodità per chi ricarica la pagina: nome e voti dati restano solo in questo browser.
// Tutto è avvolto in try/catch: in navigazione privata localStorage può mancare.

const nameKeyFor = (slug: string) => `pf:${slug}:name`;
const votesKeyFor = (slug: string) => `pf:${slug}:votes`;

export function getSavedName(slug: string): string | null {
  try {
    return localStorage.getItem(nameKeyFor(slug));
  } catch {
    return null;
  }
}

export function saveName(slug: string, name: string | null) {
  try {
    if (name) localStorage.setItem(nameKeyFor(slug), name);
    else localStorage.removeItem(nameKeyFor(slug));
  } catch {}
}

export function getMyVotes(slug: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(votesKeyFor(slug)) ?? "{}");
  } catch {
    return {};
  }
}

export function saveMyVote(slug: string, performanceId: string, score: number) {
  try {
    localStorage.setItem(votesKeyFor(slug), JSON.stringify({ ...getMyVotes(slug), [performanceId]: score }));
  } catch {}
}
