# Ajouter sub3 à votre application

Un guide pas à pas pour les développeurs. Si un agent de code écrit le code, faites l’étape 1 vous-même, puis
donnez-lui la phrase que le tableau de bord affiche pour votre produit :

> Ajoutez sub3 à cette application pour mon produit acme/app, en suivant https://sub3.dev/llms.txt.

[llms.txt](https://sub3.dev/llms.txt) réunit cette intégration en un seul fichier, pour les agents. Le contrat et
l’API sur lesquels reposent ce guide et llms.txt sont figés dans la [spécification](https://sub3.dev/spec).

## Ce que vous allez construire

Vos utilisateurs se connectent avec un portefeuille crypto et vous paient en USDC sur Arc, depuis un portefeuille
sur téléphone (en scannant un QR code) ou un portefeuille de navigateur. Chaque paiement est réparti on-chain : le
prix, moins les frais sub3 (1 % + 0,05 $US), arrive directement sur votre portefeuille dans la même transaction,
et sub3 ne détient jamais les fonds. Votre application ouvre deux pages hébergées, `/login` et `/checkout`, et
votre serveur demande à une API publique ce que chaque utilisateur peut utiliser. Il n’y a ni compte, ni clé API,
ni SDK, ni webhook.

Un produit, comme `acme/app`, peut vendre trois types d’articles :

| Type                | Fonctionnement                                                                                                                                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Formule**         | Un abonnement mensuel avec un niveau. 12 mois coûtent le prix de 10. Un utilisateur a une seule formule par produit : passer à un niveau supérieur prend effet immédiatement ; un niveau inférieur attend la fin de la formule en cours. |
| **À vie**           | Acheté une fois, acquis pour toujours.                                                                                                                                                                                                   |
| **Pack de crédits** | S’achète autant de fois que souhaité. Chaque paiement est un reçu ; votre serveur ajoute ses crédits à un solde qu’il gère lui-même.                                                                                                     |

**La sandbox d’abord.** Construisez et testez tout sur la [sandbox](%SANDBOX_SITE%) : elle fonctionne sur Arc
Testnet avec des USDC de test gratuits, disponibles sur https://faucet.circle.com, et aucun argent réel n’y est
en jeu. Quand tout fonctionne de bout en bout, créez le même identifiant et le même produit sur
[sub3.dev](%PRODUCTION_SITE%) et changez un seul paramètre (étape 7). Dans les exemples, ce paramètre est
`SUB3_ENVIRONMENT` : `sandbox` (par défaut) utilise `%SANDBOX_SITE%`, `production` utilise `%PRODUCTION_SITE%` ;
chacun est l’URL de base à la fois des pages hébergées et de l’API. Les URL des étapes ci-dessous sont celles de la
production ; sur la sandbox, elles commencent par `%SANDBOX_SITE%`.

## 1. Créez votre identifiant et votre produit dans le tableau de bord

Faites-le vous-même, avec votre propre portefeuille, même si un agent de code écrit le code : votre identifiant et
votre produit déterminent où va l’argent et qui le contrôle. Un agent n’a jamais besoin de votre portefeuille ni de
sa clé.

1. Ouvrez le [tableau de bord de la sandbox](%SANDBOX_SITE%/dashboard) et connectez votre portefeuille. Obtenez des
   USDC de test gratuits sur https://faucet.circle.com : ils paient les frais d’inscription et les frais de
   réseau, qu’Arc prélève en USDC.
2. Choisissez **Inscrire un vendeur** : votre identifiant (`@acme`), votre site web et l’adresse qui reçoit les
   paiements.
3. Créez un produit (`acme/app`) et ajoutez-y ses formules, ses articles à vie et ses packs de crédits.

Votre identifiant est votre nom permanent sur sub3 ; il coûte 20 $US, une seule fois, et appartient à votre
portefeuille. Les produits s’y rattachent, et leurs articles sont ce que les utilisateurs achètent. La page du
produit dans le tableau de bord affiche la phrase destinée à votre agent de code.

À savoir avant de choisir les noms :

- Les identifiants, ainsi que les clés des produits et des articles, sont **permanents**. Les noms, les prix, votre
  site web et l’adresse de réception peuvent changer.
- Les prix sont en dollars, 0,10 $US minimum. Le prix d’une formule est mensuel.
- Un produit compte au maximum 32 articles. Les articles se désactivent mais ne se suppriment jamais, et un article
  désactivé conserve ce que les gens ont déjà acheté.
- Les identifiants s’inscrivent séparément sur la sandbox et en production. Inscrivez tôt le vôtre sur
  [sub3.dev](%PRODUCTION_SITE%/dashboard) pour réserver le nom.

<details>
<summary>Avancé : automatiser la configuration en ligne de commande</summary>

Pour scripter la configuration, la CLI facultative fait la même chose depuis votre propre terminal. C’est un seul
fichier qui nécessite Node 22+ et `viem`, et il signe avec la clé de votre portefeuille : exécutez-le donc vous-même
et ne donnez jamais la clé à un agent.

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Chaque commande se contente de simuler et d’afficher ce qu’elle ferait ; ajoutez `--send` pour diffuser la
transaction. La procédure complète se trouve dans [create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Affichez votre logo

Les pages de connexion et de paiement montrent à l’utilisateur à qui il a affaire. Pour y afficher votre logo,
servez ce fichier depuis le site qui les ouvre, à l’adresse `/.well-known/sub3.json` :

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Tout site à vous qui ouvre les pages hébergées et sert ce fichier y affiche son propre logo. Ce n’est pas
  forcément le site web associé à votre identifiant : un identifiant peut avoir autant de sites de produits que nécessaire,
  chacun avec son propre fichier.
- Sur le site web associé à votre identifiant (l’URL que vous avez indiquée), la page de paiement affiche aussi `@acme` avec
  un ✓ de vérification ; la carte **Vérification du domaine** du tableau de bord en indique l’état.
- `logo` est un chemin sur le même hôte, ou une URL `https://` sur n’importe quel hôte (un CDN, votre site
  principal) : PNG, JPEG, WebP ou SVG, de 256 Ko maximum. Le site doit être en HTTPS : déployez donc avant de
  vérifier. sub3 garde le résultat en cache pendant 10 minutes.
- **Ne changez jamais le site web associé à votre identifiant pour faire fonctionner un site de produit.** C’est votre identité
  sur la page de paiement pour toutes les applications que vous vendez sous cet identifiant.

L’exemple Node sert ce fichier depuis [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs).

## 3. Ajoutez la connexion

Copiez [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) dans votre frontend. Sa fonction
`openSub3` envoie l’utilisateur vers une page hébergée, qui le ramène sur votre page avec le résultat ;
`readSub3Result()` lit ce résultat. Avec `redirect: false`, elle ouvre plutôt la page dans une fenêtre pop-up et
renvoie directement le résultat ; appelez-la alors depuis un clic, sinon le navigateur bloque la fenêtre pop-up.

Extrait de [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js) :

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

L’utilisateur connecte un portefeuille et signe un message, sans aucun frais. Le résultat est
`{ address, token, expiresAt }`. L’utilisateur revient sur votre page, et `readSub3Result()` lit le résultat dans
l’URL au chargement de la page. Le résultat arrive dans le fragment de l’URL et remplace tout `#hash` : une
application qui utilise le routage par hash (`#/page`) doit donc passer par la fenêtre pop-up.

Envoyez le jeton à votre serveur en `Authorization: Bearer <token>` et vérifiez-le côté serveur. C’est un JWT
EdDSA, valable 7 jours, signé avec les clés publiées à `https://sub3.dev/.well-known/jwks.json`. Extrait de
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`) :

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` est le site sub3 (`https://sub3.dev`, ou `%SANDBOX_SITE%` sur la sandbox) ; `audience` est l’origine
  exacte de votre page : schéma, hôte et port, sans chemin ni barre oblique finale.
- L’identifiant de l’utilisateur est `sub`, l’adresse du portefeuille en minuscules.
- Un jeton invalide signifie « reconnectez-vous » (401). Si les clés de sub3 ne peuvent pas être récupérées,
  répondez 503 et gardez l’utilisateur connecté.
- Ne servez pas la page qui ouvre la fenêtre pop-up avec `Cross-Origin-Opener-Policy: same-origin`.

## 4. Ajoutez les boutons de paiement

Un paiement passe par un lien vers `/checkout` avec le produit, l’article et l’utilisateur connecté. Extrait de
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js) :

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` est le nombre de mois pour une formule (12 font un an, facturé au prix de 10) ou le nombre de packs ; les
articles à vie l’ignorent. La page de paiement lit la blockchain et décide de ce que signifie le clic :

| L’abonnement de l’utilisateur                                                      | La page de paiement                                                                                    |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| aucun, ou expiré                                                                   | démarre un nouvel abonnement immédiatement                                                             |
| actif, même formule                                                                | le renouvelle : le temps s’ajoute à la fin                                                             |
| actif à un niveau inférieur à cette formule, et l’utilisateur paie lui-même        | passe immédiatement à la formule supérieure, au plein tarif ; le reste de l’ancienne formule est perdu |
| tout autre cas (niveau qui n’est pas supérieur, ou paiement par quelqu’un d’autre) | sera disponible après la fin de l’abonnement en cours                                                  |

Le résultat identifie la commande (`payer`, `orderId`). **Ce n’est qu’un signal pour actualiser** : envoyez-le à
votre serveur, qui recherche la commande et relit l’accès. Côté serveur, extrait de
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) :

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

## 5. Vérifiez l’accès sur votre serveur

Avant toute fonction payante, votre serveur interroge `GET https://sub3.dev/v1/access?product=acme/app&user=0x…`.
C’est la seule vérification des droits, et la réponse contient tout ce qui concerne un utilisateur et un produit :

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

- **Formules.** L’accès est valable tant que `start <= now < end`. Lisez `tier` et `level`, jamais « la dernière
  chose achetée » : un passage à une formule supérieure remplace la formule immédiatement. `membership` vaut `null`
  si l’utilisateur ne s’est jamais abonné.
- **Cycles de quota.** Si une formule inclut un quota mensuel, accordez-le par `cycle.id`. Les cycles sont des
  périodes de 30 jours à partir de `start` ; chaque nouveau cycle repart de zéro de lui-même. Un renouvellement
  conserve le cycle en cours ; un passage à une formule supérieure en démarre un nouveau, si bien que le quota
  supérieur est disponible immédiatement.
- **À vie.** `lifetime` liste les articles à vie que possède l’utilisateur.

Transformez la réponse en règles propres à votre application. Pour un paywall sur tout le site, le cas le plus courant,
laissez entrer toute personne qui a une formule active ou un article à vie (`paid` ci-dessous) ; aucune clé
d’article n’est nécessaire. N’utilisez les niveaux ou les clés que pour ce qui diffère vraiment entre vos offres.
Extrait de [`node/config.mjs`](https://sub3.dev/examples/node/config.mjs) :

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

Mettez la réponse en cache 30 à 60 secondes par utilisateur et relisez-la après un paiement ; `getAccess` dans
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) fait les deux. Si sub3 ne peut pas répondre (délai
dépassé, erreur 429 ou 502), la réponse est inconnue : réessayez, et **ne la traitez jamais comme « non payé »**.

## 6. Vendez des packs de crédits

Le paiement d’un pack est un reçu on-chain, identifié par `(chainId, contract, payer, orderId)`. sub3 ne tient
aucun solde : votre serveur ajoute les `credits` du reçu au solde de l’utilisateur **exactement une fois**,
dans la même transaction de base de données que celle qui enregistre le reçu. Extrait de
[`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs) :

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

Il arrive qu’un utilisateur paie puis ferme la fenêtre avant l’arrivée du résultat, ou paie depuis un autre
appareil. À la connexion, et chaque fois que l’utilisateur ouvre son solde, listez ses commandes avec
`GET /v1/orders?product=acme/app&user=0x…` et créditez chaque pack confirmé par le même chemin ; `syncPacks` dans
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) s’en charge. Les crédits sont des chaînes décimales :
utilisez `BigInt`, jamais `Number`.

## 7. Passez en production

La sandbox et la production sont des réseaux distincts, avec des sites, des API, des contrats et des sessions
distincts. Rien n’est repris de l’une à l’autre : passer en production, c’est refaire l’étape 1 en production et
changer un seul paramètre.

1. **Testez de bout en bout sur la sandbox.** Connectez-vous, achetez chaque article avec des USDC de test, puis
   vérifiez l’accès et les crédits. Pour des tests automatisés sans portefeuille, faites tourner votre backend
   avec la fausse API sub3 de [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)
   ([mode d’emploi](https://sub3.dev/examples/testing/README.md)).
2. **Créez le même identifiant et le même produit en production.** Dans le
   [tableau de bord de production](%PRODUCTION_SITE%/dashboard), inscrivez le même identifiant et créez le
   produit avec la même clé de produit et les mêmes clés d’articles. Cela coûte cette fois 20 $US réels.
3. **Basculez votre application.** Définissez `SUB3_ENVIRONMENT=production`, qui la fait pointer vers
   `%PRODUCTION_SITE%` au lieu de `%SANDBOX_SITE%`. Rien d’autre ne change dans le code. Servez-la en HTTPS avec
   votre véritable origine comme audience du jeton (`APP_ORIGIN`). La connexion ne fonctionne que sur cette origine
   exacte : une URL de prévisualisation, une adresse `workers.dev` et un domaine personnalisé sont des origines
   différentes ; servez-en une seule et désactivez ou redirigez les autres.
4. **Gardez-les séparées.** Ne partagez jamais de sessions, de registres ou de bases de données entre la sandbox et
   la production : un achat sur la sandbox ne doit jamais rien débloquer de réel.
5. **Vérifiez votre logo** en ouvrant la connexion depuis votre site de production.

## Pour aller plus loin

- [Spécification](https://sub3.dev/spec) : le contrat, l’API et les pages hébergées, figés, sur lesquels repose
  toute intégration.
- [llms.txt](https://sub3.dev/llms.txt) : cette intégration en un seul fichier pour votre agent de code, avec la
  référence complète de l’API.
- [Exemple Node](https://sub3.dev/examples/node/README.md) : une application prête à lancer, avec connexion,
  formules, un article à vie et des packs de crédits.
- [Exemple Cloudflare](https://sub3.dev/examples/cloudflare/README.md) : la même application sur Workers, avec un
  registre dans un Durable Object.
- [Tester sans portefeuille](https://sub3.dev/examples/testing/README.md) : une fausse API sub3 pour les tests de
  bout en bout de votre backend.
- [Un agent qui achète tout seul](https://sub3.dev/examples/agent/README.md) : un aperçu. Un agent doté de son
  propre portefeuille achète un pack de crédits via un lien x402 quand votre application lui signale qu’il n’a plus
  de crédits.
- [Tous les fichiers d’exemple](https://sub3.dev/examples.txt), et [où placer chaque élément](https://sub3.dev/examples/frameworks.md)
  dans React, Vue, Svelte, Next.js et d’autres frameworks.
