# 🎉 Ho sbagliato evento

Web app per la festa di compleanno: torneo del miglior outfit, sfide fisiche a squadre con classifica in tempo reale e caccia al tesoro con gli indizi sul telefono.

- **Telefono** (`/`, l'indirizzo del sito): ogni ospite entra con la sua password, si fa un selfie col costume, vota gli outfit, vede la sua squadra, le sfide e gli indizi della caccia.
- **Regia** (`/admin`): il riquadro "Adesso" guida fase per fase (arrivi → torneo outfit → squadre → sfide → vantaggio → caccia → tesoro → premiazione), più l'elenco ospiti con squadre e credenziali. La TV segue da sola la fase in corso.
- **TV** (`/screen`, da aprire con il link della regia): QR e foto degli arrivi, squadre, grafico dei punti in diretta, avanzamento della caccia, premiazione.
- **Prepara** (`/admin/prepara`) e **Foglietti** (`/admin/foglietti`): guida per nascondere i foglietti stanza per stanza, stato di foto zoom e vocali, stampa dei foglietti con codice.

Stack: Next.js 16 + Tailwind, Firebase Firestore (tempo reale), deploy su Vercel. Tutto nel piano gratuito: le foto degli ospiti stanno in Firestore già compresse, senza Firebase Storage.

## La serata

1. **Prima della festa**
   - In regia, *Ospiti → Aggiungi ospiti*: incolla i nomi, uno per riga. Le password (es. `gatto42`) vengono generate da sole.
   - Assegna le squadre toccando i pallini R/B/V/G, oppure usa “🎲 Metti in squadra chi manca”.
   - Chi fa solo il torneo outfit, o va via prima: tocca 📣 **Fuori dalle squadre**. Non blocca l'annuncio, "Metti in squadra" non lo rimette dentro e sul telefono vede "Stasera fai il tifo!". Resta nel torneo outfit. Da quel momento la sua squadra conta un giocatore in meno: le sfide già cronometrate restano com'erano, e a caccia in corso la soglia delle freccette si ricalcola (se non le hanno ancora superate). Per farlo rientrare basta toccare il colore di una squadra.
   - In *Prepara la caccia*:
     - controlla che ci siano le 4 foto zoom e i 4 vocali (file in `assets/`, o foto scattate da lì);
     - stampa i foglietti;
     - nascondili seguendo la guida per stanza, spuntando quelli fatti.
2. **Arrivi**
   - Cerchi l'ospite nel riquadro "Adesso" e compare la sua password con un QR: inquadrandolo entra senza scrivere nulla.
   - Al primo accesso il telefono chiede un selfie col costume ben visibile. Si può rimandare.
   - Se qualcuno ha problemi, la foto la scatti tu toccando il suo avatar.
3. **Torneo outfit**
   - Ognuno, sul proprio telefono, sceglie tra coppie di foto a caso: chi viene scelto passa, chi viene scartato esce, fino al proprio campione. La propria foto non compare.
   - Se i rimasti sono dispari, uno a caso passa direttamente.
   - La classifica resta segreta fino alla premiazione. Vince chi ha la percentuale di duelli vinti più alta; a parità contano i tornei vinti.
4. **Squadre**: “🥁 Annuncia le squadre” e i telefoni si colorano.
5. **Sfide** (una squadra alla volta, a cronometro)
   - Per ogni sfida: *Mostra* (descrizione su TV e telefoni), poi per ogni squadra *▶ Via!* e *⏹ Stop*.
   - Il cronometro gira sul server: TV, regia e telefoni mostrano lo stesso tempo. Sulla TV, mentre una squadra gioca, ci sono il suo nome e il cronometro gigante.
   - *Annulla* ferma senza salvare; *↺ Rifai* cancella il tempo di una squadra, che può rigiocare.
   - Ogni sfida dà **punti per posizione**: 4 al tempo più basso, poi 3, 2, 1. Così una sfida andata malissimo costa al massimo qualche punto e si recupera.
   - **Squadra più numerosa** (es. 21 ospiti: una squadra da 6): nelle sfide che si giocano uno dopo l'altro (🥄 cucchiaio, 🏓 pallina nei bicchieri) il tempo viene riportato a 5 persone (60 s in 6 → 50 s); il numero di giocatori si fissa quando parte il cronometro. Penna e torre non si correggono.
   - Vince chi ha **più punti**; a parità di punti, il **tempo totale** più basso. Durante le sfide i punti arrivano quando tutte e 4 le squadre hanno giocato quella sfida.
   - Sulla TV, se alla fine due squadre hanno gli stessi punti, la classifica le svela con un po' di suspense (🥁) prima di mostrare chi passa col tempo.
   - “± Correzioni del tempo” (±5 s) serve per sistemare errori.
6. **Vantaggio**
   - È la soglia delle freccette nella caccia, in base alla classifica delle sfide: **30 / 40 / 50 / 60** dal 1° al 4°. Una squadra da 6 tira una freccetta in più, quindi la sua soglia sale in proporzione (40 → 48). Con 5–6 tiri (uno a testa) un dilettante fa circa 35–55 punti: la prima passa quasi sempre, l'ultima probabilmente ritira un giro.
   - La TV mostra la classifica finale con le soglie. Se due squadre hanno stessi punti e stesso tempo va risolta la parità prima di partire.
7. **Caccia**
   - “Avvia la caccia”. Ogni squadra vede il suo indizio.
   - Trovato il foglietto, scrive il codice e lo step successivo si sblocca da solo. Un codice di un'altra squadra o di una tappa successiva viene riconosciuto.
   - Le freccette le sblocchi tu (“🎯 Freccette superate”): ognuno tira una freccetta, se la somma non arriva alla soglia (40 su 40 basta) la squadra ritira un giro.
   - Nel quiz la risposta si scrive (o si sceglie tra le opzioni): se è sbagliata tutta la squadra aspetta 60 secondi prima di riprovare.
   - Dopo un codice sbagliato la squadra aspetta 10 secondi, poi 20, 30… fino a 60, finché non indovina un codice. I codici di altre squadre o già usati non fanno aspettare.
   - In regia vedi per ogni squadra la tappa, da quanto è ferma sulla tappa (la scheda passa piano dal verde al rosso in 15 minuti, e segna quante tappe è dietro alla prima), i tentativi, la soglia delle freccette, e puoi inviare un aiuto. In “Emergenza” puoi sbloccare a mano se un foglietto si perde.
8. **Tesoro**: quando una squadra arriva al tesoro premi “🏆 Hanno trovato il tesoro!”.
9. **Premiazione outfit**: *Avanti* fa scorrere le slide, dal 3° al 1° con coriandoli.

La TV mostra sempre la fase in cui sei: per cambiare schermata basta passare alla fase giusta dalla barra in alto della regia.

**Suoni della TV**: sul PC della TV premi una volta **🔇 Attiva i suoni** (in alto a destra; i browser li permettono solo dopo un clic). Ogni animazione ha il suo suono leggero: cambio di schermata, arrivi, squadre, cronometro, tempi, classifica e spareggio, notizie della caccia, tesoro e premiazione. Sui telefoni niente suoni. Se ricarichi la pagina della TV, vanno riattivati.

## Contenuti della caccia

Foto e audio della caccia vanno in [assets/](assets/README.md) (non in `public/`). Indizi, nascondigli e quiz sono in [src/config/hunt.ts](src/config/hunt.ts) (solo lato server: non arrivano mai nel codice dei telefoni).

Ogni squadra ha 8 tappe con le stesse modalità (indovinello, foto zoom, vocale al contrario, messaggio dal tastierino del vecchio cellulare, parola nascosta "Hide and seek", quiz di logica a risposta aperta, rebus finale comune) più le freccette, che cadono alle tappe 1, 3, 5 e 7 a seconda della squadra. I foglietti sono 5 per squadra: il quiz non ne ha, la risposta giusta sblocca subito la tappa dopo.

Le tappe ancora da scrivere sono segnate "⏳ DA DECIDERE": anteprima e pagina *Prepara* le elencano, e la caccia non parte finché ne resta una.

Le stanze (`zona`) servono alla guida per nascondere i foglietti: correggile se la casa è diversa.

Le sfide della fase 1 sono in [src/config/challenges.ts](src/config/challenges.ts); i colori delle squadre in [src/config/teams.ts](src/config/teams.ts).

## Sicurezza (quanto basta per una festa)

- Ogni ospite ha una password diversa ed entra solo con quella (il nome lo associa la regia); poi un cookie firmato (HMAC con `ADMIN_SECRET`) ricorda l'ospite.
- Le regole di Firestore permettono al browser di leggere solo lo stato pubblico: evento, ospiti, sfide, avanzamento della caccia e notizie della TV.
- Password, foto, tornei, codici e media sono leggibili solo dal server.
- Foto e media della caccia passano da API che controllano chi chiede. Una squadra vede solo i propri indizi già sbloccati; l'audio originale solo con l'aiuto.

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
4. **Crea la festa nel database** con le credenziali reali in `.env.local`: `npm run seed`. Il seed genera anche i codici dei foglietti.
5. **Vercel**: importa il repo, incolla le stesse variabili d'ambiente, Deploy.
6. La sera della festa entra in regia e apri la TV con il pulsante **📺 Apri schermo TV**: il link contiene la chiave che serve a mostrare le foto.

## Struttura

```
src/config/        squadre, sfide, contenuti della caccia (server), evento di default
src/lib/           logica pura: ranking, advantage, codes, hunt, outfit, passwords + identity
src/lib/server/    accesso a Firestore dalle API (foto, caccia, torneo)
src/lib/client/    tempo reale, compressione delle foto
src/app/           pagine: / (ospiti), /admin, /admin/prepara, /admin/foglietti, /screen
src/app/api/       login, me, photo, outfit, hunt, admin
src/components/    PhoneApp, AdminApp, ScreenApp e le loro parti (phone/, admin/, screen/, hunt/)
assets/           foto e audio della caccia (privati)
scripts/seed.ts    crea/azzera un evento
firestore.rules    cosa può leggere il browser
```
