# Подключение sub3 к вашему приложению

Пошаговое руководство для разработчиков. Если код пишет ИИ-агент, выполните шаг 1 сами, а затем передайте агенту
фразу, которую панель управления показывает для вашего продукта:

> Добавь sub3 в это приложение для моего продукта acme/app по инструкции https://sub3.dev/llms.txt.

[llms.txt](https://sub3.dev/llms.txt) — вся эта интеграция в одном файле, для агентов. Контракт и API, на которые
опираются оба документа, зафиксированы в [спецификации](https://sub3.dev/spec).

## Что вы создадите

Пользователи входят через криптокошелёк и платят вам в USDC в сети Arc — с кошелька на телефоне (отсканировав
QR-код) или из браузерного кошелька. Каждый платёж делится прямо в блокчейне: цена за вычетом комиссии sub3
(1 % + 0,05 $) приходит на ваш кошелёк в той же транзакции, а sub3 никогда не хранит средства. Ваше приложение
открывает две размещённые на sub3 страницы, `/login` и `/checkout`, а ваш сервер спрашивает у одного публичного API,
чем может пользоваться каждый пользователь. Ни аккаунта, ни API-ключа, ни SDK, ни вебхуков.

Продукт, например `acme/app`, может продавать позиции трёх типов:

| Тип                   | Как это работает                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Тариф**             | Ежемесячная подписка с уровнем. 12 месяцев стоят как 10. У пользователя один тариф на продукт: переход на более высокий уровень начинает действовать сразу, на более низкий — после окончания текущего. |
| **Бессрочный доступ** | Покупается один раз, остаётся навсегда.                                                                                                                                                                 |
| **Пакет кредитов**    | Покупается сколько угодно раз. Каждый платёж — это квитанция; ваш сервер зачисляет её кредиты на баланс, который ведёт сам.                                                                             |

**Сначала песочница.** Соберите и протестируйте всё в [песочнице](%SANDBOX_SITE%): она работает в Arc Testnet с
бесплатными тестовыми USDC с https://faucet.circle.com, и настоящие деньги там не участвуют. Когда всё заработает от
начала до конца, создайте те же имя и продукт на [sub3.dev](%PRODUCTION_SITE%) и переключите одну настройку (шаг 7).
В примерах эта настройка — `SUB3_ENVIRONMENT`: `sandbox` (по умолчанию) использует `%SANDBOX_SITE%`, `production` —
`%PRODUCTION_SITE%`; каждый из них — базовый URL и размещённых страниц, и API. Адреса в шагах ниже даны для боевого
режима; в песочнице они начинаются с `%SANDBOX_SITE%`.

## 1. Создайте имя и продукт в панели управления

Сделайте это сами, со своего кошелька, даже если код пишет ИИ-агент: имя продавца и продукт определяют, куда идут
деньги и кто ими распоряжается. Агенту никогда не нужен ваш кошелёк или его ключ.

1. Откройте [панель управления в песочнице](%SANDBOX_SITE%/dashboard) и подключите кошелёк. Получите бесплатные
   тестовые USDC на https://faucet.circle.com: ими оплачиваются регистрация и комиссии сети, которые Arc берёт в USDC.
2. Выберите **Зарегистрировать продавца** и укажите имя (`@acme`), свой сайт и адрес для получения платежей.
3. Создайте продукт (`acme/app`) и добавьте в него тарифы, бессрочный доступ и пакеты кредитов.

Имя продавца — ваше постоянное имя в sub3; оно стоит 20 $ один раз и принадлежит вашему кошельку. Продукты
размещаются под ним, а их позиции — это то, что покупают пользователи. На странице продукта в панели управления
есть фраза для вашего ИИ-агента.

Что стоит знать, прежде чем выбирать названия:

- Имя продавца, ключи продуктов и позиций — **постоянные**. Названия, цены, сайт и адрес для получения платежей
  можно менять.
- Цены указываются в долларах, не меньше 0,10 $. Цена тарифа — за месяц.
- В продукте может быть не больше 32 позиций. Позиции отключаются, но никогда не удаляются, а отключённая позиция
  сохраняет всё, что люди уже купили.
- В песочнице и в боевом режиме имена регистрируются отдельно. Зарегистрируйте своё на
  [sub3.dev](%PRODUCTION_SITE%/dashboard) заранее, чтобы закрепить его за собой.

<details>
<summary>Для продвинутых: настройка из командной строки</summary>

Если вы хотите автоматизировать настройку, необязательный CLI делает то же самое из вашего терминала. Это один
файл, которому нужны Node 22+ и `viem`, и он подписывает транзакции ключом вашего кошелька, поэтому запускайте его
сами и никогда не отдавайте ключ агенту:

```sh
curl -fsSO https://sub3.dev/sub3.mjs && npm install viem
export SUB3_ENVIRONMENT=sandbox   # then production when you go live
export SUB3_PRIVATE_KEY=0x…       # the merchant owner's wallet; never put it in a prompt or a file in git
node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress
node sub3.mjs product create acme/app --name "Acme App" \
  --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever --pack credits:5:1000:"1000 credits"
```

Каждая команда только симулирует действие и выводит, что она сделала бы; чтобы отправить транзакцию в сеть,
добавьте `--send`. Подробное описание — в [create-product.md](https://sub3.dev/examples/create-product.md).

</details>

## 2. Покажите свой логотип

Страницы входа и оплаты показывают пользователю, с кем он имеет дело. Чтобы там появился ваш логотип, отдавайте
этот файл с сайта, который их открывает, по адресу `/.well-known/sub3.json`:

```json
{ "merchant": "acme", "logo": "/logo.svg" }
```

- Любой ваш сайт, который открывает размещённые страницы и отдаёт этот файл, показывает там свой логотип. Это не
  обязательно сайт продавца: у одного имени может быть сколько угодно сайтов продуктов, у каждого — свой файл.
- На сайте продавца (URL, указанный при регистрации) страница оплаты дополнительно показывает `@acme` с отметкой
  подтверждения ✓; статус виден в карточке **Подтверждение домена** в панели управления.
- `logo` — путь на том же хосте или URL `https://` на любом хосте (CDN, ваш основной сайт): PNG, JPEG, WebP или
  SVG, не больше 256 КБ. Сайт должен работать по HTTPS, поэтому сначала разверните его, а потом проверяйте. sub3
  кеширует результат на 10 минут.
- **Никогда не меняйте сайт продавца ради сайта продукта.** По нему вас узнают на странице оплаты во всех
  приложениях, которые вы продаёте под этим именем.

Пример на Node отдаёт файл из [`node/app.mjs`](https://sub3.dev/examples/node/app.mjs).

## 3. Добавьте вход

Скопируйте [`node/public/sub3.js`](https://sub3.dev/examples/node/public/sub3.js) во фронтенд. Его функция `openSub3`
отправляет пользователя на размещённую страницу, а та возвращает его на вашу страницу с результатом; `readSub3Result()`
читает этот результат. С `redirect: false` страница открывается во всплывающем окне, а промис разрешается
результатом; в этом случае вызывайте функцию по клику, иначе браузер заблокирует окно.

Из [`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}
```

Пользователь подключает кошелёк и подписывает сообщение — это бесплатно. Результат: `{ address, token, expiresAt }`.
Пользователь возвращается на вашу страницу, и при её загрузке `readSub3Result()` читает результат из URL. Результат
приходит во фрагменте URL и заменяет любой `#hash`, поэтому приложению с hash-маршрутизацией (`#/page`) лучше
использовать всплывающее окно.

Отправьте токен на сервер в заголовке `Authorization: Bearer <token>` и проверьте его там. Это EdDSA JWT, он
действует 7 дней и подписан ключами из `https://sub3.dev/.well-known/jwks.json`. Из
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) (`npm install jose`):

```js
const { payload } = await jwtVerify(token, keys.get(config.api), {
	algorithms: ['EdDSA'],
	issuer: config.site,
	audience: config.origin
});
```

- `issuer` — сайт sub3 (`https://sub3.dev` или `%SANDBOX_SITE%` в песочнице); `audience` — точный origin вашей
  страницы: схема, хост и порт, без пути и без завершающего слеша.
- Идентификатор пользователя — `sub`, адрес кошелька в нижнем регистре.
- Недействительный токен означает «войдите снова» (401). Если ключи sub3 получить не удаётся, отвечайте 503 и не
  завершайте сессию пользователя.
- Не отдавайте страницу, которая открывает всплывающее окно, с заголовком `Cross-Origin-Opener-Policy: same-origin`.

## 4. Добавьте кнопки оплаты

Оплата — это ссылка на `/checkout` с продуктом, позицией и вошедшим пользователем. Из
[`node/public/app.js`](https://sub3.dev/examples/node/public/app.js):

```js
// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}
```

`units` — количество месяцев для тарифа (12 — это год, который оплачивается как 10) или количество пакетов; для
бессрочного доступа параметр не учитывается. Страница оплаты читает блокчейн и решает, что означает клик:

| Подписка пользователя                                            | Страница оплаты                                                               |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| нет или истекла                                                  | оформляет новую подписку с этого момента                                      |
| действует, тот же тариф                                          | продлевает её: время добавляется в конец                                      |
| действует на уровне ниже этого тарифа, и платит сам пользователь | сразу переводит на тариф выше по полной цене; остаток старого тарифа теряется |
| любой другой случай (уровень не выше или платит кто-то другой)   | будет доступна после окончания текущей подписки                               |

Результат указывает заказ (`payer`, `orderId`). **Это лишь сигнал обновить данные**: отправьте его на сервер, который
найдёт заказ и заново прочитает доступ. На сервере, из [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs):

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

## 5. Проверяйте доступ на сервере

Перед любым платным действием сервер запрашивает `GET https://sub3.dev/v1/access?product=acme/app&user=0x…`. Это
единственная проверка прав, и ответ содержит всё об одном пользователе и продукте:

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

- **Тарифы.** Доступ действует, пока `start <= now < end`. Читайте `tier` и `level`, а не «последнюю покупку»:
  переход на тариф выше заменяет тариф сразу. `membership` равен `null`, если пользователь никогда не оформлял
  подписку.
- **Циклы квот.** Если тариф включает месячную квоту, выдавайте её по `cycle.id`. Циклы — это 30-дневные периоды от
  `start`; новый цикл сам начинается с нуля. Продление сохраняет текущий цикл, а переход на тариф выше начинает
  новый, поэтому увеличенная квота доступна сразу.
- **Бессрочный доступ.** В `lifetime` перечислены бессрочные позиции, которыми владеет пользователь.

Превратите ответ в правила вашего приложения. Для платного доступа ко всему сайту — самого частого случая — пускайте
всех, у кого есть действующий тариф или любая бессрочная позиция (`paid` ниже); ключи позиций не нужны. Уровни или
ключи используйте только там, где ваши тарифы действительно различаются. Из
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

Кешируйте ответ на 30–60 секунд для каждого пользователя и читайте его заново после оплаты; `getAccess` в
[`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs) делает и то и другое. Если sub3 не может ответить
(тайм-аут, 429 или 502), ответ неизвестен: повторите запрос и **никогда не считайте это «не оплачено»**.

## 6. Продавайте пакеты кредитов

Платёж за пакет — это квитанция в блокчейне с идентификатором `(chainId, contract, payer, orderId)`. sub3 не ведёт
балансы: ваш сервер зачисляет `credits` из квитанции на баланс пользователя **ровно один раз**, в той же транзакции
базы данных, которая записывает квитанцию. Из [`node/ledger.mjs`](https://sub3.dev/examples/node/ledger.mjs):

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

Бывает, что пользователь платит и закрывает окно до прихода результата или платит с другого устройства. При входе
и всякий раз, когда пользователь открывает свой баланс, запрашивайте его заказы через
`GET /v1/orders?product=acme/app&user=0x…` и зачисляйте каждый подтверждённый пакет тем же способом; это делает
`syncPacks` в [`node/sub3.mjs`](https://sub3.dev/examples/node/sub3.mjs). Кредиты передаются десятичными строками:
используйте `BigInt`, а не `Number`.

## 7. Переход в боевой режим

Песочница и боевой режим — отдельные сети с отдельными сайтами, API, контрактами и сессиями. Ничего не переносится:
чтобы перейти в боевой режим, нужно повторить шаг 1 в боевом режиме и переключить одну настройку.

1. **Протестируйте всё от начала до конца в песочнице.** Войдите, купите каждую позицию за тестовые USDC и проверьте
   доступ и кредиты. Для автотестов без кошелька запускайте бэкенд с имитацией API sub3 из
   [`testing/fake-sub3.mjs`](https://sub3.dev/examples/testing/fake-sub3.mjs)
   ([как это сделать](https://sub3.dev/examples/testing/README.md)).
2. **Создайте те же имя и продукт в боевом режиме.** В [панели управления боевого режима](%PRODUCTION_SITE%/dashboard)
   зарегистрируйте то же имя и создайте продукт с теми же ключами продукта и позиций. Это стоит настоящие 20 $.
3. **Переключите приложение.** Задайте `SUB3_ENVIRONMENT=production`: приложение начнёт обращаться к
   `%PRODUCTION_SITE%` вместо `%SANDBOX_SITE%`. Больше в коде ничего не меняется. Отдавайте приложение по HTTPS, с
   вашим настоящим origin в качестве audience токена (`APP_ORIGIN`). Вход работает только на этом точном origin: URL
   превью, адрес `workers.dev` и собственный домен — это разные origin, поэтому оставьте один, а остальные отключите
   или перенаправьте.
4. **Держите их раздельно.** Никогда не используйте общие сессии, журналы учёта или базы данных для песочницы и
   боевого режима: покупка в песочнице ни в коем случае не должна открывать доступ к чему-то настоящему.
5. **Проверьте логотип**, открыв вход с вашего боевого сайта.

## Что дальше

- [Спецификация](https://sub3.dev/spec): зафиксированные контракт, API и размещённые страницы, на которые опирается
  любая интеграция.
- [llms.txt](https://sub3.dev/llms.txt): вся интеграция в одном файле для вашего ИИ-агента, с полным справочником по
  API.
- [Пример на Node](https://sub3.dev/examples/node/README.md): готовое к запуску приложение со входом, тарифами,
  бессрочной позицией и пакетами кредитов.
- [Пример на Cloudflare](https://sub3.dev/examples/cloudflare/README.md): то же приложение на Workers с журналом
  учёта на Durable Object.
- [Тестирование без кошелька](https://sub3.dev/examples/testing/README.md): имитация API sub3 для сквозных тестов
  вашего бэкенда.
- [Агент, который покупает сам](https://sub3.dev/examples/agent/README.md): предварительная версия. Агент со своим
  кошельком покупает пакет кредитов по ссылке x402, когда ваше приложение сообщает, что кредиты закончились.
- [Все файлы примеров](https://sub3.dev/examples.txt) и [где что размещать](https://sub3.dev/examples/frameworks.md)
  в React, Vue, Svelte, Next.js и других фреймворках.
