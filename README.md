# 🎤 Punteggi Festa

Web app per far votare da 1 a 10 le esibizioni di una festa (karaoke, gara di costumi, torte…) dal proprio telefono, con un regista che guida la serata e uno schermo TV che alla fine svela il vincitore e qualche statistica simpatica.

- **Telefono** (`/e/<codice>`): entri col nome, voti l'esibizione in corso su un tastierino 1–10 e puoi cambiare idea finché il voto è aperto.
- **Regia** (`/e/<codice>/admin`): scaletta (anche duetti e gruppi), apri/chiudi voto, partecipanti, reveal passo passo.
- **TV** (`/e/<codice>/screen`): QR per entrare, chi è sul palco, quanti hanno votato, reveal finale con coriandoli.

Stack: Next.js 16 + Tailwind, Firebase Firestore (tempo reale), deploy su Vercel. Tutto gratuito.

## Regole del gioco

- **Chi sei = il tuo nome.** "Mario", "mario " e "MARIO" sono la stessa persona. Se il nome esiste già, l'app chiede "Sei già Mario?" per rientrare (cambio telefono, pagina ricaricata).
- **Il regista** entra scrivendo il **nome segreto** (`ADMIN_SECRET`) al posto del proprio nome. Per votare anche lui, entra col suo nome vero da un altro telefono o scheda.
- **Voti anonimi**: le regole di Firestore impediscono al browser di leggere i voti. Si vedono solo il contatore e, alla fine, i risultati aggregati.
- **Niente autovoto**: chi si esibisce (anche in un duetto) non può votare quella esibizione.
- **Classifica**: media dei voti. A parità contano più voti massimi, poi la mediana, poi più voti. Se ci sono duetti o bis c'è anche una classifica per persona.

Il nome non è una password: chi scrive il nome di un altro entra come lui. Va benissimo per una festa. Il regista può rimuovere partecipanti e bloccare nuovi ingressi. Il login con Google è predisposto: basta cambiare [src/lib/identity.ts](src/lib/identity.ts).

## Provarla in locale (senza account)

Serve Node 20+ e Java (per l'emulatore di Firestore).

```bash
npm install
cp .env.example .env.local      # poi scommenta il blocco "emulatore" in fondo
npm run emulators                # terminale 1: Firestore finto su :8080 (UI su :4000)
npm run seed -- karaoke "Karaoke di Beppe" --demo   # terminale 2: crea l'evento con dati di prova
npm run dev                      # terminale 2: http://localhost:3000/e/karaoke
```

Apri in finestre diverse (o in incognito) la TV, la regia e un paio di telefoni. Per diventare regista scrivi il valore di `ADMIN_SECRET` come nome.

Test della logica di calcolo: `npm test`.

## Metterla online per la festa

1. **Firebase** ([console.firebase.google.com](https://console.firebase.google.com)): crea un progetto (piano gratuito Spark) e poi **Firestore Database → Crea database** (modalità produzione, regione `eur3`).
2. **Credenziali**:
   - *Impostazioni progetto → Le tue app → Web* → copia `apiKey`, `authDomain`, `projectId`, `appId` nelle variabili `NEXT_PUBLIC_FIREBASE_*`.
   - *Impostazioni progetto → Account di servizio → Genera nuova chiave privata* → dal JSON copia `project_id`, `client_email`, `private_key` in `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`.
   - Scegli un `ADMIN_SECRET` lungo e strano.
3. **Regole di sicurezza**: `npx firebase login`, poi `npx firebase deploy --only firestore:rules --project <id-progetto>`. In alternativa incolla [firestore.rules](firestore.rules) in *Firestore → Regole*.
4. **Crea l'evento**: metti le credenziali reali in `.env.local` (senza le righe dell'emulatore) e lancia `npm run seed -- karaoke-beppe "Karaoke di Beppe"`.
5. **Vercel** ([vercel.com](https://vercel.com)): *Add New → Project* → importa questo repo da GitHub → incolla le stesse variabili d'ambiente (aggiungi anche `DEFAULT_EVENT_SLUG=karaoke-beppe`, così il link principale del sito porta dritto alla festa senza chiedere un codice) → Deploy.
6. Il giorno della festa apri `https://<tuo-sito>.vercel.app/e/karaoke-beppe/screen` sulla TV, entra in regia dal telefono e fai inquadrare il QR agli ospiti.

## Durante la serata

1. Gli ospiti entrano dal QR. Chi canta ma non ha il telefono lo aggiungi a mano in regia.
2. In regia crei la scaletta: tocca uno o più nomi (duetto/gruppo) e scrivi il titolo della canzone, se vuoi.
3. **▶️ Apri il voto** quando parte la canzone e **⏹ Chiudi** alla fine (oppure *Chiudi e apri la prossima*). Un'esibizione chiusa per sbaglio si può riaprire.
4. **Termina la gara** → i telefoni dicono "guarda lo schermo".
5. **🎬 Inizia il reveal** e poi **Avanti ▶**: fuori dal podio, 3°, 2°, 1° (coriandoli!), classifica per persona, statistiche, riepilogo. Alla fine la classifica compare anche sui telefoni.

## Riusarla per un'altra festa

Tutto ciò che è "karaoke" sta in [src/config/defaultEvent.ts](src/config/defaultEvent.ts):

- `labels`: "esibizione", "cantante", "canzone", l'emoji. Ad esempio per una gara di costumi: "costume", "concorrente", "personaggio", 🎭.
- `scoreMin` / `scoreMax`: la scala dei voti.
- `showScoreAfterEach`: mostra la media appena si chiude ogni voto (di default resta segreta fino al reveal).
- `minVotes`: voti minimi per entrare in classifica.
- `personAggregation`: `avg` o `best` per chi si esibisce più volte.
- `statsEnabled`: quali statistiche mostrare.

Poi crea un nuovo evento con `npm run seed -- <nuovo-codice> "<Titolo>"`. `--reset` azzera un evento esistente.

### Statistiche disponibili

| id | Cosa mostra |
|---|---|
| `divisive` | 🎭 L'esibizione con i voti più sparsi (amata e odiata) |
| `consensus` | 🤝 Quella su cui erano tutti d'accordo |
| `judges` | 🧊/🍭 Chi ha dato in media i voti più bassi e più alti |
| `perfectJuror` | 🎯 Chi ha votato più vicino alla media del gruppo |
| `soulmates` | 💘 La coppia di votanti con i gusti più simili |
| `tens` | 🔟 Quanti voti massimi e chi ne ha presi di più |
| `fastest` | ⚡ Chi vota più in fretta dopo l'apertura |
| `histogram` | 📊 La distribuzione di tutti i voti |

Le statistiche sui votanti (`judges`, `perfectJuror`, `soulmates`, `fastest`) mostrano solo aggregati e mai un singolo voto. Si possono comunque togliere se si vuole l'anonimato totale.

## Struttura

```
src/lib/          logica pura (names, scoring, stats, results) + identity e Firebase
src/lib/server/   accesso a Firestore dalle API
src/app/api/      join, vote, admin, results
src/components/   PhoneApp, AdminApp, ScreenApp, RevealView
scripts/seed.ts   crea/azzera un evento
firestore.rules   lettura pubblica di evento/esibizioni/partecipanti, voti mai leggibili
```
