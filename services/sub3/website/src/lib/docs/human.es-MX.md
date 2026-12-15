# Agrega sub3 a tu app

Una guía paso a paso para desarrolladores. Si un agente de programación escribe el código, haz tú el paso 1 y luego
dale la frase que el panel muestra para tu producto:

> Agrega sub3 a esta app para mi producto acme/app siguiendo https://sub3.dev/llms.txt.

[llms.txt](https://sub3.dev/llms.txt) es esta integración en un solo archivo, pensado para agentes. El contrato y la
API en los que ambos se basan están congelados en la [especificación](https://sub3.dev/spec).

## Qué vas a construir

Tus usuarios inician sesión con una billetera cripto y te pagan en USDC en Arc, desde una billetera del celular
(escaneando un código QR) o una billetera del navegador. Cada pago se divide en la blockchain: el precio menos la
comisión de sub3 (1% + USD 0.05) llega directo a tu billetera en la misma transacción, y sub3 nunca custodia
fondos. Tu app abre dos páginas alojadas, `/login` y `/checkout`, y tu servidor le pregunta a una API pública qué
puede usar cada usuario. No hay cuenta, clave de API, SDK ni webhook.

Un producto, como `acme/app`, puede vender tres tipos de artículos:

| Tipo                    | Cómo funciona                                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Plan**                | Una suscripción mensual con un nivel. 12 meses cuestan como 10. Cada usuario tiene un plan por producto: un nivel más alto es una mejora que empieza al instante; uno más bajo espera a que venza el actual. |
| **De por vida**         | Se compra una vez y es tuyo para siempre.                                                                                                                                                                    |
| **Paquete de créditos** | Se compra las veces que se quiera. Cada pago es un comprobante; tu servidor suma sus créditos a un saldo que lleva él mismo.                                                                                 |

**Primero, el sandbox.** Desarrolla y prueba todo en el [sandbox](%SANDBOX_SITE%), el entorno de pruebas: funciona
en Arc Testnet con USDC de prueba gratis de https://faucet.circle.com, y nada ahí toca dinero real. Cuando todo
funcione de principio a fin, creas el mismo identificador y el mismo producto en [sub3.dev](%PRODUCTION_SITE%) y
cambias un solo ajuste (paso 7). En los ejemplos, ese ajuste es `SUB3_ENVIRONMENT`: `sandbox` (el valor
predeterminado) usa `%SANDBOX_SITE%` y `production` usa `%PRODUCTION_SITE%`; cada uno es la URL base tanto de las
páginas alojadas como de la API. Las URL de los pasos siguientes son las de producción; en el sandbox empiezan con
`%SANDBOX_SITE%`.

## 1. Crea tu identificador y tu producto en el panel

Hazlo tú, con tu propia billetera, aunque un agente de programación escriba el código: tu identificador y tu
producto deciden a dónde va el dinero y quién lo controla. Un agente nunca necesita tu billetera ni su clave.

1. Abre el [panel del sandbox](%SANDBOX_SITE%/dashboard) y conecta tu billetera. Consigue USDC de prueba gratis en
   https://faucet.circle.com: con él pagas la comisión de registro y las tarifas de red, que Arc cobra en USDC.
2. Elige **Registrar un comercio**: tu identificador (`@acme`), tu sitio web y la dirección que recibe los pagos.
3. Crea un producto (`acme/app`) y agrega sus planes, artículos de por vida y paquetes de créditos.

Tu identificador es tu nombre permanente en sub3; cuesta USD 20, una sola vez, y le pertenece a tu billetera. Los
productos van debajo de él, y sus artículos son lo que compran los usuarios. La página del producto en el panel
muestra la frase para tu agente de programación.

Conviene saber esto antes de elegir nombres:

- Los identificadores y las claves de productos y artículos son **permanentes**. Los nombres, los precios, tu sitio
  web y la dirección de cobro se pueden cambiar.
- Los precios están en dólares, con un mínimo de USD 0.10. El precio de un plan es mensual.
- Un producto tiene como máximo 32 artículos. Los artículos se desactivan, nunca se eliminan, y un artículo
  desactivado conserva lo que la gente ya compró.
- Los identificadores se registran por separado en el sandbox y en producción. Registra el tuyo pronto en
  [sub3.dev](%PRODUCTION_SITE%/dashboard) para asegurar el nombre.

<details>
<summary>Avanzado: automatiza la configuración desde la línea de comandos</summary>

Si quieres automatizar la configuración con scripts, la CLI opcional hace lo mismo desde tu propia terminal. Es un
solo archivo que necesita Node 22+ y `viem`, y firma con la clave de tu billetera, así que ejecútala tú y nunca le
des la clave a un agente:

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Cada comando solo simula e imprime lo que haría; agrega `--send` para enviarlo a la red. El recorrido completo está
en [create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Muestra tu logo

Las páginas de inicio de sesión y de pago muestran con quién está tratando el usuario. Para poner ahí tu logo, sirve
este archivo desde el sitio que las abre, en `/.well-known/sub3.json`:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Cualquier sitio tuyo que abra las páginas alojadas y sirva este archivo muestra ahí su propio logo. No tiene que
  ser el sitio web de tu comercio: un identificador puede tener todos los sitios de producto que quieras, cada uno
  con su propio archivo.
- En el sitio web de tu comercio (la URL que registraste), la página de pago muestra además `@acme` con una ✓ de
  verificado; la tarjeta **Verificación de dominio** del panel muestra su estado.
- `logo` es una ruta en el mismo host o una URL `https://` en cualquier host (una CDN, tu sitio principal): PNG,
  JPEG, WebP o SVG, de 256 KB como máximo. El sitio debe estar en HTTPS, así que despliégalo antes de revisar. sub3
  guarda el resultado en caché durante 10 minutos.
- **Nunca cambies el sitio web de tu comercio para que funcione un sitio de producto.** Es tu identidad en la página
  de pago para todas las apps que vendes con ese identificador.

El ejemplo de Node sirve el archivo desde [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs).

## 3. Agrega el inicio de sesión

Copia [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) en tu frontend. Su `openSub3` lleva al
usuario a una página alojada, que lo regresa a tu página con el resultado; `readSub3Result()` lo lee. Con
`redirect: false`, en cambio, abre la página en una ventana emergente y se resuelve con el resultado; en ese caso,
llámalo desde un clic o el navegador bloqueará la ventana.

De [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

El usuario conecta una billetera y firma un mensaje; no le cuesta nada. El resultado es
`{ address, token, expiresAt }`. El usuario vuelve a tu página y `readSub3Result()` lee el resultado de la URL
cuando carga la página. El resultado llega en el fragmento de la URL y reemplaza cualquier `#hash`, así que una app
con enrutamiento por hash (`#/page`) debería usar la ventana emergente.

Envía el token a tu servidor como `Authorization: Bearer <token>` y verifícalo ahí. Es un JWT EdDSA, válido por 7
días, firmado con las claves de `https://sub3.dev/.well-known/jwks.json`. De
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` es el sitio de sub3 (`https://sub3.dev`, o `%SANDBOX_SITE%` en el sandbox); `audience` es el origen
  exacto de tu página: esquema, host y puerto, sin ruta ni diagonal final.
- El id del usuario es `sub`, la dirección de la billetera en minúsculas.
- Un token inválido significa “vuelve a iniciar sesión” (401). Si no se pueden obtener las claves de sub3, responde
  503 y mantén la sesión del usuario.
- No sirvas la página que abre la ventana emergente con `Cross-Origin-Opener-Policy: same-origin`.

## 4. Agrega botones de pago

Un pago es un enlace a `/checkout` con el producto, el artículo y el usuario que inició sesión. De
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` es el número de meses de un plan (12 es un año, que se cobra como 10) o de paquetes; los artículos de por
vida lo ignoran. La página de pago lee la blockchain y decide qué significa el clic:

| La membresía del usuario                                            | La página de pago                                                                 |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ninguna, o vencida                                                  | empieza una membresía nueva ahora                                                 |
| activa, en el mismo plan                                            | la renueva: el tiempo se suma al final                                            |
| activa en un nivel más bajo que este plan, y paga el propio usuario | sube de plan al instante, a precio completo; el resto del plan anterior se pierde |
| cualquier otro caso (no es un nivel más alto, o paga otra persona)  | queda disponible cuando termine la membresía actual                               |

El resultado identifica el pedido (`payer`, `orderId`). **Es solo una señal para actualizar**: envíalo a tu
servidor, que busca el pedido y vuelve a leer el acceso. En el servidor, de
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

## 5. Verifica el acceso en tu servidor

Antes de dar acceso a cualquier cosa de pago, tu servidor consulta
`GET https://sub3.dev/v1/access?product=acme/app&user=0x…`. Es la única verificación de acceso, y la respuesta
contiene todo sobre un usuario y un producto:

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

- **Planes.** El acceso cuenta mientras `start <= now < end`. Lee `tier` y `level`, nunca “lo último que se
  compró”: una mejora de plan reemplaza el plan al instante. `membership` es `null` si el usuario nunca se suscribió.
- **Ciclos de cuota.** Si un plan incluye una cuota mensual, otórgala por cada `cycle.id`. Los ciclos son periodos de
  30 días a partir de `start`; cada ciclo nuevo empieza en cero por sí solo. Una renovación conserva el ciclo
  actual; una mejora de plan inicia uno nuevo, así que la cuota más alta está disponible al instante.
- **De por vida.** `lifetime` lista los artículos de por vida que tiene el usuario.

Convierte la respuesta en las reglas de tu app. Para un muro de pago de todo el sitio, el caso más común, deja pasar
a cualquiera que tenga un plan activo o cualquier artículo de por vida (`paid` abajo); no necesitas claves de
artículos. Usa niveles o claves solo para lo que de verdad cambia entre tus planes. De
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

Guarda la respuesta en caché de 30 a 60 segundos por usuario y léela de nuevo después de un pago; `getAccess` en
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) hace ambas cosas. Si sub3 no puede responder (un tiempo
de espera agotado, un 429 o un 502), la respuesta es desconocida: vuelve a intentarlo y **nunca la trates como “no
pagado”**.

## 6. Vende paquetes de créditos

El pago de un paquete es un comprobante en la blockchain, identificado por `(chainId, contract, payer, orderId)`.
sub3 no lleva saldos: tu servidor suma los `credits` del comprobante al saldo del usuario **exactamente una vez**,
en la misma transacción de base de datos que registra el comprobante. De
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

A veces los usuarios pagan y cierran la ventana antes de que llegue el resultado, o pagan desde otro dispositivo. Al
iniciar sesión y cada vez que el usuario abra su saldo, lista sus pedidos con
`GET /v1/orders?product=acme/app&user=0x…` y acredita cada paquete confirmado por el mismo camino; `syncPacks` en
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) hace esto. Los créditos son cadenas decimales: usa
`BigInt`, nunca `Number`.

## 7. Pasa a producción

El sandbox y producción son redes separadas, con sitios, API, contratos y sesiones distintos. Nada se traslada de
uno a otro: pasar a producción significa repetir el paso 1 en producción y cambiar un solo ajuste.

1. **Prueba de principio a fin en el sandbox.** Inicia sesión, compra cada artículo con USDC de prueba y revisa el
   acceso y los créditos. Para pruebas automatizadas sin billetera, ejecuta tu backend contra la API falsa de sub3 de
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)
   ([cómo](https://sub3.dev/examples/testing/README.md)).
2. **Crea el mismo identificador y el mismo producto en producción.** En el
   [panel de producción](%PRODUCTION_SITE%/dashboard), registra el mismo identificador y crea el producto con la
   misma clave de producto y las mismas claves de artículos. Esto cuesta los USD 20 reales.
3. **Cambia tu app.** Define `SUB3_ENVIRONMENT=production`, que la apunta a `%PRODUCTION_SITE%` en lugar de
   `%SANDBOX_SITE%`. Nada más cambia en el código. Sírvela por HTTPS con tu origen real como audiencia del token
   (`APP_ORIGIN`). El inicio de sesión solo funciona en ese origen exacto: una URL de vista previa, una dirección
   `workers.dev` y un dominio propio son orígenes distintos, así que sirve uno y desactiva o redirige los demás.
4. **Mantenlos separados.** Nunca compartas sesiones, registros contables ni bases de datos entre el sandbox y
   producción: una compra en el sandbox nunca debe desbloquear nada real.
5. **Revisa tu logo** abriendo el inicio de sesión desde tu sitio de producción.

## Siguientes pasos

- [Especificación](https://sub3.dev/spec): el contrato, la API y las páginas alojadas, congelados, en los que se
  basa toda integración.
- [llms.txt](https://sub3.dev/llms.txt): esta integración en un solo archivo para tu agente de programación, con la
  referencia completa de la API.
- [Ejemplo de Node](https://sub3.dev/examples/node/README.md): una app lista para ejecutar con inicio de sesión,
  planes, un artículo de por vida y paquetes de créditos.
- [Ejemplo de Cloudflare](https://sub3.dev/examples/cloudflare/README.md): la misma app en Workers, con un registro
  contable en un Durable Object.
- [Pruebas sin billetera](https://sub3.dev/examples/testing/README.md): una API falsa de sub3 para las pruebas de
  principio a fin de tu backend.
- [Un agente que compra por su cuenta](https://sub3.dev/examples/agent/README.md): una vista previa. Un agente con
  su propia billetera compra un paquete de créditos mediante un enlace x402 cuando tu app le avisa que se le
  acabaron los créditos.
- [Todos los archivos de ejemplo](https://sub3.dev/examples.txt) y [dónde va cada pieza](https://sub3.dev/examples/frameworks.md)
  en React, Vue, Svelte, Next.js y otros frameworks.
