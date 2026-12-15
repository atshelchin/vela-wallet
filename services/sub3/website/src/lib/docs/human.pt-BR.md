# Adicione a sub3 ao seu app

Um guia passo a passo para desenvolvedores. Se um agente de programação vai escrever o código, faça o passo 1 por
conta própria e depois passe ao agente a frase que o painel mostra para o seu produto:

> Adicione a sub3 a este app para o meu produto acme/app, seguindo https://sub3.dev/llms.txt.

O [llms.txt](https://sub3.dev/llms.txt) é esta integração em um único arquivo, feito para agentes. O contrato e a
API em que os dois se baseiam estão congelados na [especificação](https://sub3.dev/spec).

## O que você vai construir

Seus usuários entram com uma carteira cripto e pagam você em USDC na Arc, com uma carteira no celular (escaneando
um QR code) ou uma carteira do navegador. Cada pagamento é dividido on-chain: o preço menos a taxa da sub3
(1% + US$ 0,05) vai direto para a sua carteira na mesma transação, e a sub3 nunca guarda fundos. Seu app abre duas
páginas hospedadas, `/login` e `/checkout`, e seu servidor pergunta a uma API pública o que cada usuário pode usar.
Não há conta, chave de API, SDK nem webhook.

Um produto, como `acme/app`, pode vender três tipos de item:

| Tipo                   | Como funciona                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Plano**              | Mensal, com um nível. 12 meses custam o preço de 10. Cada usuário tem um plano por produto: um nível mais alto é um upgrade que começa na hora; um mais baixo espera o atual vencer. |
| **Vitalício**          | Comprado uma vez, seu para sempre.                                                                                                                                                   |
| **Pacote de créditos** | Pode ser comprado quantas vezes o usuário quiser. Cada pagamento é um comprovante; seu servidor soma esses créditos a um saldo que ele próprio mantém.                               |

**Primeiro o sandbox.** Desenvolva e teste tudo no [sandbox](%SANDBOX_SITE%): ele roda na Arc Testnet com USDC de
teste grátis de https://faucet.circle.com, e nada ali envolve dinheiro real. Quando tudo funcionar de ponta a ponta,
você cria o mesmo identificador e o mesmo produto na [sub3.dev](%PRODUCTION_SITE%) e muda uma configuração (passo 7).
Nos exemplos, essa configuração é `SUB3_ENVIRONMENT`: `sandbox` (o padrão) usa `%SANDBOX_SITE%` e `production` usa
`%PRODUCTION_SITE%`; cada uma é a URL base tanto das páginas hospedadas quanto da API. As URLs dos passos abaixo são
as de produção; no sandbox, elas começam com `%SANDBOX_SITE%`.

## 1. Crie seu identificador e seu produto no painel

Faça isto por conta própria, com sua carteira, mesmo que um agente de programação escreva o código: o identificador e o
produto definem para onde vai o dinheiro e quem tem o controle. Um agente nunca precisa da sua carteira nem da
chave dela.

1. Abra o [painel do sandbox](%SANDBOX_SITE%/dashboard) e conecte sua carteira. Pegue USDC de teste grátis em
   https://faucet.circle.com: ele paga a taxa de registro e as taxas de rede, que a Arc cobra em USDC.
2. Escolha **Registrar vendedor**: seu identificador (`@acme`), seu site e o endereço que recebe os pagamentos.
3. Crie um produto (`acme/app`) e adicione os planos, os itens vitalícios e os pacotes de créditos dele.

O identificador é o seu nome permanente na sub3; custa US$ 20, uma única vez, e pertence à sua carteira. Os produtos
ficam sob ele, e os itens deles são o que os usuários compram. A página do produto no painel mostra a frase para o
seu agente de programação.

Vale saber antes de escolher os nomes:

- Identificadores e chaves de produto e de item são **permanentes**. Nomes, preços, seu site e o endereço de
  recebimento podem mudar.
- Os preços são em dólares, de no mínimo US$ 0,10. O preço de um plano é mensal.
- Um produto tem no máximo 32 itens. Itens são desativados, nunca excluídos, e um item desativado mantém o que as
  pessoas já compraram.
- Os identificadores são registrados separadamente no sandbox e em produção. Registre o seu na
  [sub3.dev](%PRODUCTION_SITE%/dashboard) cedo para garantir o nome.

<details>
<summary>Avançado: automatize a configuração pela linha de comando</summary>

Se você quiser automatizar a configuração com scripts, a CLI opcional faz o mesmo no seu próprio terminal. Ela é um
único arquivo que precisa do Node 22+ e do `viem`, e assina com a chave da sua carteira; por isso, rode-a no seu
terminal e nunca entregue a chave a um agente:

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Cada comando só simula e mostra o que faria; adicione `--send` para transmitir. O passo a passo completo está em
[create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Mostre seu logo

As páginas de login e de checkout mostram ao usuário com quem ele está lidando. Para colocar seu logo nelas, sirva
este arquivo no site que as abre, em `/.well-known/sub3.json`:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Qualquer site seu que abra as páginas hospedadas e sirva este arquivo mostra nelas o próprio logo. Não precisa
  ser o site do seu vendedor: um identificador pode ter quantos sites de produto quiser, cada um com o próprio
  arquivo.
- No site do seu vendedor (a URL que você registrou), o checkout também mostra `@acme` com um ✓ de verificado; o
  card **Verificação de domínio** do painel mostra o status.
- `logo` é um caminho no mesmo host ou uma URL `https://` em qualquer host (uma CDN, seu site principal): PNG, JPEG,
  WebP ou SVG, de até 256 KB. O site precisa estar em HTTPS, então publique antes de verificar. A sub3 guarda o
  resultado em cache por 10 minutos.
- **Nunca mude o site do seu vendedor para fazer um site de produto funcionar.** Ele é a sua identidade no checkout
  de todos os apps que você vende com esse identificador.

O exemplo em Node serve o arquivo em [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs).

## 3. Adicione o login

Copie [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) para o seu frontend. A função
`openSub3` leva o usuário a uma página hospedada, que o traz de volta à sua página com o resultado;
`readSub3Result()` lê esse resultado. Com `redirect: false`, ela abre a página em um pop-up e resolve com o
resultado; nesse caso, chame-a a partir de um clique, senão o navegador bloqueia o pop-up.

Em [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

O usuário conecta uma carteira e assina uma mensagem, sem nenhum custo. O resultado é
`{ address, token, expiresAt }`. O usuário volta para a sua página, e `readSub3Result()` lê o resultado na URL
quando a página carrega. O resultado chega no fragmento da URL e substitui qualquer `#hash`; por isso, um app com
roteamento por hash (`#/page`) deve usar o pop-up.

Envie o token ao seu servidor como `Authorization: Bearer <token>` e verifique-o lá. É um JWT EdDSA, válido por 7
dias, assinado com as chaves em `https://sub3.dev/.well-known/jwks.json`. Em
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` é o site da sub3 (`https://sub3.dev`, ou `%SANDBOX_SITE%` no sandbox); `audience` é a origem exata da sua
  página: esquema, host e porta, sem caminho nem barra no final.
- O id do usuário é `sub`, o endereço da carteira em minúsculas.
- Um token inválido significa “entre novamente” (401). Se não for possível buscar as chaves da sub3, responda 503 e
  mantenha o usuário conectado.
- Não sirva a página que abre o pop-up com `Cross-Origin-Opener-Policy: same-origin`.

## 4. Adicione botões de checkout

Um checkout é um link para `/checkout` com o produto, o item e o usuário conectado. Em
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` é o número de meses de um plano (12 é um ano, cobrado como 10) ou de pacotes; os itens vitalícios o
ignoram. A página de checkout lê a blockchain e decide o que o clique significa:

| O plano do usuário                                              | O checkout                                                                    |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| nenhum, ou vencido                                              | começa um novo plano agora                                                    |
| ativo, no mesmo plano                                           | renova o plano: o tempo é somado ao final                                     |
| ativo em um nível abaixo deste plano, e o próprio usuário paga  | faz o upgrade na hora, pelo preço cheio; o restante do plano antigo é perdido |
| qualquer outro caso (nível não mais alto, ou outra pessoa paga) | fica disponível depois que o plano atual terminar                             |

O resultado identifica o pedido (`payer`, `orderId`). **Ele é só um sinal para atualizar**: envie-o ao seu
servidor, que consulta o pedido e lê o acesso de novo. No servidor, em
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

## 5. Verifique o acesso no seu servidor

Antes de liberar qualquer coisa paga, seu servidor consulta
`GET https://sub3.dev/v1/access?product=acme/app&user=0x…`. É a única verificação de direitos de acesso, e a
resposta traz tudo sobre um usuário e um produto:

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

- **Planos.** O acesso vale enquanto `start <= now < end`. Leia `tier` e `level`, nunca “a última coisa comprada”:
  um upgrade substitui o plano na hora. `membership` é `null` se o usuário nunca contratou um plano.
- **Ciclos de cota.** Se um plano inclui uma cota mensal, conceda-a por `cycle.id`. Os ciclos são períodos de 30
  dias contados a partir de `start`; cada novo ciclo começa do zero sozinho. Uma renovação mantém o ciclo atual; um
  upgrade começa um novo, então a cota maior fica disponível na hora.
- **Vitalício.** `lifetime` lista os itens vitalícios que o usuário tem.

Transforme a resposta nas regras do seu app. Para um paywall no site inteiro, o caso mais comum, libere qualquer
pessoa com um plano ativo ou qualquer item vitalício (`paid` abaixo); não é preciso nenhuma chave de item. Use
níveis ou chaves só para o que realmente muda entre seus planos. Em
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

Guarde a resposta em cache por 30 a 60 segundos por usuário e leia de novo, sem cache, depois de um checkout;
`getAccess` em [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) faz as duas coisas. Se a sub3 não
conseguir responder (um timeout, um 429 ou um 502), a resposta é desconhecida: tente de novo e **nunca trate isso
como “não pago”**.

## 6. Venda pacotes de créditos

O pagamento de um pacote é um comprovante on-chain, identificado por `(chainId, contract, payer, orderId)`. A sub3
não guarda saldos: seu servidor soma os `credits` do comprovante ao saldo do usuário **exatamente uma vez**, na
mesma transação de banco de dados que registra o comprovante. Em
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

Às vezes o usuário paga e fecha a janela antes de o resultado chegar, ou paga em outro dispositivo. No login e
sempre que o usuário abrir o próprio saldo, liste os pedidos dele com
`GET /v1/orders?product=acme/app&user=0x…` e credite cada pacote confirmado pelo mesmo caminho; `syncPacks` em
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) faz isso. Os créditos são strings decimais: use
`BigInt`, nunca `Number`.

## 7. Entre em produção

O sandbox e a produção são redes separadas, com sites, APIs, contratos e sessões separados. Nada é levado de um
para o outro: entrar em produção significa refazer o passo 1 em produção e mudar uma configuração.

1. **Teste de ponta a ponta no sandbox.** Entre, compre cada item com USDC de teste e confira o acesso e os
   créditos. Para testes automatizados sem carteira, rode seu backend contra a API falsa da sub3 em
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)
   ([como usar](https://sub3.dev/examples/testing/README.md)).
2. **Crie o mesmo identificador e o mesmo produto em produção.** No [painel de produção](%PRODUCTION_SITE%/dashboard),
   registre o mesmo identificador e crie o produto com a mesma chave de produto e as mesmas chaves de item. Aqui, a taxa
   de US$ 20 é paga em USDC real.
3. **Mude o seu app.** Defina `SUB3_ENVIRONMENT=production`, que o aponta para `%PRODUCTION_SITE%` em vez de
   `%SANDBOX_SITE%`. Nada mais muda no código. Sirva o app por HTTPS, com a sua origem real como audience do token
   (`APP_ORIGIN`). O login só funciona nessa origem exata: uma URL de preview, um endereço `workers.dev` e um domínio
   próprio são origens diferentes; então sirva uma delas e desative ou redirecione as outras.
4. **Mantenha tudo separado.** Nunca compartilhe sessões, registros contábeis ou bancos de dados entre o sandbox e a
   produção: uma compra no sandbox nunca pode liberar nada real.
5. **Confira seu logo** abrindo o login a partir do seu site de produção.

## Próximos passos

- [Especificação](https://sub3.dev/spec): o contrato, a API e as páginas hospedadas, congelados, em que toda
  integração se baseia.
- [llms.txt](https://sub3.dev/llms.txt): esta integração em um único arquivo para o seu agente de programação, com a
  referência completa da API.
- [Exemplo em Node](https://sub3.dev/examples/node/README.md): um app pronto para rodar, com login, planos, um item
  vitalício e pacotes de créditos.
- [Exemplo para Cloudflare](https://sub3.dev/examples/cloudflare/README.md): o mesmo app em Workers, com o registro
  contábil em um Durable Object.
- [Testes sem carteira](https://sub3.dev/examples/testing/README.md): uma API falsa da sub3 para os testes de ponta a
  ponta do seu backend.
- [Um agente que compra sozinho](https://sub3.dev/examples/agent/README.md): uma prévia. Um agente com a própria
  carteira compra um pacote de créditos por um link x402 quando o seu app avisa que os créditos dele acabaram.
- [Todos os arquivos de exemplo](https://sub3.dev/examples.txt) e [onde cada parte se encaixa](https://sub3.dev/examples/frameworks.md)
  em React, Vue, Svelte, Next.js e outros frameworks.
