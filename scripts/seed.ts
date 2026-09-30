/**
 * Crea (o azzera) un evento.
 *   npm run seed -- <slug> "<Titolo>" [--reset] [--demo]
 * --reset  cancella partecipanti, esibizioni e voti esistenti
 * --demo   aggiunge partecipanti ed esibizioni di prova (utile con l'emulatore)
 */
import { defaultEvent } from "../src/config/defaultEvent";
import { adminDb } from "../src/lib/firebase/admin";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const [slug, title] = args.filter((a) => !a.startsWith("--"));

if (!slug || !/^[a-z0-9-]{3,40}$/.test(slug)) {
  console.error('Uso: npm run seed -- <slug> "<Titolo>" [--reset] [--demo]   (slug: minuscole, numeri e trattini)');
  process.exit(1);
}

async function main() {
  const db = adminDb();
  const ev = db.collection("events").doc(slug);

  if (flags.has("--reset")) {
    for (const sub of ["participants", "performances", "votes"]) {
      const snap = await ev.collection(sub).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
  }
  const existing = await ev.get();
  await ev.set(
    existing.exists && !flags.has("--reset")
      ? { ...defaultEvent(title ?? existing.data()!.title), ...existing.data(), ...(title ? { title } : {}) }
      : defaultEvent(title ?? "Karaoke Party"),
  );

  if (flags.has("--demo")) {
    // Lista invitati di prova: alcuni già "entrati", altri no; qualcuno ha già la sua canzone.
    const guests: [string, string, boolean][] = [
      ["Beppe", "Volare", true],
      ["Anna", "Felicità", true],
      ["Luca", "Vita spericolata", true],
      ["Sara", "", true],
      ["Marco", "Felicità", false],
      ["Giulia", "", false],
    ];
    for (const [i, [n, song, joined]] of guests.entries()) {
      const now = Date.now() + i;
      await ev
        .collection("participants")
        .doc(n.toLowerCase())
        .set({ displayName: n, createdAt: now, joinedAt: joined ? now : null, ...(song ? { song } : {}) });
    }
  }
  console.log(`✅ Evento "${slug}" pronto. Partecipanti: /e/${slug}  ·  TV: /e/${slug}/screen  ·  Regista: /e/${slug}/admin`);
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
