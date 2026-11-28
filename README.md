# ⏳ La macchina del tempo

Web app per il compleanno di Francesco (festa in costume d'epoca): torneo del miglior costume e minigiochi a squadre con classifica in tempo reale. Nata come copia di [punteggi-festa](https://github.com/danielenglaro/punteggi-festa) ("Ho sbagliato evento"), senza la caccia al tesoro.

- **Telefono** (`/`, l'indirizzo del sito): ogni ospite entra con la sua password, si fa un selfie col costume, dice da che epoca arriva, vota i costumi, vede la sua squadra e i minigiochi.
- **Regia** (`/admin`): il riquadro "Adesso" guida fase per fase (arrivi → torneo outfit → squadre → minigiochi → classifica squadre → premiazione outfit), più l'elenco ospiti con squadre e credenziali. La TV segue da sola la fase in corso.
- **TV** (`/screen`, da aprire con il link della regia): QR e foto degli arrivi, squadre, grafico dei punti in diretta, classifica finale, premiazione.

Stack: Next.js 16 + Tailwind, Firebase Firestore (tempo reale), deploy su Vercel. Tutto nel piano gratuito: le foto degli ospiti stanno in Firestore già compresse, senza Firebase Storage.

**Stesso database della festa di Daniele, dati separati**: questa festa vive nel documento `events/macchina-del-tempo` (vedi [src/config/defaultEvent.ts](src/config/defaultEvent.ts)); quella vecchia resta in `events/ho-sbagliato-evento` e non viene toccata.

## La serata

1. **Prima della festa**
   - In regia, *Ospiti → Aggiungi ospiti*: incolla i nomi, uno per riga. Le password (es. `gatto42`) vengono generate da sole.
   - Assegna le squadre toccando i pallini R/B/V/G, oppure usa “🎲 Metti in squadra chi manca”.
   - Chi fa solo il torneo outfit, o va via prima: tocca 📣 **Fuori dalle squadre**. Non blocca l'annuncio, "Metti in squadra" non lo rimette dentro e sul telefono vede "Stasera fai il tifo!". Resta nel torneo outfit. Da quel momento la sua squadra conta un giocatore in meno (i minigiochi già cronometrati restano com'erano). Per farlo rientrare basta toccare il colore di una squadra.
2. **Arrivi**
   - Cerchi l'ospite nel riquadro "Adesso" e compare la sua password con un QR: inquadrandolo entra senza scrivere nulla.
   - Al primo accesso il telefono chiede un selfie col costume ben visibile. Si può rimandare.
   - Se qualcuno ha problemi, la foto la scatti tu toccando il suo avatar.
   - **Gara dei costumi sì o no**: la decide il festeggiato. Nel riquadro degli arrivi (e in *⚙️ Altre opzioni*) c'è "👗 Gara dei costumi" → *Non la facciamo*: spariscono torneo outfit e premiazione, dopo gli arrivi si va alle squadre e la festa finisce con la classifica delle squadre. Si riaccende quando vuoi; se la spegni mentre sei nel torneo o nella premiazione, l'app passa da sola alla fase giusta. La foto del costume si chiede lo stesso (va sulla TV).
3. **Torneo outfit**
   - Ognuno, sul proprio telefono, sceglie tra coppie di foto a caso: chi viene scelto passa, chi viene scartato esce, fino al proprio campione. La propria foto non compare.
   - Se i rimasti sono dispari, uno a caso passa direttamente.
   - La classifica resta segreta fino alla premiazione. Vince chi ha la percentuale di duelli vinti più alta; a parità contano i tornei vinti.
4. **Squadre**: “🥁 Annuncia le squadre” e i telefoni si colorano.
5. **Minigiochi** (12, una squadra alla volta, a cronometro)
   - Per ogni sfida: *Mostra* (descrizione su TV e telefoni), poi per ogni squadra *▶ Via!* e *⏹ Stop*.
   - Ogni **Via** e ogni **Riprendi** comincia con un **3-2-1** su TV, telefoni e telecomando: il cronometro parte alla fine (durante il conto lo Stop non si può premere, c'è *Annulla*).
   - Il cronometro gira sul server: TV, regia e telefoni mostrano lo stesso tempo. Sulla TV, mentre una squadra gioca, ci sono il suo nome e il cronometro gigante.
   - **📱 Telecomando** (dal telefono della regia: entra con la parola segreta, poi *📱 Telecomando* in alto, oppure `/admin/telecomando`): un tasto enorme **▶ VIA** per la prossima squadra in ordine (Rossi, Blu, Verdi, Gialli; toccando un'altra squadra si sceglie chi parte) che diventa **⏹ STOP** col cronometro. Dopo lo Stop lo schermo si divide: sopra **⏯ Riprendi** (se lo Stop era per sbaglio il cronometro riparte da dove si era fermato, senza trombetta), sotto **▶ VIA** alla squadra dopo; finite le 4 squadre, sotto c'è il gioco dopo. Dopo uno Stop i tasti restano fermi 1,5 s, così un doppio tocco non fa partire nulla; lo schermo del telefono resta acceso. Il telecomando cambia schermata appena il server risponde, senza aspettare il tempo reale (che sui telefoni a volte tarda di parecchi secondi). Correzioni, giocatori e spareggi si fanno dalla regia sul PC.
   - *Annulla* ferma senza salvare; *↺ Rifai* cancella il tempo di una squadra, che può rigiocare.
   - Ogni gioco dà **punti per posizione**: 4 al tempo più basso, poi 3, 2, 1. Così un gioco andato malissimo costa al massimo qualche punto e si recupera. I punti arrivano quando tutte e 4 le squadre hanno giocato quel gioco.
   - **Tempo sbagliato?** In regia tocca ✏️ *Correggi* accanto alla squadra e scrivi il tempo giusto (anche a gioco finito, anche se il cronometro non era partito): punti e classifica cambiano subito su TV e telefoni.
   - **Squadre più o meno numerose**: nei giochi che fanno tutti uno dopo l'altro (segnati `perPerson` in [src/config/challenges.ts](src/config/challenges.ts)) il tempo si riporta a 4 giocatori (50 s in 5 → 40 s; 30 s in 3 → 40 s); il numero si fissa quando parte il cronometro. Negli altri il compito è uguale per tutti e i giocatori si danno solo il cambio: niente correzione.
   - **Chi arriva a giochi iniziati**: aggiungilo dall'elenco ospiti; nel riquadro dei minigiochi compare in giallo tra i "Senza squadra" e con un tocco sul colore entra in squadra. Le squadre si possono cambiare anche durante i giochi. Nei giochi a persona, accanto a ogni squadra c'è 👤 *giocano in 5* coi nomi dei giocatori: prima del *▶ Via!* si può cambiare con − / + (di base sono quanti ci sono in squadra). Dal *▶ Via!* il numero è fissato 🔒 per tutto quel gioco, anche a cronometro fermato: chi arriva dopo gioca dal gioco successivo.
   - La correzione si può **spegnere per un singolo gioco** (doppia conferma), per esempio se in quel gioco chi è in più sta fuori e giocano tutti nello stesso numero.
   - *⚙️ Altro → ⏭ Basta giochi* porta subito alla classifica finale se si fa tardi: i giochi non finiti non danno punti.
   - Il numero di giocatori "di riferimento" (4: tre squadre da 4 e una da 5) è `REFERENCE_PLAYERS` in [src/config/teams.ts](src/config/teams.ts).
6. **Classifica squadre**: vince chi ha **più punti**; il tempo totale non conta. La TV mostra la classifica dal 4° al 1°. A **pari punti** annuncia il **duello del bottle flip** (bottiglia al centro, 4 posizioni per parte, un flip riuscito la sposta verso gli avversari) e aspetta: in regia tocchi la squadra che ha vinto. Poi coriandoli coi colori della squadra vincitrice e le foto dei suoi giocatori.
7. **Premiazione outfit**: *Avanti* fa scorrere le slide, dal 3° al 1° con coriandoli.

La TV mostra sempre la fase in cui sei: per cambiare schermata basta passare alla fase giusta dalla barra in alto della regia.

**Suoni della TV**: sul PC della TV premi una volta **🔇 Attiva i suoni** (in alto a destra; i browser li permettono solo dopo un clic). Ogni animazione ha il suo suono: cambio di schermata, arrivi, squadre, **il 3-2-1-VIA registrato (`public/audio/via.m4a`, a ogni Via e a ogni Riprendi: i numeri sullo schermo cadono sui bip), il ticchettio della bomba (`public/audio/ticking.m4a`) mentre una squadra gioca e il suono di fine allo Stop (`public/audio/fine.m4a`)**, classifica e spareggio, premiazione. Sui telefoni niente suoni. Se ricarichi la pagina della TV, vanno riattivati.

## Contenuti

I minigiochi sono in [src/config/challenges.ts](src/config/challenges.ts) (titolo, emoji, regole lette su TV e telefoni, e il duello di spareggio); i colori delle squadre in [src/config/teams.ts](src/config/teams.ts).

**Video dei giochi**: l'originale (anche pesante) va in `video-originali/` (resta sul Mac, non va su GitHub). Si comprime con `sh scripts/comprimi-video.sh video-originali/04.mov percorso` → `public/video/percorso.mp4` (720p, senza audio, pochi MB) e nel gioco si scrive `video: "/video/percorso.mp4"`. La TV lo fa girare in loop, muto, accanto alle regole, finché resta la presentazione del gioco (sparisce quando parte un cronometro e a gioco finito). Il video dello spareggio è `DUEL.video` e compare nella schermata del duello.

## Sicurezza (quanto basta per una festa)

- Ogni ospite ha una password diversa ed entra solo con quella (il nome lo associa la regia); poi un cookie firmato (HMAC con `ADMIN_SECRET`) ricorda l'ospite.
- Stesso indirizzo e stesso database della festa di Daniele, ma nessuno entra con un accesso vecchio: il cookie degli ospiti contiene il nome della festa (uno di "ho-sbagliato-evento" qui non vale) e scade dopo 48 ore; le password sono casuali, non dipendono dal nome, e quelle della festa passata non vengono mai ridate (`PAST_EVENT_IDS` in [src/config/defaultEvent.ts](src/config/defaultEvent.ts)). Un omonimo non eredita nulla.
- Le regole di Firestore permettono al browser di leggere solo lo stato pubblico: evento, ospiti, minigiochi e notizie della TV.
- Password, foto e tornei sono leggibili solo dal server.
- Le foto passano da API che controllano chi chiede.

## Copia di ricordo

```bash
npm run backup                                  # questa festa
npm run backup -- --event=ho-sbagliato-evento   # la festa di Daniele
```

Legge soltanto (nel database non cambia nulla) e crea `backup/<festa>-<data>/` con le foto degli ospiti (`foto/`), tutti i dati (`dati.json`, senza password) e `ricordo.html`: podio e classifica degli outfit, classifica delle squadre coi tempi, squadre con le foto, tutti gli ospiti. La cartella `backup/` non va su GitHub: copiala dove vuoi (Drive, chiavetta…).

## Prove generali (database di prova, quello vero non si tocca)

Tre terminali, dalla cartella del progetto. Ferma prima `npm run dev:rete` se è acceso (usano la stessa porta).

```bash
npm run prova:db      # 1: database finto (serve Java). Si svuota quando lo chiudi
npm run prova:festa   # 2: crea la festa con 12 ospiti di prova (password demo1…demo12, già in squadra)
npm run prova         # 2: l'app su http://localhost:3000 e dai telefoni sullo stesso wifi
```

La regia si apre con il solito `ADMIN_SECRET`. `npm run prova:festa` si può rilanciare quando vuoi ripartire da zero.

## Provarla in locale (senza account)

Serve Node 20+ e Java (per l'emulatore di Firestore).

```bash
npm install
cp .env.example .env.local      # poi scommenta il blocco "emulatore" in fondo
npm run emulators                # terminale 1: Firestore finto su :8080 (UI su :4000)
npm run seed -- --demo   # terminale 2: crea la festa con ospiti di prova
npm run dev                      # terminale 2: http://localhost:3000
```

`--demo` crea 12 ospiti di prova già in squadra, con password `demo1`…`demo12`. Per entrare in regia scrivi il valore di `ADMIN_SECRET` come password.

Per provare foto e microfono da un telefono vero serve HTTPS: usa un deploy di anteprima su Vercel.

Test della logica: `npm test`.

## Metterla online

1. **Firebase** ([console.firebase.google.com](https://console.firebase.google.com)): crea un progetto (piano gratuito Spark) e poi **Firestore Database → Crea database** (regione `eur3`).
2. **Credenziali**:
   - *Impostazioni progetto → Le tue app → Web*: le variabili `NEXT_PUBLIC_FIREBASE_*`.
   - *Account di servizio → Genera nuova chiave privata*: le variabili `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`.
   - Scegli un `ADMIN_SECRET` lungo e strano.
3. **Regole di sicurezza**: `npx firebase deploy --only firestore:rules --project <id-progetto>`. Vanno ripubblicate ogni volta che cambia [firestore.rules](firestore.rules).
4. **Crea la festa nel database** con le credenziali reali in `.env.local`: `npm run seed`. Crea solo `events/macchina-del-tempo`: le altre feste nello stesso progetto restano com'erano.
5. **Vercel**: importa il repo, incolla le stesse variabili d'ambiente, Deploy.
6. La sera della festa entra in regia e apri la TV con il pulsante **📺 Apri schermo TV**: il link contiene la chiave che serve a mostrare le foto.

## Struttura

```
src/config/        squadre, minigiochi, evento di default
src/lib/           logica pura: ranking, outfit, participants, passwords + identity
src/lib/server/    accesso a Firestore dalle API (foto, torneo)
src/lib/client/    tempo reale, compressione delle foto
src/app/           pagine: / (ospiti), /admin, /screen
src/app/api/       login, me, photo, outfit, admin
src/components/    PhoneApp, AdminApp, ScreenApp e le loro parti (phone/, admin/, screen/)
scripts/seed.ts    crea/azzera un evento
firestore.rules    cosa può leggere il browser
```
