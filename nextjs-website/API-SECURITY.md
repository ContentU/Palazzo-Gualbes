# API Contatti e Revalidate: sicurezza e rilascio

Riferimento tecnico per `app/api/contact` e `app/api/revalidate`. Non modifica contenuti, impostazioni Netlify o variabili d'ambiente.

## 1. Form Contatti (`POST /api/contact`)

### Quando parte un'email vera
Servono **entrambe** le condizioni (`lib/contact/delivery-gate.ts`):

1. **Contesto di deploy = `production`.** Il valore arriva dalla variabile `CONTEXT` che Netlify imposta durante la build e viene scritto nel bundle del server (`next.config.ts` → `NETLIFY_BUILD_CONTEXT`). Non dipende dalla richiesta. Deploy preview, branch deploy, `netlify dev`, `next dev` e build locali non hanno `production` → nessun invio.
2. **Host della richiesta esattamente `www.palazzogualbes.it`** (`isCanonicalHost` in `lib/seo-gate.ts`, usata anche dal cancello SEO): maiuscole indifferenti, al massimo `:443`; nessun'altra porta, nessun suffisso/prefisso (`www.palazzogualbes.it.evil.com`, `x.www.palazzogualbes.it`), nessun punto finale, nessun elenco. Si legge solo `Host`, mai `X-Forwarded-Host` o altri header impostabili dal client. Il dominio definitivo e l'alias pubblico `palazzogualbes.netlify.app` servono **lo stesso deploy di produzione**, quindi il contesto da solo non basta. Su Netlify l'host è la chiave con cui il CDN sceglie sito e deploy: con Host `www.palazzogualbes.it` una richiesta arriva solo al deploy pubblicato del sito a cui il dominio è collegato. L'alias `.netlify.app`, i permalink `<deploy-id>--palazzogualbes.netlify.app`, `main--…` e `deploy-preview-N--…` hanno host diversi.

In tutti gli altri casi la risposta è **503 `delivery_disabled`**. Il form mostra il messaggio d'errore esistente ("scrivici a info@palazzogualbes.it"), mai una finta conferma. Finché il dominio non è attivo il form **non invia nulla da nessuna parte**: è voluto.

### Controlli, in ordine
| Controllo | Esito se fallisce |
|---|---|
| Metodo ≠ POST | 405, `Allow: POST` |
| `Origin` assente o diverso dall'host, `Sec-Fetch-Site` ≠ `same-origin` (difesa in profondità, vedi sotto) | 403 `cross_origin` |
| `Content-Type` ≠ `application/json` | 415 |
| Corpo > 16 KB (sia `Content-Length` dichiarato sia byte reali dello stream), **prima** del parsing JSON | 413 |
| JSON non valido, non-oggetto, chiavi non previste, tipi sbagliati, lunghezze oltre i limiti, email/telefono non validi, ospiti non interi 1–20, consenso ≠ `true`, date non di calendario / nel passato / oltre 3 anni / partenza non successiva all'arrivo / oltre 365 notti, `lang` ≠ it/en | 400 `invalid` + `fields` (il form evidenzia i campi) |
| Campo trappola compilato, tempo di compilazione non numerico/non finito/oltre 30 giorni | 400 `invalid` (nessuna finta conferma) |
| Compilazione in meno di 1,5 s | 400 `too_fast` |
| Limite locale (5 / 10 min per IP, per istanza) | 429 + `Retry-After` |
| Cancello di invio (sopra) | 503 `delivery_disabled` |
| SMTP non configurato, porta diversa da 465/587, destinatario non valido | 503 `not_configured` |
| Rifiuto **certo**: risposta SMTP 4xx/5xx, autenticazione, TLS, DNS, busta, connessione mai stabilita; oppure destinatario non accettato / qualche rifiuto | 502 `send_failed` |
| Esito **incerto**: oltre 25 s, socket chiuso o timeout dopo la connessione, errore sconosciuto | 504 `send_uncertain` |
| Server SMTP ha **accettato** `CONTACT_TO` (o `SMTP_USER`) e `rejected` è vuoto | 200 `{ ok: true }` |

**Esito incerto (504 `send_uncertain`).** Allo scadere dei 25 s la route annulla l'invio con un `AbortSignal` (nodemailer 10 chiude la connessione SMTP; verificato con un server TCP locale): l'invio non continua in background dopo la risposta. Però se il server Aruba aveva già ricevuto il messaggio completo, annullare non lo ritira: l'email **potrebbe essere partita**. Per questo la risposta non dice "non inviato". Il form mostra un messaggio dedicato IT/EN ("la richiesta potrebbe esserci arrivata comunque, non inviarla di nuovo, scrivici a info@…"), anche quando la rete si interrompe durante la richiesta o il gateway risponde 504. Il server non ritenta mai da solo, quindi non crea duplicati; un eventuale duplicato può nascere solo se il visitatore reinvia nonostante l'avviso. Il limite delle funzioni sincrone Netlify è 60 s, quindi i 25 s scadono sempre prima.

**Difesa in profondità, non autenticazione.** `Origin`/`Sec-Fetch-Site`, campo trappola e tempo di compilazione bloccano l'invio da pagine di altri siti e i bot ingenui, ma chiunque fuori dal browser può impostarli a piacere: non identificano chi invia. Le protezioni effettive contro l'abuso sono il limite distribuito Netlify, il limite locale di riserva e il cancello di invio.

Ogni risposta ha `Cache-Control: no-store`. SMTP: 465 con TLS implicito oppure 587 con STARTTLS obbligatorio (`requireTLS`), TLS ≥ 1.2, certificato verificato. Nei log finiscono solo codici d'errore, mai dati del visitatore o credenziali.

Variabili lette (nessuna modificata da questo lavoro): `SMTP_USER`, `SMTP_PASS` (segreta), facoltative `SMTP_HOST` (default `smtps.aruba.it`), `SMTP_PORT` (default 465), `CONTACT_TO` (default `SMTP_USER`).

### Limite di richieste distribuito (Netlify)
- `netlify/edge-functions/contact-rate-limit.ts`: **5 richieste / 180 s per IP + dominio** su `/api/contact`.
- `netlify/edge-functions/revalidate-rate-limit.ts`: **60 / 60 s per IP + dominio** su `/api/revalidate` (contatore separato).

È il rate limiting "code-based" documentato da Netlify (tutti i piani; il piano Pro ammette fino a 5 regole per progetto, qui se ne usano 2), senza servizi esterni. Le route API di Next girano dentro la funzione generata dall'adapter, a cui non si può aggiungere un `config`, e le regole di funzione non si possono dichiarare in `netlify.toml`. Per questo la regola sta in una edge function dedicata con lo stesso `path`: non tocca la richiesta (restituisce `undefined`) e Netlify prosegue verso la route di Next. Le edge function girano prima di redirect e funzioni, quindi la regola intercetta anche le richieste che non arrivano mai a Next. Oltre la soglia Netlify risponde 429.

**Propagazione:** Netlify conta le richieste fuori dal percorso della risposta e può impiegare **fino a ~10 s** a iniziare a bloccare. Nel frattempo vale il limite locale di riserva, che però è per singola istanza e non globale.

**Verifica dopo ogni deploy:** nel log del deploy, fase *post-processing*, devono comparire le due regole valide. Una regola non valida non fa fallire il deploy. Le regole viaggiano con il codice: valgono per ogni deploy (preview incluse) e ogni dominio ha il proprio conteggio.

Verificato il 21/12/2026 sulla Deploy Preview #4 (commit `f9f7150`), solo con richieste GET (405, nessuna email, nessuna invalidazione): `/api/contact` → 7 risposte 405 poi 429; `/api/revalidate` ancora 405 subito dopo (contatore separato) e 429 dalla 63ª richiesta. La risposta 429 è generata dalla piattaforma Netlify (corpo vuoto) e non passa dalla route, quindi non porta i nostri header.

### Test sicuro una volta attivo il dominio definitivo
1. Prima di collegare il dominio: sull'alias `.netlify.app` e sulle preview l'invio deve rispondere 503 `delivery_disabled` (già verificato dai test automatici; nessuna email).
2. Dopo il rilascio approvato e con DNS/HTTPS attivi su `www.palazzogualbes.it`: **una sola** richiesta dal form reale, con un indirizzo del proprietario e un testo "TEST", poi verificare che arrivi su `info@palazzogualbes.it` e che la risposta di sistema "Rispondi" vada all'indirizzo del mittente.
3. Se invece arriva 503 `delivery_disabled` sul dominio definitivo, il cancello è chiuso (per esempio un host diverso da quello atteso). È un errore visibile, non una finta conferma: correggere prima di aprire le prenotazioni.
4. Non fare test di carico sul form di produzione: le protezioni anti-abuso sono coperte dai test automatici (`npm test`) con SMTP simulato.

## 2. Webhook Sanity (`POST /api/revalidate`)
- Senza `SANITY_REVALIDATE_SECRET` → **503**, nessuna invalidazione (chiuso).
- Firma `sanity-webhook-signature` verificata con `parseBody` di `next-sanity/webhook` (HMAC-SHA256 di `@sanity/webhook`) sul corpo esatto, **prima** di interpretare il JSON. Firma assente/errata o corpo alterato → 401.
- `Content-Type` JSON obbligatorio (415), corpo ≤ 1 MB (413), JSON non valido / non-oggetto / `_type` mancante → 400.
- `_type` deve essere uno dei tag in `lib/cache-tags.ts`, gli stessi usati da `lib/content.ts` (garantito da TypeScript e da un test). Un tipo sconosciuto (es. asset immagine) → 200 `{ revalidated: null, ignored: true }`, senza invalidazioni e senza far ritentare Sanity.
- Valido → `revalidateTag(_type, { expire: 0 })`, come prima. Resta l'attesa di 3 s di `parseBody` per la consistenza dei dati Sanity.
- Ogni risposta ha `Cache-Control: no-store`, 405 con `Allow: POST`.

### Solo produzione
Il webhook invalida solo se il contesto di deploy (fissato in build, come per il form) è `production` → altrimenti **403 `not_production`**. Non serve il dominio canonico: oggi il webhook di Sanity punta all'alias di staging `https://palazzogualbes.netlify.app/api/revalidate`, che è il deploy di produzione, e continua a funzionare; dopo l'attivazione del dominio va aggiornato a `https://www.palazzogualbes.it/api/revalidate`. Deploy preview e branch deploy non invalidano mai: leggono lo stesso dataset e non hanno bisogno di webhook.

### Replay
`@sanity/webhook` 4.0.4 (installato con next-sanity 13.3.4) firma `t.<corpo>` con HMAC-SHA256, dove `t` è l'istante di firma in millisecondi, ma **non controlla quanto sia vecchio `t`**: da sola, una richiesta firmata intercettata resterebbe valida per sempre. Il confronto della firma è un confronto di stringhe normale, non a tempo costante. Con un segreto robusto e la rete di mezzo il rischio pratico è basso, ma va considerato.

Mitigazione: la firma è accettata solo se `t` non è più vecchio di **10 minuti** e non è più di 2 minuti nel futuro; fuori finestra → **401 `signature_expired`**. Sanity tratta i 4xx come non consegnabili, quindi non ritenta. Sanity ritenta 2 volte a 30 s di distanza, con 30 s di timeout per tentativo (circa 2 minuti in tutto): i ritentativi legittimi restano dentro la finestra anche se riusano la firma originale. `t` è coperto dall'HMAC, quindi non si può "ringiovanire" una firma vecchia (testato).

**Rischio residuo, non nullo:** entro i 10 minuti una richiesta catturata può essere ripetuta. L'effetto è limitato a un `revalidateTag` di un tipo già in elenco: nessun dato viene modificato, ma le pagine di quel tipo vanno rigenerate, con più chiamate a Sanity. La regola di rate limit (60/min per IP) ne frena la ripetizione. La deduplicazione completa con l'header `idempotency-key` di Sanity richiederebbe uno stato condiviso fra istanze, per esempio Netlify Blobs. Non è stata aggiunta per restare nell'ambito; si può valutare se serve.

## 3. Comandi
```
npm ci
npm run lint
npm run typecheck   # dopo `npx next typegen` (o una build/dev) per i tipi PageProps/LayoutProps
npm test            # node --test + tsx: SMTP simulato, cancello di invio, rate limit, firma Sanity, cancello SEO
```

## 4. Variabili d'ambiente: passi manuali per il proprietario
Questo lavoro non legge, stampa, ruota né modifica valori o impostazioni. Sono due attività separate.

### A. `SMTP_PASS`: valore solo in produzione
Oggi è segreta con scope Functions, ma ha un valore anche fuori dalla produzione (`netlify dev` lo inietta in locale). Il codice non invia comunque fuori da produzione + dominio canonico; restringerla riduce l'esposizione.
1. Netlify → *Project configuration → Environment variables* → `SMTP_PASS` → *Options → Edit*.
2. Lascia lo scope **Functions** e il valore **Production** invariati: non riscriverlo, così la produzione non si interrompe.
3. Rimuovi i valori di **Deploy Previews**, **Branch deploys**, **Preview server** e **Local development** (o ogni valore "per tutti i contesti" diverso da Production). Se la UI permette solo "stesso valore per tutti i contesti", passa prima a "valori diversi per contesto" e reinserisci il valore solo in Production dalla casella Aruba.
4. Salva. Le variabili valgono dal deploy successivo: le preview già pubblicate tengono il vecchio valore finché non vengono ricostruite o scadono.
5. Facoltativo, consigliato se il valore è stato in contesti non di produzione: cambia la password della casella su Aruba, poi aggiorna subito il valore **Production** e avvia un nuovo deploy di produzione. Fra il cambio su Aruba e il deploy il form risponde 502, senza false conferme. Oggi il form non invia comunque, perché il dominio non è attivo.

### B. `SANITY_REVALIDATE_SECRET`: secret, solo Functions, rotazione coordinata
Oggi non è segreta e ha scope ampi (Builds, Post processing…). Un secret non può avere lo scope Post processing, e il flag secret non si può più togliere.
1. Genera un nuovo segreto casuale lungo, almeno 32 byte, fuori dal repository.
2. Netlify → `SANITY_REVALIDATE_SECRET` → *Edit*: scope **solo Functions**, valore **Production** = nuovo segreto, spunta **Contains secret values**. Togli i valori degli altri contesti: la route risponde comunque 403 fuori produzione.
3. Avvia un nuovo deploy di produzione, oppure fallo coincidere con il rilascio approvato. Il valore vale solo dal deploy successivo.
4. **Subito dopo** che il deploy è pubblicato: Sanity → *API → Webhooks* → webhook di revalidate → *Edit* → incolla il nuovo segreto. Fra il passo 3 e il passo 4 le pubblicazioni ricevono 401 e non aggiornano la cache. Sanity non ritenta i 4xx: dopo il passo 4, ripubblica un documento qualsiasi, oppure attendi la scadenza naturale della cache.
5. Verifica: pubblica un piccolo cambiamento in Sanity e controlla nel log consegne del webhook una risposta 200 `{"revalidated":"…"}`.
Non mettere il segreto nel repository: la scansione dei secret di Netlify fallirebbe la build.
