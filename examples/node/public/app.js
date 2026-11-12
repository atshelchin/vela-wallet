import { openSub3, readSub3Result } from './sub3.js';
const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem('demo.session');
let config;
let state;
let busy = false;
let operation;

async function request(path, body, id) {
	const response = await fetch(path, {
		method: body ? 'POST' : 'GET',
		headers: {
			...(token ? { Authorization: `Bearer ${token}` } : {}),
			...(body ? { 'Content-Type': 'application/json' } : {}),
			...(id ? { 'Idempotency-Key': id } : {})
		},
		...(body ? { body: JSON.stringify(body) } : {})
	});
	const data = await response.json();
	if (response.status === 401) {
		token = null;
		sessionStorage.removeItem('demo.session');
		render();
	}
	if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
	return data;
}
async function hosted(path) {
	await receive(await openSub3(path, { site: config.site, redirect: $('redirect').checked }));
}
async function receive(result) {
	if (result?.token) {
		token = result.token;
		sessionStorage.setItem('demo.session', token);
	} else if (
		token &&
		result?.orderId &&
		result?.payer &&
		result?.contract &&
		result.type === 'credits'
	) {
		await request('/api/sync', {
			order: { contract: result.contract, payer: result.payer, orderId: result.orderId }
		});
	}
	if (token) await refresh(); // never grant a plan or credit amount from the popup
}
function render() {
	if (!config) return;
	$('login').disabled = busy;
	$('refresh').disabled = busy;
	$('logout').disabled = busy;
	$('run').disabled = busy || !token;
	$('login').hidden = !!token;
	$('logout').hidden = !token;
	$('refresh').hidden = !token;
	$('account').textContent =
		state && token
			? `${state.user} · ${state.membership?.active ? 'Active subscription' : 'Signed in'}`
			: 'Sign in with your wallet to begin.';
	$('balance').textContent =
		state && token && ['credits', 'hybrid'].includes(config.mode)
			? `Subscription allowance: ${state.balances.allowance}\nPurchased credits: ${state.balances.purchased}${state.pending ? `\n${state.pending} payment(s) waiting for confirmation.` : ''}`
			: '';
	$('plans').replaceChildren();
	for (const plan of config.plans) {
		const card = document.createElement('div');
		card.className = 'plan';
		const name = document.createElement('strong');
		name.textContent = plan.name;
		const details = document.createElement('small');
		details.textContent = `$${plan.price}${plan.type === 'credits' ? ` / ${plan.creditsPerPack} credits` : plan.period ? ` / ${plan.period / 86400} days` : ' / lifetime'}`;
		const button = document.createElement('button');
		const member = state?.membership;
		const same = member?.active && member.planId?.toLowerCase() === plan.planId.toLowerCase();
		const upgrade = member?.active && !same && plan.type !== 'credits' && plan.tier > member.tier;
		const blocked = member?.active && !same && plan.type !== 'credits' && !upgrade;
		button.textContent =
			plan.type === 'credits'
				? 'Buy credits'
				: same
					? member.lifetime
						? 'Owned'
						: 'Renew'
					: upgrade
						? 'Upgrade now'
						: blocked
							? 'Available after expiry'
							: 'Subscribe';
		button.disabled = busy || !token || !plan.active || blocked || (same && member.lifetime);
		button.onclick = () =>
			perform(() =>
				hosted(
					'/checkout?' +
						new URLSearchParams({ product: config.product, plan: plan.planId, user: state.user })
				)
			);
		card.append(name, details, button);
		$('plans').append(card);
	}
}
async function refresh() {
	state = await request('/api/account');
	render();
	if (state.more) $('notice').textContent = 'More purchases to recover. Refresh again to continue.';
}
async function perform(fn) {
	if (busy) return;
	busy = true;
	render();
	$('notice').textContent = '';
	try {
		await fn();
	} catch (error) {
		$('notice').textContent = error.message;
	} finally {
		busy = false;
		render();
	}
}
$('login').onclick = () => perform(() => hosted('/login'));
$('redirect').checked = sessionStorage.getItem('demo.redirect') === 'true';
$('redirect').onchange = () =>
	sessionStorage.setItem('demo.redirect', String($('redirect').checked));
$('refresh').onclick = () => perform(refresh);
$('logout').onclick = () => {
	token = null;
	state = null;
	sessionStorage.removeItem('demo.session');
	render();
};
$('run').onclick = () =>
	perform(async () => {
		const input = { text: $('text').value, premium: $('premium').checked, fail: $('fail').checked };
		const fingerprint = JSON.stringify(input);
		if (!operation || operation.input !== fingerprint)
			operation = { input: fingerprint, id: crypto.randomUUID() };
		try {
			const result = await request('/api/run', input, operation.id);
			$('result').textContent = JSON.stringify(result, null, 2);
			if (!result.pending) operation = null;
		} catch (error) {
			if (error.status && error.status !== 503) operation = null;
			throw error;
		} finally {
			if (token) await refresh();
		}
	});

try {
	config = await request('/api/config');
	$('notice').textContent = '';
	$('environment').textContent =
		config.environment === 'production' ? 'Arc Mainnet' : 'Sandbox / local test';
	$('description').textContent = {
		login: 'Wallet sign-in only.',
		subscription: 'Subscription access with renewal and upgrades.',
		lifetime: 'One-time lifetime access.',
		credits: 'Pay as you go with credit packs.',
		hybrid: 'Subscription allowance first, then purchased credits. Upgrade on the same account.'
	}[config.mode];
	$('cost').textContent = ['credits', 'hybrid'].includes(config.mode)
		? `Each action costs ${config.cost} credit(s). Failed actions return reserved credits.`
		: 'An active subscription is required, except in the sign-in-only demo.';
	$('purchase').hidden = config.mode === 'login';
	const result = readSub3Result();
	if (result) await receive(result);
	else if (token) await refresh();
	render();
	setInterval(() => {
		if (token && !busy) perform(refresh);
	}, 15_000);
} catch (error) {
	$('notice').textContent = error.message;
}
