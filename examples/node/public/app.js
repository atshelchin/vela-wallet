// The page. It leads a first-time reader through the integration one step at a time (sign in, read access, buy,
// see the access change, use it), and shows everything at once to those who ask. What to copy is in sub3.js;
// here, signIn, buy and receive are the three functions that talk to sub3's hosted pages and to the backend.
import { checkoutPath, openSub3, readSub3Result } from './sub3.js';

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
		throw Object.assign(new Error(data.error ?? `The server answered ${response.status}`), {
			status: response.status
		});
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
		$('notice').textContent = 'Payment received, waiting for confirmation…';
		render();
		await new Promise((done) => setTimeout(done, 3000));
	}
	$('notice').textContent = 'Still confirming. Refresh in a minute; the payment will not be lost.';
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
	log(
		'Checkout',
		`Paid ${nameOf(guide.item)} on sub3 /checkout. The result is only a hint: your backend checked the order and re-read sub3.`
	);
	logAccess('After the payment');
	if (guide.settled && (view === 'all' || guide.step !== 4))
		notify(`Payment confirmed: ${nameOf(guide.item)}.`);
}

function signedIn() {
	if (guide.step < 2) guide.step = 2;
	keep();
	log(
		'Signed in',
		'sub3 /login returned a session token; your backend verified it (sub3.mjs verifySession).'
	);
	logAccess('Your backend asked sub3 what this wallet has');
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

const dates = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });
const day = (seconds) => dates.format(new Date(seconds * 1000));
const short = (address) => `${address.slice(0, 6)}…${address.slice(-4)}`;
const plural = (count, word) => `${count} ${word}${String(count) === '1' ? '' : 's'}`;
const nameOf = (key) => config.items.find((item) => item.key === key)?.name ?? key;
const sells = (kind) => config.items.some((item) => item.kind === kind);
// The step the guide is on: signing in comes first, and nothing later can be shown without the account.
const current = () => (!token ? 1 : !account ? 2 : Math.max(guide.step, 2));
// Where this page asks sub3 to send the user back to (with redirects).
const back = () => ($('popup').checked ? '' : `&return=${location.origin}${location.pathname}`);
// A request in the developer notes: `GET` and the first part on one line, each further part on its own.
const showCall = (id, first, ...more) =>
	$(id).replaceChildren(
		el('span', '', `GET ${first}`),
		...more.map((part) => el('span', 'more', part))
	);
// A URL with one parameter to a line.
const showUrl = (id, url) => showCall(id, ...url.split(/(?=[?&])/));

const snapshot = ({ tier, end, allowance, credits, lifetime }) => ({
	tier,
	end,
	allowance,
	credits,
	lifetime
});

// The account in the user's words. Plan and lifetime come from sub3 (GET /v1/access); the allowance left and
// the credits are this app's own ledger, and how much a tier gets is its own rule (config.mjs).
function facts(a) {
	const per = a.tier && config.rules.allowances[a.tier];
	const left = `${a.allowance}${per ? ` of ${per}` : ''} left this cycle`;
	const confirming = a.waiting ? ` (${plural(a.waiting, 'payment')} confirming)` : '';
	return [
		['Plan', a.tier ? `${nameOf(a.tier)}, until ${day(a.end)}` : 'None'],
		['Allowance', a.tier ? left : 'None'],
		['Credits', a.credits + confirming],
		['Lifetime', a.lifetime.length ? a.lifetime.map(nameOf).join(', ') : 'None']
	];
}

// Only the rows that mean something for this product and this user.
function relevant(label) {
	if (label === 'Plan') return sells('tier') || Boolean(account.tier);
	if (label === 'Allowance') return Boolean(account.tier);
	if (label === 'Credits') return sells('pack') || account.credits !== '0';
	return sells('lifetime') || account.lifetime.length > 0;
}

// What a tier button does, given the current membership (the checkout page enforces the same rules).
function tierAction(item) {
	if (!account?.tier) return 'Subscribe';
	if (account.tier === item.key) return 'Renew';
	const level = config.items.find((i) => i.key === account.tier)?.level ?? account.level;
	if (item.level > level) return 'Upgrade';
	return `After ${day(account.end)}`;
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
	let price = '';
	let detail;
	let state = '';
	let buttons;
	if (item.kind === 'tier') {
		const action = tierAction(item);
		const premium = item.level >= config.rules.premiumLevel ? ', and the premium feature' : '';
		price = el('small', '', ' / month');
		detail = `Monthly plan: ${config.rules.allowances[item.key]} runs every 30 days${premium}.`;
		if (all) detail += ` 12 months cost $${(item.price * 10).toFixed(2)}.`;
		if (account?.tier === item.key) state = `Your plan, until ${day(account.end)}.`;
		if (action.startsWith('After')) buttons = [buyButton(action, item, 1, false)];
		else if (all)
			buttons = [
				buyButton(`${action}: 1 month`, item, 1),
				buyButton(`${action}: 12 months`, item, 12)
			];
		else buttons = [buyButton(action, item, 1)];
	} else if (item.kind === 'lifetime') {
		const owned = account?.lifetime.includes(item.key);
		price = el('small', '', ' once');
		detail = 'Bought once and kept for good: the premium feature. Runs still cost credits.';
		if (owned) state = 'You own this.';
		buttons = [buyButton(owned ? 'Owned' : 'Buy', item, 1, !owned)];
	} else {
		detail = `Credit pack: ${plural(item.credits, 'credit')}. A run costs ${config.rules.actionCost}.`;
		buttons = [buyButton('Buy', item, 1)];
		if (all) buttons.push(buyButton('Buy 5', item, 5));
	}
	return el(
		'li',
		'item',
		name,
		el('span', 'price', `$${item.price}`, price),
		el('span', 'detail', detail),
		state && el('span', 'state', state),
		el('span', 'actions', ...buttons)
	);
}

// Which network this page is on. A deployment serving both (examples/cloudflare, SUB3_SANDBOX_PATH) lists them, and
// the name becomes a switch: each network is its own page, with its own session and ledger.
function showNetworks() {
	const label = (environment) =>
		({ production: 'Mainnet', sandbox: 'Sandbox' })[environment] ?? 'Local';
	if (!config.networks) {
		$('environment').textContent = label(config.environment);
		return;
	}
	$('environment').replaceChildren(
		...Object.entries(config.networks).map(([environment, path]) => {
			const a = link(label(environment), path);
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
	const faucet = link('the faucet', 'https://faucet.circle.com');
	const sandbox = config.networks?.sandbox;
	if (config.environment === 'sandbox') {
		$('needs').append(
			'This is the sandbox, so nothing costs real money. You need a wallet and some test USDC on Arc Testnet, free from ',
			faucet,
			'. It takes about two minutes.'
		);
		$('funds').append(
			'On the sandbox the USDC is test money on Arc Testnet, free from ',
			faucet.cloneNode(true),
			'.'
		);
	} else if (config.environment === 'production') {
		$('needs').append('This is mainnet: payments here are real USDC on Arc.');
		$('funds').append('This is mainnet: the USDC is real.');
		if (sandbox) {
			$('needs').append(' ', link('Use the sandbox', sandbox), ' to try it for free.');
			$('funds').append(' ', link('Switch to the sandbox', sandbox), ' to pay with test money.');
		}
	} else {
		$('needs').append('This runs against your local sub3 stack. You need a wallet on its chain.');
		$('funds').append('The USDC here is on your local chain.');
	}
	$('call-products').textContent = `GET /v1/products/${config.product}`;
	$('prompt').textContent =
		`Add sub3 to this app for my product <handle/key>, following ${home}/llms.txt.`;
	if (local) {
		for (const [id, path] of [
			['link-dashboard', '/dashboard'],
			['link-llms', '/llms.txt'],
			['foot-llms', '/llms.txt'],
			['link-docs', '/docs'],
			['foot-docs', '/docs'],
			['link-source', '/examples/node/README.md'],
			['foot-source', '/examples/node/README.md']
		])
			$(id).href = home + path;
	}
}

// The line a finished step keeps showing.
function summary(step) {
	if (step === 1) return account ? `Signed in as ${short(account.user)}` : 'Signed in';
	if (step === 2) {
		if (!account) return '';
		const has = [];
		if (account.tier) has.push(`${nameOf(account.tier)}, ${account.allowance} left this cycle`);
		else if (sells('tier')) has.push('No plan');
		if (account.lifetime.length) has.push(account.lifetime.map(nameOf).join(', '));
		if (relevant('Credits')) has.push(plural(account.credits, 'credit'));
		return has.join(' · ') || 'Nothing bought';
	}
	if (step === 3) return guide.bought ? `Bought ${nameOf(guide.bought)}` : 'Skipped';
	if (step === 4)
		return !guide.order ? 'Skipped' : guide.settled ? 'Confirmed by your server' : 'Confirming';
	return guide.ran ? `Ran ${plural(guide.ran, 'time')}` : 'Skipped';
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
			: `Step ${step} of 5${state === 'done' ? ', done' : ''}: `;
		section.querySelector('.step-summary').textContent = state === 'done' ? summary(step) : '';
	}
}

function renderAccount() {
	const rows = account ? facts(account).filter(([label]) => relevant(label)) : [];
	$('account').replaceChildren(
		...rows.flatMap(([label, value]) => [el('dt', '', label), el('dd', '', value)])
	);
	$('account').hidden = !rows.length;
	let note = '';
	if (!token) note = 'Sign in to see your account.';
	else if (!account)
		note = busy
			? 'Loading your account…'
			: 'Your account could not be loaded just now. You are still signed in.';
	else if (!rows.length) note = 'Nothing yet: this product has nothing for sale.';
	$('account-note').textContent = note;
	$('account-note').hidden = !note;
	$('refresh').textContent = token && !account ? 'Try again' : 'Refresh';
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
	$('items-note').textContent = !config.items.length
		? 'This product has nothing for sale yet. Its owner adds items in the sub3 dashboard.'
		: !account
			? 'Sign in to buy.'
			: "You pay in USDC on sub3's checkout page, then come back here.";
	// Said once for the list, as the checkout page says it again before the payment.
	$('upgrade-note').hidden = !config.items.some(
		(item) => item.kind === 'tier' && tierAction(item) === 'Upgrade'
	);
	const first = config.items[0];
	$('checkout-call').hidden = !first;
	if (first) {
		const path = checkoutPath(config.product, first.key, {
			units: 1,
			user: account?.user ?? '0x…'
		});
		showUrl('call-checkout', config.site + decodeURIComponent(path) + back());
	}
}

// What the last payment changed: the account before the checkout beside the account after it.
function renderChange() {
	const { order, settled } = guide;
	const after = guide.after ?? (account && snapshot(account));
	let title = 'Nothing bought yet';
	let note = 'After a checkout, what the payment changed in your account shows here.';
	let rows = [];
	if (order && settled && after) {
		const was = new Map(facts(guide.before ?? after));
		rows = facts(after).filter(([label, value]) => was.get(label) !== value);
		title = 'Payment confirmed';
		note = rows.length ? '' : 'Your account reads the same as before the payment.';
		rows = rows.flatMap(([label, value]) => [
			el('dt', '', label),
			el('dd', '', el('span', 'was', `${was.get(label)} → `), value)
		]);
	} else if (order && busy) {
		title = 'Checking your payment…';
		note = 'The app is asking sub3 about your order.';
	} else if (order) {
		title = 'Payment not confirmed yet';
		note = 'The network has not confirmed it yet. It will not be lost: check again in a moment.';
	}
	$('change-title').textContent = title;
	$('change').replaceChildren(...rows);
	$('change').hidden = !rows.length;
	$('change-note').textContent = note;
	$('change-note').hidden = !note;
	$('recheck-row').hidden = !order || Boolean(settled) || busy;
	const { payer = '{payer}', orderId = '{orderId}' } = order ?? {};
	showCall('call-order', `${config.api}/v1/orders/`, `${payer}/`, orderId);
	showUrl(
		'call-fresh',
		`${config.api}/v1/access?product=${config.product}&user=${account?.user ?? '0x…'}`
	);
}

function renderUse() {
	const have = [];
	if (account?.tier) have.push(`${plural(account.allowance, 'run')} left this cycle`);
	if (account) have.push(plural(account.credits, 'credit'));
	$('can').textContent =
		`Turns your text into capitals. A run costs ${config.rules.actionCost}. ` +
		(account ? `You have ${have.join(' and ')}.` : 'Sign in to run it.');
	$('run').disabled = busy || !account;
	$('premium-rule').textContent = account?.premium
		? '(unlocked)'
		: `(needs a plan of level ${config.rules.premiumLevel} or higher, or a lifetime item)`;
	$('result').textContent = outcome?.text ?? outcome?.error ?? '';
	$('result').className = outcome?.error ? 'error' : '';
	$('result').hidden = !outcome;
	$('charged').textContent = outcome?.note ?? '';
	$('charged').hidden = !outcome?.note;
	// Out of credits: offer the product's packs, if it sells any.
	const packs = outcome?.short ? config.items.filter((item) => item.kind === 'pack') : [];
	$('topup').replaceChildren(
		...packs.map((item) => buyButton(`Buy ${item.name} for $${item.price}`, item, 1))
	);
	$('topup').hidden = !packs.length;
	$('finish').className = guide.ran ? 'btn guide' : 'btn';
	$('finish').textContent = guide.ran ? 'Finish' : 'Skip to the end';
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
	$('lead').hidden = $('needs').hidden = Boolean(token);
	renderSteps(now, all);

	$('signed-out').hidden = Boolean(token);
	$('signed-in').hidden = !token;
	$('signin').disabled = busy;
	$('address').textContent = account?.user ?? 'your wallet';
	const handle = config.product.split('/')[0];
	showUrl('call-login', `${config.site}/login?merchant=${handle}${back()}`);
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
		return token ? 'Checkout cancelled. Nothing was paid.' : 'Sign-in cancelled.';
	if (error.message === 'already_owned') return 'You already own this item.';
	if (error.message === 'The window was closed' && token)
		return 'The sub3 window was closed. If you did pay, Refresh finds the payment.';
	return error.message;
}

// The log of the full view: what just happened, and which piece did it.
function log(step, detail, kind = '') {
	const time = new Date().toLocaleTimeString('en', { hour12: false });
	$('log').prepend(
		el('li', kind, el('time', '', time), el('span', '', el('strong', '', step), ` ${detail}`))
	);
}

function logAccess(why) {
	const a = account?.sub3;
	if (!a) return;
	const m = a.membership;
	log(
		'GET /v1/access',
		`${why}: ${m?.active ? `${m.tier} (level ${m.level}) until ${day(m.end)}, cycle ${m.cycle?.index ?? '–'}` : 'no active tier'}${a.lifetime.length ? `, owns ${a.lifetime.join(', ')}` : ''}. Credits ${account.credits} come from your ledger.`
	);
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
		log('Error', error.message, 'error');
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
		logAccess('Refreshed (packs paid since are credited once, from GET /v1/orders)');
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
			const result = await api('/api/run', body, { 'Idempotency-Key': crypto.randomUUID() });
			const from = result.charged.allowance !== '0' ? "this cycle's allowance" : 'your credits';
			outcome = { text: result.text, note: `Took ${config.rules.actionCost} from ${from}.` };
			guide.ran = (guide.ran ?? 0) + 1;
			keep();
			log(
				'Ran it',
				`charged ${config.rules.actionCost} from ${from} in your ledger (ledger.mjs reserve).`
			);
		} catch (error) {
			if (!token) throw error; // a 401: signed out
			// The app's own answers: 402 out of credits, 403 not entitled, 422 the action failed (and gave back).
			const short = error.status === 402;
			outcome = { error: error.message, short };
			if (short && !sells('pack')) outcome.note = 'This product sells no credit packs.';
			log('Refused', `POST /api/run answered ${error.status}: ${error.message}`, 'error');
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
		$('copy').textContent = 'Copied';
	} catch {
		getSelection().selectAllChildren($('prompt')); // no clipboard access: select it for the reader to copy
		$('copy').textContent = 'Selected';
	}
	setTimeout(() => ($('copy').textContent = 'Copy'), 2000);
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
	log(
		'GET /api/config',
		`${config.product}: ${plural(config.items.length, 'item')} read from sub3 (GET /v1/products).`
	);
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
	else logAccess('Your backend asked sub3 what this wallet has');
	// Back from sub3: the guide goes to its step; the full view only to what a payment changed.
	if (view === 'guide' && (result || failure)) landed = current();
	else if (order) landed = 4;
	if (failure) throw failure;
}

// A first visit is the page as written, at once. Anything else waits for the account.
document.body.classList.toggle('all', view === 'all');
if (!token && view === 'guide' && !location.hash.includes('sub3'))
	$('main').dataset.state = 'ready';
await run(start);
if (!config) {
	$('loading').replaceChildren(
		`This demo could not start. ${$('notice').textContent}. `,
		link('Reload the page', location.href)
	);
	$('main').dataset.state = 'loading';
} else if (landed) show(landed);
