/**
 * Copia di ricordo di una festa dal database: foto degli ospiti, squadre, tempi, classifiche, torneo outfit.
 *   npm run backup -- [--event=ho-sbagliato-evento] [--out=backup/cartella]
 * Senza --event salva la festa di questa app. Solo lettura: nel database non cambia nulla.
 * Crea: foto/ (una per ospite), dati.json (tutto, tranne le password) e ricordo.html da aprire nel browser.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CHALLENGES } from "../src/config/challenges";
import { EVENT_ID } from "../src/config/defaultEvent";
import { REFERENCE_PLAYERS, TEAM_IDS, TEAMS, type TeamId } from "../src/config/teams";
import { adminDb } from "../src/lib/firebase/admin";
import { fmtStopwatch } from "../src/lib/format";
import { rankOutfits, type Bracket } from "../src/lib/outfit";
import type { ChallengeDoc, EventDoc, ParticipantDoc } from "../src/lib/types";

const args = process.argv.slice(2);
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const eventId = value("event") ?? EVENT_ID;
const outDir = value("out") ?? path.join("backup", `${eventId}-${new Date().toISOString().slice(0, 10)}`);

// Giochi della festa "Ho sbagliato evento" (non sono più nella config di questa app).
const LEGACY: Record<string, { title: string; perPerson?: boolean }> = {
  penna: { title: "🖊️ Penna nella bottiglia" },
  cucchiaio: { title: "🥄 Pallina col cucchiaio", perPerson: true },
  torre: { title: "🥤 Torre di bicchieri" },
  bicchieri: { title: "🏓 Pallina nei bicchieri", perPerson: true },
};
const gameInfo = (id: string) => {
  const c = CHALLENGES.find((x) => x.id === id);
  return eventId === EVENT_ID && c ? { title: `${c.emoji} ${c.title}`, perPerson: !!c.perPerson } : (LEGACY[id] ?? { title: id });
};

type Person = ParticipantDoc & { key: string };
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
const fileName = (p: Person) => `${p.displayName.replace(/[^\p{L}\p{N} ]+/gu, "").trim().replace(/\s+/g, "_") || p.key}.jpg`;

async function main() {
  const ev = adminDb().collection("events").doc(eventId);
  const evSnap = await ev.get();
  if (!evSnap.exists) throw new Error(`Nel database non c'è la festa "${eventId}"`);
  const event = evSnap.data() as EventDoc & Record<string, unknown>;
  const all = async (sub: string) => (await ev.collection(sub).get()).docs.map((d) => ({ id: d.id, ...d.data() }));

  const [participants, challenges, hunt, feed, brackets, photos] = await Promise.all([
    all("participants"),
    all("challenges"),
    all("hunt"),
    all("feed"),
    all("outfitBrackets"),
    ev.collection("photos").get(),
  ]);
  const people: Person[] = participants.map(({ id, ...p }) => ({ key: id, ...(p as ParticipantDoc) })).sort((a, b) => a.createdAt - b.createdAt);
  const byKey = new Map(people.map((p) => [p.key, p]));

  // Foto: una per ospite, col suo nome.
  await mkdir(path.join(outDir, "foto"), { recursive: true });
  const photoFile = new Map<string, string>();
  for (const d of photos.docs) {
    const p = byKey.get(d.id);
    if (!p) continue;
    const name = fileName(p);
    await writeFile(path.join(outDir, "foto", name), d.data().data as Buffer);
    photoFile.set(p.key, `foto/${name}`);
  }

  // Torneo outfit.
  const outfit = rankOutfits(brackets as unknown as Bracket[])
    .filter((r) => byKey.has(r.key))
    .map((r) => ({ ...r, name: byKey.get(r.key)!.displayName }));

  // Giochi a squadre: punti 4-3-2-1 per posizione (tempi riportati a 5 nei giochi "a persona"), a parità il tempo totale.
  const points = Object.fromEntries(TEAM_IDS.map((t) => [t, 0])) as Record<TeamId, number>;
  const total = { ...points };
  const games = (challenges as unknown as (ChallengeDoc & { id: string })[]).map((c) => {
    const info = gameInfo(c.id);
    const times = Object.fromEntries(
      TEAM_IDS.filter((t) => c.times?.[t] !== undefined).map((t) => {
        const players = c.players?.[t];
        const raw = c.times[t]!;
        const scaled = info.perPerson && players && c.scaling !== false ? Math.round((raw * REFERENCE_PLAYERS) / players) : raw;
        return [t, scaled];
      }),
    ) as Partial<Record<TeamId, number>>;
    const complete = TEAM_IDS.every((t) => times[t] !== undefined);
    if (complete) {
      const sorted = [...TEAM_IDS].sort((a, b) => times[a]! - times[b]!);
      for (const t of TEAM_IDS) {
        points[t] += [4, 3, 2, 1][sorted.findIndex((x) => times[x] === times[t])];
        total[t] += times[t]!;
      }
    }
    return { id: c.id, title: info.title, times };
  });
  for (const t of TEAM_IDS) total[t] += ((event.adjustMs as Partial<Record<TeamId, number>> | undefined)?.[t] ?? 0);
  const tiebreak = (event.standingsTiebreak as TeamId[] | null) ?? [];
  const standings = [...TEAM_IDS].sort(
    (a, b) => points[b] - points[a] || (tiebreak.includes(a) && tiebreak.includes(b) ? tiebreak.indexOf(a) - tiebreak.indexOf(b) : total[a] - total[b]),
  );
  const huntWinner = (event.winnerTeam as TeamId | null) ?? null;

  const data = {
    salvatoIl: new Date().toISOString(),
    festa: eventId,
    evento: event,
    ospiti: people,
    giochi: games,
    classificaSquadre: standings.map((t, i) => ({ posizione: i + 1, squadra: TEAMS[t].name, punti: points[t], tempoTotaleMs: total[t] })),
    vincitoriCaccia: huntWinner ? TEAMS[huntWinner].name : null,
    torneoOutfit: outfit,
    caccia: hunt,
    notizieTv: feed,
    tornei: brackets,
  };
  await writeFile(path.join(outDir, "dati.json"), JSON.stringify(data, null, 2));
  await writeFile(path.join(outDir, "ricordo.html"), page({ event, people, photoFile, outfit, games, standings, points, total, huntWinner }));

  console.log(`📦 Salvato in ${outDir}: ${photoFile.size} foto, ${people.length} ospiti. Apri ricordo.html nel browser.`);
}

function page(x: {
  event: EventDoc & Record<string, unknown>;
  people: Person[];
  photoFile: Map<string, string>;
  outfit: { key: string; name: string; rank: number; winRate: number; titles: number }[];
  games: { id: string; title: string; times: Partial<Record<TeamId, number>> }[];
  standings: TeamId[];
  points: Record<TeamId, number>;
  total: Record<TeamId, number>;
  huntWinner: TeamId | null;
}) {
  const img = (key: string, size: number) => {
    const f = x.photoFile.get(key);
    const p = x.people.find((q) => q.key === key);
    return f
      ? `<img src="${f}" alt="${esc(p?.displayName ?? "")}" style="width:${size}px;height:${size}px">`
      : `<span class="ph" style="width:${size}px;height:${size}px">${esc((p?.displayName ?? "?").slice(0, 2).toUpperCase())}</span>`;
  };
  const card = (p: Person, size = 150) =>
    `<figure>${img(p.key, size)}<figcaption><b>${esc(p.displayName)}</b>${p.character ? `<i>${esc(p.character)}</i>` : ""}${
      p.teamId ? `<span class="dot" style="background:${TEAMS[p.teamId].color}"></span>` : ""
    }</figcaption></figure>`;
  const podium = x.outfit.filter((r) => r.rank <= 3);
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(String(x.event.title))} · ricordo</title>
<style>
body{margin:0;background:#120b2e;color:#f5f0ff;font-family:system-ui,sans-serif;padding:32px 16px}
main{max-width:1100px;margin:0 auto}
h1{font-size:48px;text-align:center;margin:0 0 8px}h2{margin:48px 0 16px;font-size:28px}
.sub{text-align:center;color:#b9b0d6;margin:0}
.grid{display:flex;flex-wrap:wrap;gap:20px;justify-content:center}
figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:6px;width:160px;text-align:center}
figure img,.ph{border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:#2a2050;font-weight:700;font-size:32px}
figcaption{display:flex;flex-direction:column;gap:2px}figcaption i{color:#7fe9ff;font-style:normal;font-size:14px}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin:4px auto 0}
table{width:100%;border-collapse:collapse}td,th{padding:8px;border-top:1px solid #ffffff22;text-align:center}th{color:#b9b0d6;font-weight:400}
.team{display:inline-block;padding:4px 14px;border-radius:12px;font-weight:800}
.winner{font-size:32px;text-align:center;padding:24px;border-radius:24px;margin-top:24px}
.podium figure{width:220px}.rank{font-size:40px;font-weight:800}
</style></head><body><main>
<h1>${esc(String(x.event.title))}</h1>
<p class="sub">${x.event.edition ? `${esc(String(x.event.edition))} · ` : ""}${x.people.length} ospiti</p>
${x.huntWinner ? `<p class="winner" style="background:${TEAMS[x.huntWinner].color}44">🏆 ${TEAMS[x.huntWinner].article} hanno trovato il tesoro!</p>` : ""}

<h2>👑 Miglior outfit</h2>
<div class="grid podium">${podium
    .map((r) => `<div><p class="rank">${r.rank}°</p>${card(x.people.find((p) => p.key === r.key)!, 200)}<p class="sub">${Math.round(r.winRate * 100)}% duelli vinti · 🏆${r.titles}</p></div>`)
    .join("")}</div>
<table><tr><th>#</th><th>Ospite</th><th>Duelli vinti</th><th>Tornei vinti</th></tr>${x.outfit
    .map((r) => `<tr><td>${r.rank}°</td><td>${esc(r.name)}</td><td>${Math.round(r.winRate * 100)}%</td><td>${r.titles}</td></tr>`)
    .join("")}</table>

<h2>🏅 Classifica delle squadre</h2>
<table><tr><th>#</th><th>Squadra</th>${x.games.map((g) => `<th>${esc(g.title)}</th>`).join("")}<th>Punti</th></tr>${x.standings
    .map(
      (t, i) =>
        `<tr><td>${i + 1}°</td><td><span class="team" style="background:${TEAMS[t].color};color:${TEAMS[t].ink}">${TEAMS[t].name}</span></td>${x.games
          .map((g) => `<td>${g.times[t] !== undefined ? fmtStopwatch(g.times[t]!) : "–"}</td>`)
          .join("")}<td><b>${x.points[t]}</b></td></tr>`,
    )
    .join("")}</table>
${x.standings
  .map((t) => {
    const members = x.people.filter((p) => p.teamId === t);
    return members.length ? `<h2><span class="team" style="background:${TEAMS[t].color};color:${TEAMS[t].ink}">${TEAMS[t].name}</span></h2><div class="grid">${members.map((p) => card(p)).join("")}</div>` : "";
  })
  .join("")}

<h2>📸 Tutti gli ospiti</h2>
<div class="grid">${x.people.map((p) => card(p)).join("")}</div>
</main></body></html>`;
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
