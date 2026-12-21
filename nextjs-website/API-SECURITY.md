# API Contatti e Revalidate: sicurezza e rilascio

Riferimento tecnico per `app/api/contact` e `app/api/revalidate`. Non modifica contenuti, impostazioni Netlify o variabili d'ambiente.

## 1. Form Contatti (`POST /api/contact`)

### Quando parte un'email vera
Servono **entrambe** le condizioni (`lib/contact/delivery-gate.ts`):

1. **Contesto di deploy = `production`.** Il valore arriva dalla variabile `CONTEXT` che Netlify imposta durante la build e viene scritto nel bundle del server (`next.config.ts` → `NETLIFY_BUILD_CONTEXT`). Non dipende dalla richiesta. Deploy preview, branch deploy, `netlify dev`, `next dev` e build locali non hanno `production` → nessun invio.
2. **Host della richiesta = `www.palazzogualbes.it`** (lo stesso host canonico del cancello SEO, `lib/seo-gate.ts`). Il dominio definitivo e l'alias pubblico `palazzogualbes.netlify.app` servono **lo stesso deploy di produzione**, quindi il contesto da solo non basta. Su Netlify l'host è la chiave con cui il CDN sceglie sito e deploy: con Host `www.palazzogualbes.it` una richiesta arriva solo al deploy pubblicato del sito a cui il dominio è collegato. L'alias `.netlify.app`, i permalink `<deploy-id>--palazzogualbes.netlify.app`, `main--…` e `deploy-preview-N--…` hanno host diversi.

In tutti gli altri casi la risposta è **503 `delivery_disabled`**. Il form mostra il messaggio d'errore esistente ("scrivici a info@palazzogualbes.it"), mai una finta conferma. Finché il dominio non è attivo il form **non invia nulla da nessuna parte**: è voluto.

### Controlli, in ordine
| Controllo | Esito se fallisce |
|---|---|
| Metodo ≠ POST | 405, `Allow: POST` |
| `Origin` assente o diverso dall'host, `Sec-Fetch-Site` ≠ `same-origin` | 403 `cross_origin` |
| `Content-Type` ≠ `application/json` | 415 |
| Corpo > 16 KB (sia `Content-Length` dichiarato sia byte reali dello stream), **prima** del parsing JSON | 413 |
| JSON non valido, non-oggetto, chiavi non previste, tipi sbagliati, lunghezze oltre i limiti, email/telefono non validi, ospiti non interi 1–20, consenso ≠ `true`, date non di calendario / nel passato / oltre 3 anni / partenza non successiva all'arrivo / oltre 365 notti, `lang` ≠ it/en | 400 `invalid` + `fields` (il form evidenzia i campi) |
| Campo trappola compilato, tempo di compilazione non numerico/non finito/oltre 30 giorni | 400 `invalid` (nessuna finta conferma) |
| Compilazione in meno di 1,5 s | 400 `too_fast` |
| Limite locale (5 / 10 min per IP, per istanza) | 429 + `Retry-After` |
| Cancello di invio (sopra) | 503 `delivery_disabled` |
| SMTP non configurato, porta diversa da 465/587, destinatario non valido | 503 `not_configured` |
| Errore SMTP / destinatario non accettato / qualche rifiuto | 502 `send_failed` |
| SMTP oltre 25 s | 504 `send_timeout` |
| Server SMTP ha **accettato** `CONTACT_TO` (o `SMTP_USER`) e `rejected` è vuoto | 200 `{ ok: true }` |

Ogni risposta ha `Cache-Control: no-store`. SMTP: 465 con TLS implicito oppure 587 con STARTTLS obbligatorio (`requireTLS`), TLS ≥ 1.2, certificato verificato. Nei log finiscono solo codici d'errore, mai dati del visitatore o credenziali.

Variabili lette (nessuna modificata da questo lavoro): `SMTP_USER`, `SMTP_PASS` (segreta), facoltative `SMTP_HOST` (default `smtps.aruba.it`), `SMTP_PORT` (default 465), `CONTACT_TO` (default `SMTP_USER`).

### Limite di richieste distribuito (Netlify)
- `netlify/edge-functions/contact-rate-limit.ts`: **5 richieste / 180 s per IP + dominio** su `/api/contact`.
- `netlify/edge-functions/revalidate-rate-limit.ts`: **60 / 60 s per IP + dominio** su `/api/revalidate` (contatore separato).

È il rate limiting "code-based" documentato da Netlify (tutti i piani; il piano Pro ammette fino a 5 regole per progetto, qui se ne usano 2), senza servizi esterni. Le route API di Next girano dentro la funzione generata dall'adapter, a cui non si può aggiungere un `config`, e le regole di funzione non si possono dichiarare in `netlify.toml`. Per questo la regola sta in una edge function dedicata con lo stesso `path`: non tocca la richiesta (restituisce `undefined`) e Netlify prosegue verso la route di Next. Le edge function girano prima di redirect e funzioni, quindi la regola intercetta anche le richieste che non arrivano mai a Next. Oltre la soglia Netlify risponde 429.

**Propagazione:** Netlify conta le richieste fuori dal percorso della risposta e può impiegare **fino a ~10 s** a iniziare a bloccare. Nel frattempo vale il limite locale di riserva, che però è per singola istanza e non globale.

**Verifica dopo ogni deploy:** nel log del deploy, fase *post-processing*, devono comparire le due regole valide. Una regola non valida non fa fallire il deploy. Le regole viaggiano con il codice: valgono per ogni deploy (preview incluse) e ogni dominio ha il proprio conteggio.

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

**Preview vs produzione:** il webhook va configurato in Sanity **solo** verso l'URL di produzione (oggi `https://palazzogualbes.netlify.app/api/revalidate`, dopo l'attivazione `https://www.palazzogualbes.it/api/revalidate`). Le preview leggono lo stesso dataset e non hanno bisogno di webhook. La firma non contiene un limite di tempo (la libreria non lo prevede): un replay potrebbe solo forzare un'invalidazione, è innocuo ed è limitato dalla regola di rate limit.

## 3. Comandi
```
npm ci
npm run lint
npm run typecheck   # dopo `npx next typegen` (o una build/dev) per i tipi PageProps/LayoutProps
npm test            # node --test + tsx: SMTP simulato, cancello di invio, rate limit, firma Sanity, cancello SEO
```
