# Integra sub3 nella tua app

Una guida passo passo per sviluppatori. Se il codice lo scrive un agente di programmazione, fai tu il passaggio 1 e
poi passagli la frase che la dashboard mostra per il tuo prodotto:

> Integra sub3 in questa app per il mio prodotto acme/app, seguendo https://sub3.dev/llms.txt.

[llms.txt](https://sub3.dev/llms.txt) è questa integrazione in un unico file, pensato per gli agenti. Il contratto
e l’API su cui entrambi si basano sono fissati nella [specifica](https://sub3.dev/spec).

## Cosa realizzerai

I tuoi utenti accedono con un wallet crypto e ti pagano in USDC su Arc, da un wallet sul telefono (inquadrando un
codice QR) o da un wallet del browser. Ogni pagamento si divide on-chain: il prezzo meno la commissione di sub3
(1% + 0,05 USD) arriva direttamente nel tuo wallet nella stessa transazione, e sub3 non detiene mai fondi. La
tua app apre due pagine ospitate, `/login` e `/checkout`, e il tuo server chiede a un’API pubblica cosa può usare
ogni utente. Non servono account, chiavi API, SDK o webhook.

Un prodotto, come `acme/app`, può vendere tre tipi di articoli:

| Tipo                     | Come funziona                                                                                                                                                                                   |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Piano**                | Un abbonamento mensile con un livello. 12 mesi costano come 10. Un utente ha un solo piano per prodotto: un livello superiore è un upgrade che parte subito; uno inferiore aspetta la scadenza. |
| **A vita**               | Si acquista una volta e resta per sempre.                                                                                                                                                       |
| **Pacchetto di crediti** | Si acquista tutte le volte che si vuole. Ogni pagamento è una ricevuta; il tuo server aggiunge i crediti a un saldo che gestisce lui.                                                           |

**Prima la sandbox.** Sviluppa e testa tutto sulla [sandbox](%SANDBOX_SITE%): funziona su Arc Testnet con USDC di
test gratuiti da https://faucet.circle.com, e lì niente tocca denaro reale. Quando tutto funziona dall’inizio alla
fine, crei lo stesso identificativo e lo stesso prodotto su [sub3.dev](%PRODUCTION_SITE%) e cambi un’impostazione
(passaggio 7). Negli esempi quell’impostazione è `SUB3_ENVIRONMENT`: `sandbox` (il valore predefinito) usa
`%SANDBOX_SITE%`, `production` usa `%PRODUCTION_SITE%`; ciascuno è l’URL di base sia delle pagine ospitate sia
dell’API. Gli URL nei passaggi qui sotto sono quelli di produzione; sulla sandbox iniziano invece con
`%SANDBOX_SITE%`.

## 1. Crea l’identificativo e il prodotto nella dashboard

Fallo tu, con il tuo wallet, anche se il codice lo scrive un agente di programmazione: identificativo e prodotto
decidono dove vanno i soldi e chi li controlla. Un agente non ha mai bisogno del tuo wallet né della sua chiave.

1. Apri la [dashboard della sandbox](%SANDBOX_SITE%/dashboard) e collega il wallet. Prendi USDC di test gratuiti
   su https://faucet.circle.com: servono per la quota di registrazione e per le commissioni di rete, che Arc
   addebita in USDC.
2. Scegli **Registra un profilo venditore**: il tuo identificativo (`@acme`), il tuo sito web e l’indirizzo che
   riceve i pagamenti.
3. Crea un prodotto (`acme/app`) e aggiungi i suoi piani, articoli a vita e pacchetti di crediti.

L’identificativo è il tuo nome permanente su sub3; costa 20 USD una sola volta ed è di proprietà del tuo wallet.
I prodotti stanno al suo interno e i loro articoli sono ciò che gli utenti acquistano. La pagina del prodotto
nella dashboard mostra la frase per il tuo agente di programmazione.

Da sapere prima di scegliere i nomi:

- Gli identificativi e le chiavi di prodotti e articoli sono **permanenti**. Nomi, prezzi, sito web e indirizzo di
  incasso si possono cambiare.
- I prezzi sono in dollari, almeno 0,10 USD. Il prezzo di un piano è mensile.
- Un prodotto ha al massimo 32 articoli. Gli articoli si disattivano, non si eliminano mai, e un articolo
  disattivato mantiene ciò che le persone hanno già acquistato.
- Gli identificativi si registrano separatamente sulla sandbox e in produzione. Registra presto il tuo su
  [sub3.dev](%PRODUCTION_SITE%/dashboard) per assicurarti il nome.

<details>
<summary>Avanzato: automatizza la configurazione da riga di comando</summary>

Se vuoi automatizzare la configurazione con uno script, la CLI facoltativa fa le stesse cose dal tuo terminale. È
un unico file che richiede Node 22+ e `viem`, e firma con la chiave del tuo wallet: eseguila tu e non dare mai la
chiave a un agente.

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Ogni comando si limita a simulare e a mostrare cosa farebbe; aggiungi `--send` per inviare davvero. La procedura
completa è in [create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Mostra il tuo logo

Le pagine di accesso e di pagamento mostrano all’utente con chi ha a che fare. Per mettere lì il tuo logo, servi
questo file dal sito che le apre, in `/.well-known/sub3.json`:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Ogni tuo sito che apre le pagine ospitate e serve questo file mostra lì il proprio logo. Non deve essere per
  forza il sito web del tuo profilo venditore: un identificativo può avere quanti siti di prodotto vuoi, ognuno con
  il proprio file.
- Sul sito web del tuo profilo venditore (l’URL che hai registrato), la pagina di pagamento mostra anche `@acme`
  con un ✓ di verifica; la scheda **Verifica del dominio** della dashboard ne mostra lo stato.
- `logo` è un percorso sullo stesso host, oppure un URL `https://` su qualsiasi host (un CDN, il tuo sito
  principale): PNG, JPEG, WebP o SVG, di massimo 256 KB. Il sito deve essere in HTTPS, quindi pubblicalo prima di
  verificare. sub3 conserva in cache il risultato per 10 minuti.
- **Non cambiare mai il sito web del tuo profilo venditore per far funzionare un sito di prodotto.** È la tua
  identità nella pagina di pagamento per ogni app che vendi con quell’identificativo.

L’esempio Node serve il file da [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs).

## 3. Aggiungi l’accesso

Copia [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) nel tuo frontend. La sua `openSub3`
porta l’utente su una pagina ospitata, che lo riporta alla tua pagina con il risultato; `readSub3Result()` lo
legge. Con `redirect: false` apre invece la pagina in un popup e si risolve con il risultato; in quel caso
chiamala da un clic, altrimenti il browser blocca il popup.

Da [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

L’utente collega un wallet e firma un messaggio, senza alcun costo. Il risultato è `{ address, token, expiresAt }`.
L’utente torna alla tua pagina e `readSub3Result()` legge il risultato dall’URL al caricamento della pagina. Il
risultato arriva nel frammento dell’URL e sostituisce un eventuale `#hash`, quindi un’app con routing basato
sull’hash (`#/page`) dovrebbe usare il popup.

Invia il token al tuo server come `Authorization: Bearer <token>` e verificalo lì. È un JWT EdDSA, valido 7
giorni, firmato con le chiavi pubblicate in `https://sub3.dev/.well-known/jwks.json`. Da
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` è il sito di sub3 (`https://sub3.dev`, oppure `%SANDBOX_SITE%` sulla sandbox); `audience` è l’origine
  esatta della tua pagina: schema, host e porta, senza percorso né slash finale.
- L’id dell’utente è `sub`, l’indirizzo del wallet in minuscolo.
- Un token non valido significa “accedi di nuovo” (401). Se non riesci a recuperare le chiavi di sub3, rispondi
  503 e lascia l’utente connesso.
- Non servire la pagina che apre il popup con `Cross-Origin-Opener-Policy: same-origin`.

## 4. Aggiungi i pulsanti di pagamento

Un pagamento è un link a `/checkout` con il prodotto, l’articolo e l’utente che ha effettuato l’accesso. Da
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` è il numero di mesi per un piano (12 sono un anno, fatturato come 10) oppure di pacchetti; gli articoli a
vita lo ignorano. La pagina di pagamento legge la blockchain e decide cosa significa il clic:

| L’abbonamento dell’utente                                          | La pagina di pagamento                                                            |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| nessuno, o scaduto                                                 | avvia subito un nuovo abbonamento                                                 |
| attivo, sullo stesso piano                                         | lo rinnova: il tempo si aggiunge alla fine                                        |
| attivo a un livello inferiore a questo piano, e paga l’utente      | fa subito l’upgrade, a prezzo pieno; il tempo restante del vecchio piano si perde |
| qualsiasi altro caso (livello non superiore, o paga qualcun altro) | è disponibile dopo la fine dell’abbonamento attuale                               |

Il risultato indica l’ordine (`payer`, `orderId`). **È solo un segnale per aggiornare**: invialo al tuo server,
che cerca l’ordine e rilegge i permessi. Sul server, da
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs):

```js
// After a checkout result: never trust it, look the order up. Returns { pending: true } until the payment
// is confirmed (ask the browser to retry). Refreshes the cached access either way.
export async function afterCheckout(config, db, user, { payer, orderId }) {
	if (!/^0x[0-9a-fA-F]{40}$/.test(payer) || !/^0x[0-9a-fA-F]{64}$/.test(orderId))
		throw problem(400, 'Invalid order');
	const order = await sub3(config, `/v1/orders/${payer}/${orderId}`).catch((error) => {
		if (error.status === 404) return null; // not visible yet: retry, never ask the user to pay again
		throw error;
	});
	if (order && (order.user.toLowerCase() !== user || order.product !== config.product))
		throw problem(403, 'This order is not for this product and account');
	if (order?.confirmed) await creditPack(config, db, user, order);
	await getAccess(config, user, { fresh: true });
	return { pending: !order?.confirmed };
}
```

## 5. Verifica i permessi sul server

Prima di qualsiasi cosa a pagamento, il tuo server chiede
`GET https://sub3.dev/v1/access?product=acme/app&user=0x…`. È l’unica verifica dei permessi, e la risposta
contiene tutto su un utente e un prodotto:

```json
{
	"product": "acme/app",
	"user": "0x…",
	"membership": {
		"active": true,
		"tier": "pro",
		"level": 2,
		"start": 1800000000,
		"end": 1802592000,
		"cycle": { "id": "0x…", "index": "0", "start": 1800000000, "end": 1802592000 }
	},
	"lifetime": ["forever"]
}
```

- **Piani.** L’accesso vale finché `start <= now < end`. Leggi `tier` e `level`, mai “l’ultima cosa acquistata”:
  un upgrade sostituisce subito il piano. `membership` è `null` se l’utente non si è mai abbonato.
- **Cicli di quota.** Se un piano include una quota mensile, concedila per ogni `cycle.id`. I cicli sono periodi
  di 30 giorni a partire da `start`; uno nuovo riparte da zero da solo. Un rinnovo mantiene il ciclo attuale; un
  upgrade ne avvia uno nuovo, così la quota più alta è subito disponibile.
- **A vita.** `lifetime` elenca gli articoli a vita che l’utente possiede.

Trasforma la risposta nelle regole della tua app. Per un paywall su tutto il sito, il caso più comune, fai entrare
chiunque abbia un piano attivo o un qualsiasi articolo a vita (`paid` qui sotto); non servono chiavi di articoli.
Usa livelli o chiavi solo per ciò che distingue davvero i tuoi piani. Da
[`node/config.mjs`](https://sub3.dev/examples/node/config.mjs):

```js
// What the user may do now, from GET /v1/access and the rules above.
export function entitlements(access, now = Math.floor(Date.now() / 1000)) {
	const m = access.membership;
	const member = m?.active && m.end > now ? m : null;
	const cycle = member?.cycle && member.cycle.end > now ? member.cycle : null;
	const ownsLifetime = access.lifetime.length > 0;
	return {
		paid: Boolean(member) || ownsLifetime, // the whole-site paywall: any active tier or any lifetime item
		tier: member?.tier ?? null,
		level: member?.level ?? 0,
		end: member?.end ?? null,
		cycle: cycle?.id ?? null, // allowance is granted once per cycle id; an upgrade starts a new one
		allowance: cycle ? allowanceFor(member.level) : 0n,
		premium: (member?.level ?? 0) >= premiumLevel || ownsLifetime,
		lifetime: access.lifetime
	};
}
```

Conserva in cache la risposta per 30–60 secondi per utente e rileggila da zero dopo un pagamento; `getAccess` in
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) fa entrambe le cose. Se sub3 non risponde (un timeout,
un 429 o un 502), la risposta è sconosciuta: riprova e **non trattarla mai come “non pagato”**.

## 6. Vendi pacchetti di crediti

Il pagamento di un pacchetto è una ricevuta on-chain, identificata da `(chainId, contract, payer, orderId)`. sub3
non tiene saldi: il tuo server aggiunge i `credits` della ricevuta al saldo dell’utente **una sola volta**, nella
stessa transazione del database che registra la ricevuta. Da
[`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs):

```js
// Adds a confirmed pack receipt's credits exactly once, keyed by (chainId, contract, payer, orderId).
// The receipt and the balance commit together; a second call for the same receipt changes nothing.
export function creditOrder(db, order) {
	if (!/^[1-9]\d*$/.test(order.credits)) throw problem(503, 'Unexpected receipt from sub3');
	const user = order.user.toLowerCase();
	return db.transaction(() => {
		const changes = db.run(
			`INSERT INTO receipts (chain_id, contract, payer, order_id, user, credits)
			VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
			order.chainId,
			order.contract.toLowerCase(),
			order.payer.toLowerCase(),
			order.orderId.toLowerCase(),
			user,
			order.credits
		);
		if (changes === 0) return false; // already credited
		setCredits(db, user, credits(db, user) + BigInt(order.credits));
		return true;
	});
}
```

A volte gli utenti pagano e chiudono la finestra prima che arrivi il risultato, oppure pagano da un altro
dispositivo. All’accesso e ogni volta che l’utente apre il proprio saldo, elenca i suoi ordini con
`GET /v1/orders?product=acme/app&user=0x…` e accredita ogni pacchetto confermato attraverso lo stesso percorso;
`syncPacks` in [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) fa proprio questo. I crediti sono
stringhe decimali: usa `BigInt`, mai `Number`.

## 7. Passa in produzione

La sandbox e la produzione sono reti separate, con siti, API, contratti e sessioni separati. Non si trasferisce
nulla: passare in produzione significa ripetere il passaggio 1 in produzione e cambiare un’impostazione.

1. **Testa tutto sulla sandbox, dall’inizio alla fine.** Accedi, acquista ogni articolo con USDC di test e
   controlla permessi e crediti. Per test automatici senza wallet, fai girare il tuo backend sull’API sub3
   simulata in [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)
   ([come fare](https://sub3.dev/examples/testing/README.md)).
2. **Crea lo stesso identificativo e lo stesso prodotto in produzione.** Nella
   [dashboard di produzione](%PRODUCTION_SITE%/dashboard), registra lo stesso identificativo e crea il prodotto con
   la stessa chiave di prodotto e le stesse chiavi degli articoli. Questa volta costa 20 USD veri.
3. **Cambia ambiente nella tua app.** Imposta `SUB3_ENVIRONMENT=production`, che la punta su `%PRODUCTION_SITE%`
   invece che su `%SANDBOX_SITE%`. Nel codice non cambia nient’altro. Servila in HTTPS con la tua vera origine
   come audience del token (`APP_ORIGIN`). L’accesso funziona solo su quell’origine esatta: un URL di anteprima,
   un indirizzo `workers.dev` e un dominio personalizzato sono origini diverse, quindi servine una e disattiva o
   reindirizza le altre.
4. **Tienile separate.** Non condividere mai sessioni, registri contabili o database tra sandbox e produzione: un
   acquisto sulla sandbox non deve mai sbloccare niente di reale.
5. **Controlla il logo** aprendo l’accesso dal tuo sito di produzione.

## Prossimi passi

- [Specifica](https://sub3.dev/spec): il contratto, l’API e le pagine ospitate, fissati, su cui si basa ogni
  integrazione.
- [llms.txt](https://sub3.dev/llms.txt): questa integrazione in un unico file per il tuo agente di programmazione,
  con il riferimento completo dell’API.
- [Esempio Node](https://sub3.dev/examples/node/README.md): un’app eseguibile con accesso, piani, un articolo a
  vita e pacchetti di crediti.
- [Esempio Cloudflare](https://sub3.dev/examples/cloudflare/README.md): la stessa app su Workers con un registro
  contabile su Durable Object.
- [Test senza wallet](https://sub3.dev/examples/testing/README.md): un’API sub3 simulata per i test end-to-end del
  tuo backend.
- [Un agente che acquista da solo](https://sub3.dev/examples/agent/README.md): un’anteprima. Un agente con il
  proprio wallet acquista un pacchetto di crediti tramite un link x402 quando la tua app gli dice che ha finito i
  crediti.
- [Tutti i file di esempio](https://sub3.dev/examples.txt), e [dove vanno i vari pezzi](https://sub3.dev/examples/frameworks.md)
  in React, Vue, Svelte, Next.js e altri framework.
