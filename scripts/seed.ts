/**
 * Crea (o azzera) la festa nel database.
 *   npm run seed -- [--title="Ho sbagliato evento"] [--edition=…] [--reset] [--demo]
 * --reset    cancella tutto quello che c'è (ospiti, password, foto, sfide, caccia, tornei); tiene codici e media
 * --edition  riga piccola sotto il titolo (es. l'anno)
 * --demo     aggiunge ospiti di prova con password "demo" + numero e squadre (utile con l'emulatore)
 * I codici dei foglietti vengono generati la prima volta e poi non cambiano più (si rigenerano dalla regia).
 */
import { EVENT_ID, defaultEvent } from "../src/config/defaultEvent";
import { TEAM_IDS, allSlipIds } from "../src/config/teams";
import { generateCodes } from "../src/lib/codes";
import { adminDb } from "../src/lib/firebase/admin";
import { nameKey } from "../src/lib/names";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const value = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const title = value("title");
const edition = value("edition");

const DEMO = [
  "Mario Rossi", "Anna Bianchi", "Luca Verdi", "Sara Neri", "Marco Gallo", "Giulia Costa",
  "Paolo Greco", "Elena Fontana", "Davide Conti", "Chiara Rizzo", "Andrea Moretti", "Francesca Barbieri",
];

async function main() {
  const db = adminDb();
  const ev = db.collection("events").doc(EVENT_ID);

  if (flags.has("--reset")) {
    for (const sub of ["participants", "challenges", "hunt", "feed", "credentials", "photos", "outfitBrackets"]) {
      const snap = await ev.collection(sub).get();
      await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
  }
  const existing = await ev.get();
  await ev.set(
    existing.exists && !flags.has("--reset")
      ? { ...defaultEvent(title ?? existing.data()!.title), ...existing.data(), ...(title ? { title } : {}), ...(edition ? { edition } : {}) }
      : {
          ...defaultEvent(title ?? existing.data()?.title ?? "Ho sbagliato evento"),
          // La preparazione resta anche con --reset: foglietti già nascosti ed edizione.
          hiddenSlips: existing.data()?.hiddenSlips ?? [],
          ...(edition ?? existing.data()?.edition ? { edition: edition ?? existing.data()?.edition } : {}),
        },
  );

  const codes = ev.collection("private").doc("codes");
  if (!(await codes.get()).exists) await codes.set(generateCodes(allSlipIds()));

  if (flags.has("--demo")) {
    for (const [i, name] of DEMO.entries()) {
      const key = nameKey(name);
      await ev.collection("participants").doc(key).set({
        displayName: name,
        createdAt: Date.now() + i,
        teamId: TEAM_IDS[i % TEAM_IDS.length],
        loggedInAt: null,
        photoAt: null,
      });
      await ev.collection("credentials").doc(key).set({ password: `demo${i + 1}` });
    }
    console.log(`👥 ${DEMO.length} ospiti di prova: password demo1…demo${DEMO.length}`);
  }
  console.log("✅ Festa pronta. Ospiti: /  ·  Regia: /admin (apri la TV da lì)");
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
