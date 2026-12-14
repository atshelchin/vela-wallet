// The page. It leads a first-time reader through the integration one step at a time (sign in, read access, buy,
// see the access change, use it), and shows everything at once to those who ask. What to copy is in sub3.js;
// here, signIn, buy and receive are the three functions that talk to sub3's hosted pages and to the backend.
import { checkoutPath, openSub3 as openPage, readSub3Result } from './sub3.js';
import {
	GAP,
	LOCALE,
	clock,
	day,
	docsPath,
	languageMenu,
	list,
	money,
	nodes,
	number,
	offerLanguage,
	ready,
	t,
	translate,
	withLang
} from './i18n.js';

// The page's language (i18n.js), before anything is shown. sub3's pages speak it too: openSub3 adds ?lang=.
await ready;
translate();
const openSub3 = (path, options) => openPage(withLang(path), options);

const $ = (id) => document.getElementById(id);
// The app may be served under a path (demo.sub3.dev/sandbox): its API and its session belong to that path.
const BASE = location.pathname.replace(/\/[^/]*$/, '');
const SESSION = `session${BASE}`;
const GUIDE = `guide${BASE}`; // how far this tab is through the steps
const VIEW = `view${BASE}`; // 'all' once the reader asked for everything at once
let token = sessionStorage.getItem(SESSION);
let config;
let account;
let busy = false;

// The guide. `step` is the one being read (6: finished). `before` and `after` are the account around the last
// checkout and `order` is what it returned, so step 4 can show what the payment changed.
let guide = { step: 1, ...stored(GUIDE) };
let view = localStorage.getItem(VIEW) === 'all' ? 'all' : 'guide';
const opened = new Set(); // finished steps the reader opened again
let outcome = null; // the last run of the paid feature
let lastOrder = null; // the order the backend was last asked to check
let lastKey = null; // the Idempotency-Key of the last run
let landed = 0; // the step to bring into view when this load came back from sub3's page

function stored(key) {
	try {
		return JSON.parse(sessionStorage.getItem(key)) ?? {};
	} catch {
		return {};
	}
}
const keep = () => sessionStorage.setItem(GUIDE, JSON.stringify(guide));

async function api(path, body, headers = {}) {
	if (body?.order) lastOrder = body.order;
	const response = await fetch(BASE + path, {
		method: body ? 'POST' : 'GET',
		headers: {
			...(token && { Authorization: `Bearer ${token}` }),
			...(body && { 'Content-Type': 'application/json' }),
			...headers
		},
		body: body && JSON.stringify(body)
	});
	const data = await response.json().catch(() => ({}));
	if (response.status === 401) signOut(); // only a 401 signs out; a 503 keeps the session
	if (!response.ok)
		throw Object.assign(
			new Error(data.error ?? t('errors.serverAnswered', { status: response.status })),
			{
				status: response.status
			}
		);
	return data;
}

// The popup or redirect result is only a hint: the backend looks the order up and decides.
async function receive(result) {
	if (result.token) {
		token = result.token;
		sessionStorage.setItem(SESSION, token);
		account = await api('/api/refresh', {});
		return;
	}
	const order = { payer: result.payer, orderId: result.orderId };
	for (let attempt = 0; attempt < 20; attempt++) {
		account = await api('/api/refresh', { order });
		if (!account.pending) return;
		$('notice').textContent = t('notice.confirming');
		render();
		await new Promise((done) => setTimeout(done, 3000));
	}
	$('notice').textContent = t('notice.stillConfirming');
}

function signOut() {
	token = null;
	account = null;
	outcome = null;
	guide = { step: 1 };
	opened.clear();
	sessionStorage.removeItem(SESSION);
	sessionStorage.removeItem(GUIDE);
}

const options = () => ({ site: config.site, redirect: !$('popup').checked });

// Sign in from a click. merchant=acme lets the page show your site's logo (from its /.well-known/sub3.json).
async function signIn() {
	const handle = config.product.split('/')[0];
	await receive(await openSub3(`/login?merchant=${handle}`, options()));
}

// Buy from a click. The checkout page chooses purchase, renewal or upgrade from the chain.
async function buy(item, units) {
	const path = checkoutPath(config.product, item.key, { units, user: account.user });
	await receive(await openSub3(path, options()));
}

// From a click on an item. The account is remembered first, so that step 4 can show what the payment changed.
// With redirects the page leaves inside buy(), and the rest happens in start() after the return.
async function purchase(item, units) {
	await run(async () => {
		guide.before = snapshot(account);
		guide.item = item.key;
		keep();
		await buy(item, units);
		paid();
	});
	if (view === 'guide' && guide.step === 4) show(4);
}

// After receive() has handled a checkout result: the backend has looked the order up and re-read access.
function paid() {
	guide.order = lastOrder;
	guide.settled = !account.pending;
	guide.after = snapshot(account);
	guide.bought = guide.item;
	if (view === 'guide' && guide.step === 3) guide.step = 4;
	keep();
	outcome = null;
	log(t('log.checkout'), t('log.checkoutDetail', { item: nameOf(guide.item) }));
	logAccess(t('log.afterPayment'));
	if (guide.settled && (view === 'all' || guide.step !== 4))
		notify(t('notice.paymentConfirmed', { item: nameOf(guide.item) }));
}

function signedIn() {
	if (guide.step < 2) guide.step = 2;
	keep();
	log(t('log.signedIn'), t('log.signedInDetail'));
	logAccess(t('log.askedAccess'));
}

// A small element helper: el('p', 'detail', 'text', child…)
function el(tag, className, ...children) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	node.append(...children.filter((c) => c !== null && c !== undefined && c !== ''));
	return node;
}

function link(text, href) {
	const a = el('a', '', text);
	a.href = href;
	return a;
}

const short = (address) => `${address.slice(0, 6)}…${address.slice(-4)}`;
const nameOf = (key) => config.items.find((item) => item.key === key)?.name ?? key;
const sells = (kind) => config.items.some((item) => item.kind === kind);
// The step the guide is on: signing in comes first, and nothing later can be shown without the account.
const current = () => (!token ? 1 : !account ? 2 : Math.max(guide.step, 2));
// Where this page asks sub3 to send the user back to (with redirects).
const back = () =>
	$('popup').checked ? '' : `&return=${location.origin}${location.pathname}${location.search}`;
// A request in the developer notes: the first part on one line, each further part on its own.
const showCall = (id, first, ...more) =>
	$(id).replaceChildren(el('span', '', first), ...more.map((part) => el('span', 'more', part)));
// A GET with one parameter to a line.
const showUrl = (id, url) => showCall(id, ...`GET ${url}`.split(/(?=[?&])/));

const snapshot = ({ tier, end, allowance, credits, lifetime }) => ({
	tier,
	end,
	allowance,
	credits,
	lifetime
});

// The account in the user's words, row by row: [key, value]. Plan and lifetime come from sub3 (GET /v1/access);
// the allowance left and the credits are this app's own ledger, and how much a tier gets is its own rule
// (config.mjs).
function facts(a) {
	const per = a.tier && config.rules.allowances[a.tier];
	const left = per
		? t('account.allowanceOf', { count: a.allowance, per: number(per) })
		: t('account.allowanceLeft', { count: a.allowance });
	const credits = number(a.credits);
	return [
		[
			'plan',
			a.tier
				? t('account.planUntil', { plan: nameOf(a.tier), date: day(a.end) })
				: t('account.nonePlan')
		],
		['allowance', a.tier ? left : t('account.noneAllowance')],
		[
			'credits',
			a.waiting ? t('account.creditsConfirming', { credits, count: a.waiting }) : credits
		],
		['lifetime', a.lifetime.length ? list(a.lifetime.map(nameOf)) : t('account.noneLifetime')]
	];
}

// Only the rows that mean something for this product and this user.
function relevant(key) {
	if (key === 'plan') return sells('tier') || Boolean(account.tier);
	if (key === 'allowance') return Boolean(account.tier);
	if (key === 'credits') return sells('pack') || account.credits !== '0';
	return sells('lifetime') || account.lifetime.length > 0;
}

// What a tier button does, given the current membership (the checkout page enforces the same rules):
// subscribe, renew, upgrade, or nothing until the current plan ends (after).
function tierAction(item) {
	if (!account?.tier) return 'subscribe';
	if (account.tier === item.key) return 'renew';
	const level = config.items.find((i) => i.key === account.tier)?.level ?? account.level;
	if (item.level > level) return 'upgrade';
	return 'after';
}

function buyButton(label, item, units, enabled = true) {
	const b = el('button', 'btn', label);
	b.type = 'button';
	b.setAttribute('aria-describedby', `item-${item.key}`);
	b.disabled = busy || !account || !enabled;
	b.onclick = () => purchase(item, units);
	return b;
}

// One item of the product. The guide offers one button each; the full view also offers a year and five packs.
function itemRow(item, all) {
	const name = el('strong', '', item.name);
	name.id = `item-${item.key}`;
	let price = 'shop.price';
	let detail;
	let state = '';
	let buttons;
	if (item.kind === 'tier') {
		const action = tierAction(item);
		const premium = item.level >= config.rules.premiumLevel;
		price = 'shop.priceMonthly';
		detail = t(premium ? 'shop.tierRunsPremium' : 'shop.tierRuns', {
			count: config.rules.allowances[item.key]
		});
		if (all) detail += GAP + t('shop.tierYear', { price: money((item.price * 10).toFixed(2)) });
		if (account?.tier === item.key) state = t('shop.yourPlan', { date: day(account.end) });
		if (action === 'after')
			buttons = [buyButton(t('shop.after', { date: day(account.end) }), item, 1, false)];
		else if (all)
			buttons = [
				buyButton(t(`shop.${action}1`), item, 1),
				buyButton(t(`shop.${action}12`), item, 12)
			];
		else buttons = [buyButton(t(`shop.${action}`), item, 1)];
	} else if (item.kind === 'lifetime') {
		const owned = account?.lifetime.includes(item.key);
		price = 'shop.priceOnce';
		detail = t('shop.lifetimeDetail');
		if (owned) state = t('shop.owned');
		buttons = [buyButton(t(owned ? 'shop.ownedButton' : 'shop.buy'), item, 1, !owned)];
	} else {
		// The name often says how many already ("1000 credits").
		const cost = config.rules.actionCost;
		detail = item.name.includes(item.credits)
			? t('shop.perRun', { count: cost })
			: t('shop.packDetail', { count: item.credits, cost: number(cost) });
		buttons = [buyButton(t('shop.buy'), item, 1)];
		if (all) buttons.push(buyButton(t('shop.buy5'), item, 5));
	}
	return el(
		'li',
		'item',
		name,
		el('span', 'price', ...nodes(price, { price: money(item.price) })),
		el('span', 'detail', detail),
		state && el('span', 'state', state),
		el('span', 'actions', ...buttons)
	);
}

// Which network this page is on. A deployment serving both (examples/cloudflare, SUB3_SANDBOX_PATH) lists them, and
// the name becomes a switch: each network is its own page, with its own session and ledger.
function showNetworks() {
	const label = (environment) =>
		t(['production', 'sandbox'].includes(environment) ? `network.${environment}` : 'network.local');
	if (!config.networks) {
		$('environment').textContent = label(config.environment);
		return;
	}
	$('environment').replaceChildren(
		...Object.entries(config.networks).map(([environment, path]) => {
			const a = link(label(environment), path + (LOCALE === 'en' ? '' : `?lang=${LOCALE}`));
			if (environment === config.environment) a.setAttribute('aria-current', 'page');
			return a;
		})
	);
}

// The parts of the page that depend only on the configuration: the network, what a visitor needs, the links.
function setUp() {
	showNetworks();
	const local = config.environment === 'local';
	const home = local ? config.site : 'https://sub3.dev';
	const faucet = 'https://faucet.circle.com';
	const sandbox =
		config.networks?.sandbox &&
		config.networks.sandbox + (LOCALE === 'en' ? '' : `?lang=${LOCALE}`);
	if (config.environment === 'sandbox') {
		$('needs').append(...nodes('setup.needsSandbox', { href: faucet }));
		$('funds').append(...nodes('setup.fundsSandbox', { href: faucet }));
	} else if (config.environment === 'production') {
		$('needs').append(...nodes('setup.needsMainnet'));
		$('funds').append(...nodes('setup.fundsMainnet'));
		if (sandbox) {
			$('needs').append(GAP, ...nodes('setup.needsTrySandbox', { href: sandbox }));
			$('funds').append(GAP, ...nodes('setup.fundsSwitch', { href: sandbox }));
		}
	} else {
		$('needs').append(...nodes('setup.needsLocal'));
		$('funds').hidden = true;
	}
	showUrl('call-products', `${config.api}/v1/products/${config.product}`);
	$('prompt').textContent = t('next.prompt', { url: `${home}/llms.txt` });
	// sub3.dev's pages in this page's language: the guide at /ja/docs, the dashboard with ?lang=.
	const dashboard = (local ? home : 'https://sub3.dev/sandbox') + withLang('/dashboard');
	for (const [id, href] of [
		['link-dashboard', dashboard],
		['link-docs', home + docsPath()],
		['foot-docs', home + docsPath()],
		...(local
			? [
					['foot-llms', `${home}/llms.txt`],
					['link-source', `${home}/examples/node/README.md`],
					['foot-source', `${home}/examples/node/README.md`]
				]
			: [])
	])
		$(id).href = href;
}

// The line a finished step keeps showing.
function summary(step) {
	if (step === 1)
		return account
			? t('summary.signedInAs', { address: short(account.user) })
			: t('summary.signedIn');
	if (step === 2) {
		if (!account) return '';
		const has = [];
		if (account.tier)
			has.push(t('summary.planLeft', { plan: nameOf(account.tier), count: account.allowance }));
		else if (sells('tier')) has.push(t('summary.noPlan'));
		if (account.lifetime.length) has.push(list(account.lifetime.map(nameOf)));
		if (relevant('credits')) has.push(t('summary.credits', { count: account.credits }));
		return has.join(' · ') || t('summary.nothingBought');
	}
	if (step === 3)
		return guide.bought
			? t('summary.bought', { item: nameOf(guide.bought) })
			: t('summary.skipped');
	if (step === 4)
		return t(
			!guide.order ? 'summary.skipped' : guide.settled ? 'summary.confirmed' : 'summary.confirming'
		);
	return guide.ran ? t('summary.ran', { count: guide.ran }) : t('summary.skipped');
}

// A step's heading row. Only a finished step opens and closes, so only then is the row a button.
function headOf(section, toggles) {
	const old = section.querySelector('.step-head');
	if ((old.tagName === 'BUTTON') === toggles) return old;
	const head = el(toggles ? 'button' : 'div', 'step-head', ...old.childNodes);
	if (toggles) {
		const step = Number(section.dataset.step);
		head.type = 'button';
		head.setAttribute('aria-controls', `body-${step}`);
		head.onclick = () => {
			if (!opened.delete(step)) opened.add(step);
			render();
		};
	}
	old.replaceWith(head);
	return head;
}

function renderSteps(now, all) {
	for (const section of document.querySelectorAll('.step')) {
		const step = Number(section.dataset.step);
		const state = all ? 'plain' : step < now ? 'done' : step === now ? 'current' : 'todo';
		const open = all || step === now || (state === 'done' && opened.has(step));
		section.className = `step ${state}${open ? ' open' : ''}`;
		const head = headOf(section, state === 'done');
		if (state === 'done') head.setAttribute('aria-expanded', String(open));
		section.querySelector('.step-body').hidden = !open;
		section.querySelector('.step-n').textContent = state === 'done' ? '✓' : step;
		section.querySelector('.sr').textContent = all
			? ''
			: `${t(state === 'done' ? 'step.srDone' : 'step.sr', { step })} `;
		section.querySelector('.step-summary').textContent = state === 'done' ? summary(step) : '';
	}
}

function renderAccount() {
	const rows = account ? facts(account).filter(([key]) => relevant(key)) : [];
	$('account').replaceChildren(
		...rows.flatMap(([key, value]) => [el('dt', '', t(`account.${key}`)), el('dd', '', value)])
	);
	$('account').hidden = !rows.length;
	let note = '';
	if (!token) note = t('account.signInFirst');
	else if (!account) note = t(busy ? 'page.loading' : 'account.loadFailed');
	else if (!rows.length) note = t('shop.nothingForSale');
	$('account-note').textContent = note;
	$('account-note').hidden = !note;
	$('refresh').textContent = t(token && !account ? 'step2.tryAgain' : 'step2.refresh');
	$('refresh').hidden = !token;
	$('refresh').disabled = busy;
	$('to-buy').disabled = busy || !account;
	const user = account?.user ?? '0x…';
	showUrl('call-access', `${config.api}/v1/access?product=${config.product}&user=${user}`);
	$('raw').textContent = account ? JSON.stringify(account.sub3, null, 2) : '';
	$('raw').hidden = !account;
}

function renderShop(all) {
	$('items').replaceChildren(...config.items.map((item) => itemRow(item, all)));
	$('items').hidden = !config.items.length;
	const note = !config.items.length
		? t('shop.nothingForSale')
		: !account
			? t('shop.signInToBuy')
			: '';
	$('items-note').textContent = note;
	$('items-note').hidden = !note;
	// Said once for the list, as the checkout page says it again before the payment.
	$('upgrade-note').hidden = !config.items.some(
		(item) => item.kind === 'tier' && tierAction(item) === 'upgrade'
	);
	const first = config.items[0];
	$('checkout-call').hidden = !first;
	if (first) {
		const path = checkoutPath(config.product, first.key, {
			units: 1,
			user: account?.user ?? '0x…'
		});
		showUrl('call-checkout', config.site + decodeURIComponent(withLang(path)) + back());
	}
}

// What the last payment changed: the account before the checkout beside the account after it.
function renderChange() {
	const { order, settled } = guide;
	const after = guide.after ?? (account && snapshot(account));
	let title = t('change.nothingYet');
	let note = t('change.whatShows');
	let rows = [];
	if (order && settled && after) {
		const was = new Map(facts(guide.before ?? after));
		rows = facts(after).filter(([key, value]) => was.get(key) !== value);
		title = t('change.confirmed');
		note = rows.length ? '' : t('change.nothingChanged');
		rows = rows.flatMap(([key, value]) => [
			el('dt', '', t(`account.${key}`)),
			el('dd', '', el('span', 'was', `${was.get(key)} → `), value)
		]);
	} else if (order && busy) {
		title = t('change.checking');
		note = '';
	} else if (order) {
		title = t('change.notYet');
		note = t('change.notLost');
	}
	$('change-title').textContent = title;
	$('change').replaceChildren(...rows);
	$('change').hidden = !rows.length;
	$('change-note').textContent = note;
	$('change-note').hidden = !note;
	$('recheck-row').hidden = !order || Boolean(settled) || busy;
	const { payer = '{payer}', orderId = '{orderId}' } = order ?? {};
	showCall('call-order', `GET ${config.api}/v1/orders/`, `${payer}/`, orderId);
	showUrl(
		'call-fresh',
		`${config.api}/v1/access?product=${config.product}&user=${account?.user ?? '0x…'}`
	);
}

function renderUse() {
	const credits = account && t('use.credits', { count: account.credits });
	$('can').textContent = !account
		? t('use.signInToRun')
		: account.tier
			? t('use.haveBoth', { runs: t('use.runsLeft', { count: account.allowance }), credits })
			: t('use.have', { what: credits });
	$('run').disabled = busy || !account;
	$('premium-rule').textContent = t(account?.premium ? 'use.unlocked' : 'use.locked');
	showCall('call-run', 'POST /api/run', `Idempotency-Key: ${lastKey ?? t('use.newId')}`);
	$('result').textContent = outcome?.text ?? outcome?.error ?? '';
	$('result').className = outcome?.error ? 'error' : '';
	$('result').hidden = !outcome;
	$('charged').textContent = outcome?.note ?? '';
	$('charged').hidden = !outcome?.note;
	// Out of credits: offer the product's packs, if it sells any.
	const packs = outcome?.short ? config.items.filter((item) => item.kind === 'pack') : [];
	$('topup').replaceChildren(
		...packs.map((item) =>
			buyButton(t('use.buyPack', { item: item.name, price: money(item.price) }), item, 1)
		)
	);
	$('topup').hidden = !packs.length;
	$('finish').className = guide.ran ? 'btn guide' : 'btn';
	$('finish').textContent = t(guide.ran ? 'step5.finish' : 'step5.skipToEnd');
}

function render() {
	if (!config) return;
	const all = view === 'all';
	const now = current();
	document.body.classList.toggle('all', all);
	$('main').dataset.state = 'ready';
	$('who').textContent = account ? short(account.user) : '';
	$('who').title = account?.user ?? '';
	$('signout').hidden = !token;
	$('intro').hidden = !all && now > 1;
	$('lead').hidden = Boolean(token);
	renderSteps(now, all);

	$('signed-out').hidden = Boolean(token);
	$('signed-in').hidden = !token;
	$('signin').disabled = busy;
	$('address').textContent = account?.user ?? t('step1.yourWallet');
	const handle = config.product.split('/')[0];
	showUrl('call-login', `${config.site}${withLang(`/login?merchant=${handle}`)}${back()}`);
	renderAccount();
	renderShop(all);
	renderChange();
	renderUse();
	$('next').hidden = !all && now < 6;
}

// Moves the reader to a step (6: what to do next): focus for the keyboard, and into view if it is not.
function show(step) {
	const target = step > 5 ? $('next') : $(`step-${step}`).querySelector('.step-heading');
	target.focus({ preventScroll: true });
	const { top } = target.getBoundingClientRect();
	if (top < 0 || top > innerHeight * 0.5) target.scrollIntoView({ block: 'start' });
}

function go(step) {
	guide.step = step;
	keep();
	render();
	show(step);
}

// With everything at once or step by step; the choice is remembered.
function setView(next) {
	view = next;
	if (next === 'all') localStorage.setItem(VIEW, next);
	else {
		localStorage.removeItem(VIEW);
		guide = { step: token ? 2 : 1 };
		keep();
		opened.clear();
	}
	render();
	scrollTo(0, 0);
}

function notify(text, kind = '') {
	$('notice').textContent = text;
	$('notice').dataset.kind = kind;
}

// What sub3's pages answer when the user backs out, in the user's words.
function explain(error) {
	if (/^cancelled$/i.test(error.message))
		return t(token ? 'errors.checkoutCancelled' : 'errors.signInCancelled');
	if (error.message === 'already_owned') return t('errors.alreadyOwned');
	if (error.message === 'The window was closed' && token) return t('errors.windowClosed');
	return say(error.message);
}

// The server's and sub3.js's English answers (app.mjs, ledger.mjs, sub3.mjs) in the page's language. Those meant
// only for developers (a request this page never sends) stay as they are.
const SAID = {
	'Sign in first': 'errors.signInFirst',
	'Sign in again': 'errors.signInAgain',
	'Invalid session': 'errors.invalidSession',
	'Could not check your session; try again': 'errors.sessionUnchecked',
	'Not enough credits: buy a pack to continue': 'errors.notEnoughCredits',
	'This action is still running': 'errors.stillRunning',
	'The action failed; nothing was charged': 'errors.actionFailed',
	'This Idempotency-Key was used for another request': 'errors.keyReused',
	'This order is not for this product and account': 'errors.notYourOrder',
	'Invalid order': 'errors.invalidOrder',
	'sub3 could not be reached; try again': 'errors.unreachable',
	'sub3 could not answer right now; try again': 'errors.busy',
	'Unexpected answer from sub3': 'errors.unexpected',
	'Unexpected receipt from sub3': 'errors.unexpectedReceipt',
	'Something went wrong': 'errors.somethingWrong',
	'The popup was blocked. Allow popups or use redirects.': 'errors.popupBlocked'
};
function say(message) {
	if (SAID[message]) return t(SAID[message]);
	const premium =
		/^The premium feature needs a tier of level (\d+) or higher, or any lifetime item$/.exec(
			message
		);
	return premium ? t('errors.premiumNeeds', { level: number(premium[1]) }) : message;
}

// The log of the full view: what just happened, and which piece did it.
function log(step, detail, kind = '') {
	const time = clock(new Date());
	$('log').prepend(
		el('li', kind, el('time', '', time), el('span', '', el('strong', '', step), ` ${detail}`))
	);
}

function logAccess(why) {
	const a = account?.sub3;
	if (!a) return;
	const m = a.membership;
	let state = m?.active
		? t('log.accessTier', {
				tier: m.tier,
				level: number(m.level),
				date: day(m.end),
				cycle: m.cycle?.index === undefined ? '–' : number(m.cycle.index)
			})
		: t('log.accessNone');
	if (a.lifetime.length) state = t('log.accessOwns', { state, items: a.lifetime.join(', ') });
	log('GET /v1/access', t('log.access', { why, state, credits: number(account.credits) }));
}

async function run(task) {
	if (busy) return;
	busy = true;
	notify('');
	render();
	try {
		await task();
	} catch (error) {
		notify(explain(error), 'error');
		log(t('log.error'), say(error.message), 'error');
	} finally {
		busy = false;
		render();
	}
}

// Redirects by default; a popup keeps the app's page open, where the browser allows it.
$('popup').checked = localStorage.getItem('popup') === 'true';
$('popup').onchange = () => {
	localStorage.setItem('popup', String($('popup').checked));
	render();
};
$('signin').onclick = async () => {
	await run(async () => {
		await signIn();
		signedIn();
	});
	if (account) show(current());
};
$('signout').onclick = () => {
	signOut();
	notify('');
	render();
	show(1);
	scrollTo(0, 0);
};
$('refresh').onclick = () =>
	run(async () => {
		account = await api('/api/refresh', {});
		logAccess(t('log.refreshed'));
	});
$('recheck').onclick = () =>
	run(async () => {
		await receive(guide.order);
		paid();
	});
$('feature').onsubmit = (event) => {
	event.preventDefault();
	run(async () => {
		const body = { text: $('text').value, premium: $('premium').checked, fail: $('fail').checked };
		try {
			lastKey = crypto.randomUUID();
			const result = await api('/api/run', body, { 'Idempotency-Key': lastKey });
			const fromAllowance = result.charged.allowance !== '0';
			const cost = number(config.rules.actionCost);
			outcome = {
				text: result.text,
				note: t(fromAllowance ? 'use.tookAllowance' : 'use.tookCredits', { cost })
			};
			guide.ran = (guide.ran ?? 0) + 1;
			keep();
			log(t('log.ranIt'), t(fromAllowance ? 'log.ranAllowance' : 'log.ranCredits', { cost }));
		} catch (error) {
			if (!token) throw error; // a 401: signed out
			// The app's own answers: 402 out of credits, 403 not entitled, 422 the action failed (and gave back).
			const short = error.status === 402;
			outcome = { error: say(error.message), short };
			if (short && !sells('pack')) outcome.note = t('use.noPacks');
			log(
				t('log.refused'),
				t('log.refusedDetail', { status: error.status, message: say(error.message) }),
				'error'
			);
		}
		account = { ...account, ...(await api('/api/account')) };
	});
};
$('to-buy').onclick = () => go(3);
$('skip-buy').onclick = () => go(5);
$('to-use').onclick = () => go(5);
$('finish').onclick = () => go(6);
for (const button of document.querySelectorAll('.to-all')) button.onclick = () => setView('all');
for (const button of document.querySelectorAll('.to-guide'))
	button.onclick = () => setView('guide');
$('copy').onclick = async () => {
	try {
		await navigator.clipboard.writeText($('prompt').textContent);
		$('copy').textContent = t('next.copied');
	} catch {
		getSelection().selectAllChildren($('prompt')); // no clipboard access: select it for the reader to copy
		$('copy').textContent = t('next.selected');
	}
	setTimeout(() => ($('copy').textContent = t('next.copy')), 2000);
};
// Back from sub3's page by the browser's Back button: the page that left is shown again as it was.
addEventListener('pageshow', (event) => {
	if (!event.persisted) return;
	busy = false;
	render();
});

async function start() {
	config = await api('/api/config');
	setUp();
	log('GET /api/config', t('log.config', { product: config.product, count: config.items.length }));
	let result;
	let failure;
	try {
		result = readSub3Result(); // back from a redirect
	} catch (error) {
		failure = error; // the user backed out on sub3's page
	}
	const order = result && !result.token;
	if (order) {
		// Step 4 shows this order while the backend checks it.
		guide.item = guide.bought = result.item ?? guide.item;
		guide.order = { payer: result.payer, orderId: result.orderId };
		guide.settled = false;
		if (view === 'guide' && guide.step === 3) guide.step = 4;
		keep();
	}
	let received = false;
	try {
		if (result) await receive(result);
		received = Boolean(result);
	} catch (error) {
		failure = error;
	}
	// A session from before (expired, or from another network) just ends: sign in again when you want.
	if (token && !account)
		account = await api('/api/refresh', {}).catch((error) => {
			if (token) failure ??= error; // api() signed out on a 401; anything else is a real error
		});
	if (received && order) paid();
	else if (received) signedIn();
	else logAccess(t('log.askedAccess'));
	// Back from sub3: the guide goes to its step; the full view only to what a payment changed.
	if (view === 'guide' && (result || failure)) landed = current();
	else if (order) landed = 4;
	if (failure) throw failure;
}

languageMenu($('language'));
offerLanguage($('suggestion'));

// A first visit is the page as written, at once. Anything else waits for the account.
document.body.classList.toggle('all', view === 'all');
if (!token && view === 'guide' && !location.hash.includes('sub3'))
	$('main').dataset.state = 'ready';
await run(start);
if (!config) {
	$('loading').replaceChildren(
		...nodes('errors.couldNotStart', {
			// The message adds its own full stop.
			reason: $('notice').textContent.replace(/[.。．!！]+$/, ''),
			href: location.href
		})
	);
	$('main').dataset.state = 'loading';
} else if (landed) show(landed);
