# sub3 in Ihre App einbauen

Eine Anleitung für Entwickler, Schritt für Schritt. Wenn ein Coding-Agent den Code schreibt, erledigen Sie Schritt 1
selbst und geben ihm dann den Satz, den das Dashboard für Ihr Produkt anzeigt:

> Integriere sub3 in diese App für mein Produkt acme/app und halte dich dabei an https://sub3.dev/llms.txt.

[llms.txt](https://sub3.dev/llms.txt) enthält diese Integration in einer einzigen Datei, für Agenten. Contract und
API, auf die sich beide stützen, sind in der [Spezifikation](https://sub3.dev/spec) festgeschrieben.

## Was Sie bauen

Ihre Nutzer melden sich mit einer Krypto-Wallet an und bezahlen Sie in USDC auf Arc, mit einer Wallet auf dem
Smartphone (per QR-Code) oder einer Browser-Wallet. Jede Zahlung wird on-chain aufgeteilt: Der Preis abzüglich der
sub3-Gebühr (1 % + 0,05 $) geht in derselben Transaktion direkt an Ihre Wallet, und sub3 verwahrt nie Gelder. Ihre
App öffnet zwei gehostete Seiten, `/login` und `/checkout`, und Ihr Server fragt eine öffentliche API, was jeder
Nutzer verwenden darf. Es gibt kein Konto, keinen API-Schlüssel, kein SDK und keinen Webhook.

Ein Produkt wie `acme/app` kann drei Arten von Angeboten verkaufen:

| Art              | So funktioniert es                                                                                                                                                                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tarif**        | Ein Monatsabo mit einer Stufe. 12 Monate kosten so viel wie 10. Ein Nutzer hat pro Produkt einen Tarif: Eine höhere Stufe ist ein Upgrade, das sofort beginnt; eine niedrigere wartet, bis der aktuelle Tarif abläuft. |
| **Einmalkauf**   | Einmal gekauft, dauerhaft im Besitz.                                                                                                                                                                                   |
| **Credit-Paket** | Beliebig oft kaufbar. Jede Zahlung ist ein Beleg; Ihr Server addiert die Credits zu einem Credit-Guthaben, das er selbst führt.                                                                                        |

**Zuerst die Sandbox.** Bauen und testen Sie alles in der [Sandbox](%SANDBOX_SITE%): Sie läuft auf Arc Testnet mit
kostenlosen Test-USDC von https://faucet.circle.com, und nichts dort berührt echtes Geld. Wenn alles durchgängig
funktioniert, legen Sie dasselbe Handle und Produkt auf [sub3.dev](%PRODUCTION_SITE%) an und ändern eine
Einstellung (Schritt 7). In den Beispielen ist das `SUB3_ENVIRONMENT`: `sandbox` (Standard) verwendet
`%SANDBOX_SITE%`, `production` verwendet `%PRODUCTION_SITE%`; beides ist jeweils die Basis-URL der gehosteten Seiten
und der API. Die URLs in den folgenden Schritten sind die des Live-Betriebs; in der Sandbox beginnen sie stattdessen
mit `%SANDBOX_SITE%`.

## 1. Handle und Produkt im Dashboard anlegen

Erledigen Sie das selbst, mit Ihrer eigenen Wallet, auch wenn ein Coding-Agent den Code schreibt: Handle und Produkt
bestimmen, wohin das Geld geht und wer es kontrolliert. Ein Agent braucht nie Ihre Wallet oder deren Schlüssel.

1. Öffnen Sie das [Sandbox-Dashboard](%SANDBOX_SITE%/dashboard) und verbinden Sie Ihre Wallet. Holen Sie sich
   kostenlose Test-USDC bei https://faucet.circle.com: Damit bezahlen Sie die Registrierungsgebühr und die
   Netzwerkgebühren, die Arc in USDC berechnet.
2. Wählen Sie **Anbieter registrieren**: Ihr Handle (`@acme`), Ihre Website und die Adresse, die die Zahlungen
   erhält.
3. Legen Sie ein Produkt an (`acme/app`) und fügen Sie Tarife, Einmalkäufe und Credit-Pakete hinzu.

Ihr Handle ist Ihr dauerhafter Name auf sub3; es kostet einmalig 20 $ und gehört Ihrer Wallet. Darunter liegen Ihre
Produkte, und deren Angebote sind das, was Nutzer kaufen. Die Produktseite im Dashboard zeigt den Satz für Ihren
Coding-Agenten.

Gut zu wissen, bevor Sie Namen wählen:

- Handles sowie Produkt- und Angebotsschlüssel sind **dauerhaft**. Namen, Preise, Ihre Website und die
  Auszahlungsadresse lassen sich ändern.
- Preise sind in Dollar, mindestens 0,10 $. Der Preis eines Tarifs gilt pro Monat.
- Ein Produkt hat höchstens 32 Angebote. Angebote werden deaktiviert, nie gelöscht, und ein deaktiviertes Angebot
  behält, was bereits gekauft wurde.
- Handles werden in der Sandbox und im Live-Betrieb getrennt registriert. Registrieren Sie Ihres früh auf
  [sub3.dev](%PRODUCTION_SITE%/dashboard), um sich den Namen zu sichern.

<details>
<summary>Für Fortgeschrittene: Einrichtung per Kommandozeile automatisieren</summary>

Wenn Sie die Einrichtung skripten möchten, erledigt die optionale CLI dasselbe in Ihrem eigenen Terminal. Sie ist
eine einzelne Datei, braucht Node 22+ und `viem` und signiert mit dem Schlüssel Ihrer Wallet. Führen Sie sie also
selbst aus und geben Sie den Schlüssel nie an einen Agenten:

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Jeder Befehl simuliert nur und zeigt, was er tun würde; erst mit `--send` wird gesendet. Die vollständige
Schritt-für-Schritt-Beschreibung steht in [create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Ihr Logo zeigen

Die Anmelde- und Bezahlseiten zeigen, mit wem der Nutzer es zu tun hat. Damit Ihr Logo dort erscheint, liefern Sie
diese Datei unter `/.well-known/sub3.json` von der Website aus, die die Seiten öffnet:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Jede Ihrer Websites, die die gehosteten Seiten öffnet und diese Datei ausliefert, zeigt dort ihr eigenes Logo. Es
  muss nicht Ihre Anbieter-Website sein: Ein Handle kann beliebig viele Produkt-Websites haben, jede mit
  eigener Datei.
- Auf Ihrer Anbieter-Website (der registrierten URL) zeigt die Bezahlseite außerdem `@acme` mit einem ✓ für
  „verifiziert“; die Karte **Domain-Verifizierung** im Dashboard zeigt den Status.
- `logo` ist ein Pfad auf demselben Host oder eine `https://`-URL auf einem beliebigen Host (ein CDN, Ihre
  Hauptseite): PNG, JPEG, WebP oder SVG, höchstens 256 KB. Die Website muss über HTTPS laufen, also erst
  deployen, dann prüfen. sub3 speichert das Ergebnis 10 Minuten im Cache.
- **Ändern Sie nie Ihre Anbieter-Website, damit eine Produkt-Website funktioniert.** Sie ist Ihre Identität
  auf der Bezahlseite, für jede App, die Sie unter dem Handle verkaufen.

Das Node-Beispiel liefert die Datei in [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs) aus.

## 3. Anmeldung einbauen

Kopieren Sie [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) in Ihr Frontend. Die Funktion
`openSub3` schickt den Nutzer auf eine gehostete Seite, die ihn mit dem Ergebnis auf Ihre Seite zurückbringt;
`readSub3Result()` liest es aus. Mit `redirect: false` öffnet sie die Seite stattdessen in einem Pop-up-Fenster und
liefert das Ergebnis direkt zurück; rufen Sie sie dann aus einem Klick heraus auf, sonst blockiert der Browser das
Pop-up-Fenster.

Aus [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

Der Nutzer verbindet eine Wallet und signiert eine Nachricht; das kostet nichts. Das Ergebnis ist
`{ address, token, expiresAt }`. Der Nutzer kehrt auf Ihre Seite zurück, und `readSub3Result()` liest das Ergebnis
beim Laden der Seite aus der URL. Das Ergebnis kommt im URL-Fragment an und ersetzt einen vorhandenen `#hash`; eine
App mit Hash-Routing (`#/page`) sollte daher das Pop-up-Fenster verwenden.

Senden Sie das Token als `Authorization: Bearer <token>` an Ihren Server und prüfen Sie es dort. Es ist ein
EdDSA-JWT, 7 Tage gültig und mit den Schlüsseln unter `https://sub3.dev/.well-known/jwks.json` signiert. Aus
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` ist die sub3-Website (`https://sub3.dev`, in der Sandbox `%SANDBOX_SITE%`); `audience` ist der exakte
  Origin Ihrer Seite: Schema, Host und Port, ohne Pfad und ohne abschließenden Schrägstrich.
- Die Nutzer-ID ist `sub`, die Wallet-Adresse in Kleinbuchstaben.
- Ein ungültiges Token bedeutet „erneut anmelden“ (401). Wenn sich die Schlüssel von sub3 nicht abrufen lassen,
  antworten Sie mit 503 und lassen den Nutzer angemeldet.
- Liefern Sie die Seite, die das Pop-up-Fenster öffnet, nicht mit `Cross-Origin-Opener-Policy: same-origin` aus.

## 4. Bezahl-Buttons einbauen

Ein Bezahlvorgang ist ein Link auf `/checkout` mit Produkt, Angebot und angemeldetem Nutzer. Aus
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` ist bei einem Tarif die Anzahl der Monate (12 sind ein Jahr, berechnet wie 10), sonst die Anzahl der Pakete;
Einmalkäufe ignorieren den Wert. Die Bezahlseite liest die Blockchain und entscheidet, was der Klick bedeutet:

| Mitgliedschaft des Nutzers                                                      | Die Bezahlseite                                                                                  |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| keine oder abgelaufen                                                           | startet sofort eine neue Mitgliedschaft                                                          |
| aktiv, derselbe Tarif                                                           | verlängert sie: Die Zeit wird ans Ende angehängt                                                 |
| aktiv auf einer niedrigeren Stufe als dieser Tarif, und der Nutzer zahlt selbst | führt sofort das Upgrade aus, zum vollen Preis; die Restzeit des alten Tarifs verfällt ersatzlos |
| alles andere (keine höhere Stufe, oder jemand anderes zahlt)                    | ist erst nach dem Ende der aktuellen Mitgliedschaft möglich                                      |

Das Ergebnis nennt die Bestellung (`payer`, `orderId`). **Es ist nur ein Signal zum Aktualisieren**: Senden Sie es
an Ihren Server, der die Bestellung nachschlägt und den Zugriff neu liest. Auf dem Server, aus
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

## 5. Zugriff auf dem Server prüfen

Vor jedem kostenpflichtigen Zugriff fragt Ihr Server `GET https://sub3.dev/v1/access?product=acme/app&user=0x…` ab.
Das ist die einzige Berechtigungsprüfung, und die Antwort enthält alles über einen Nutzer und ein Produkt:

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

- **Tarife.** Der Zugriff gilt, solange `start <= now < end`. Lesen Sie `tier` und `level`, nie „das zuletzt
  Gekaufte“: Ein Upgrade ersetzt den Tarif sofort. `membership` ist `null`, wenn der Nutzer nie abonniert hat.
- **Kontingent-Zyklen.** Wenn ein Tarif ein monatliches Kontingent enthält, gewähren Sie es pro `cycle.id`. Zyklen
  sind 30-Tage-Zeiträume ab `start`; ein neuer beginnt von selbst bei null. Eine Verlängerung behält den aktuellen
  Zyklus; ein Upgrade startet einen neuen, damit das höhere Kontingent sofort verfügbar ist.
- **Einmalkäufe.** `lifetime` listet die Einmalkäufe, die der Nutzer besitzt.

Setzen Sie die Antwort in die Regeln Ihrer App um. Für eine Paywall über die ganze Website, den häufigsten Fall,
lassen Sie alle mit aktivem Tarif oder irgendeinem Einmalkauf herein (`paid` unten); Angebotsschlüssel brauchen Sie
dafür nicht. Verwenden Sie Stufen oder Schlüssel nur für das, was sich zwischen Ihren Tarifen wirklich unterscheidet.
Aus [`node/config.mjs`](https://sub3.dev/examples/node/config.mjs):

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

Speichern Sie die Antwort pro Nutzer 30 bis 60 Sekunden im Cache und lesen Sie sie nach einem Bezahlvorgang frisch;
`getAccess` in [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) erledigt beides. Wenn sub3 nicht
antworten kann (ein Timeout, ein 429 oder ein 502), ist die Antwort unbekannt: Versuchen Sie es erneut und **werten
Sie sie nie als „nicht bezahlt“**.

## 6. Credit-Pakete verkaufen

Eine Paketzahlung ist ein Beleg auf der Blockchain, identifiziert durch `(chainId, contract, payer, orderId)`. sub3
führt keine Guthaben: Ihr Server addiert die `credits` des Belegs **genau einmal** zum Credit-Guthaben des Nutzers, in
derselben Datenbanktransaktion, die den Beleg speichert. Aus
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

Manchmal bezahlen Nutzer und schließen das Fenster, bevor das Ergebnis ankommt, oder sie bezahlen von einem anderen
Gerät aus. Rufen Sie bei der Anmeldung und immer, wenn der Nutzer sein Credit-Guthaben öffnet, seine Bestellungen mit
`GET /v1/orders?product=acme/app&user=0x…` ab und schreiben Sie jedes bestätigte Paket über denselben Weg gut;
`syncPacks` in [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) erledigt das. Credits sind
Dezimal-Strings: Verwenden Sie `BigInt`, nie `Number`.

## 7. Live gehen

Sandbox und Live-Betrieb sind getrennte Netzwerke mit getrennten Websites, APIs, Contracts und Sitzungen. Nichts
wird übernommen: Live gehen heißt, Schritt 1 im Live-Betrieb zu wiederholen und eine Einstellung umzustellen.

1. **Durchgängig in der Sandbox testen.** Melden Sie sich an, kaufen Sie jedes Angebot mit Test-USDC und prüfen Sie
   Zugriff und Credits. Für automatisierte Tests ohne Wallet lassen Sie Ihr Backend gegen die simulierte sub3-API in
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs) laufen
   ([so geht’s](https://sub3.dev/examples/testing/README.md)).
2. **Dasselbe Handle und Produkt im Live-Betrieb anlegen.** Registrieren Sie im
   [Live-Dashboard](%PRODUCTION_SITE%/dashboard) dasselbe Handle und legen Sie das Produkt mit demselben
   Produktschlüssel und denselben Angebotsschlüsseln an. Das kostet echte 20 $.
3. **Ihre App umstellen.** Setzen Sie `SUB3_ENVIRONMENT=production`; damit verwendet sie `%PRODUCTION_SITE%` statt
   `%SANDBOX_SITE%`. Sonst ändert sich nichts im Code. Liefern Sie die App über HTTPS aus, mit Ihrem echten Origin
   als Token-Audience (`APP_ORIGIN`). Die Anmeldung funktioniert nur auf genau diesem Origin: Eine Vorschau-URL, eine
   `workers.dev`-Adresse und eine eigene Domain sind verschiedene Origins. Liefern Sie also einen davon aus und
   schalten Sie die anderen ab oder leiten Sie sie um.
4. **Beides getrennt halten.** Teilen Sie nie Sitzungen, Ledger oder Datenbanken zwischen Sandbox und Live-Betrieb:
   Ein Kauf in der Sandbox darf nie etwas Echtes freischalten.
5. **Prüfen Sie Ihr Logo**, indem Sie die Anmeldung von Ihrer Live-Website aus öffnen.

## Weiter

- [Spezifikation](https://sub3.dev/spec): Contract, API und gehostete Seiten in ihrer festgeschriebenen Form, auf
  die sich jede Integration stützt.
- [llms.txt](https://sub3.dev/llms.txt): diese Integration in einer Datei für Ihren Coding-Agenten, mit der
  vollständigen API-Referenz.
- [Node-Beispiel](https://sub3.dev/examples/node/README.md): eine lauffähige App mit Anmeldung, Tarifen, einem
  Einmalkauf und Credit-Paketen.
- [Cloudflare-Beispiel](https://sub3.dev/examples/cloudflare/README.md): dieselbe App auf Workers, mit einem Ledger
  in einem Durable Object.
- [Testen ohne Wallet](https://sub3.dev/examples/testing/README.md): eine simulierte sub3-API für die
  End-to-End-Tests Ihres Backends.
- [Ein Agent, der selbst einkauft](https://sub3.dev/examples/agent/README.md): eine Vorschau. Ein Agent mit eigener
  Wallet kauft über einen x402-Link ein Credit-Paket, wenn Ihre App meldet, dass seine Credits aufgebraucht sind.
- [Alle Beispieldateien](https://sub3.dev/examples.txt) und [wohin die Teile gehören](https://sub3.dev/examples/frameworks.md)
  in React, Vue, Svelte, Next.js und anderen Frameworks.
