// sub3 with the Vela web wallet (Vela Connect), end to end, on a local fork of a real chain:
//
//   1. Sign-in: a site sends the person to /login; they choose "Vela", connect and sign in the Vela window. The
//      account is a Safe that is already deployed (ERC-1271) — and, second, one that is not deployed yet: its
//      signature is ERC-6492, checked by the server's deployless validator on the fork.
//   2. Checkout: the person pays for demo/app's Pro tier from Vela — approve and pay in one batch (EIP-5792),
//      bundled by a local relay into the fork; sub3 follows it, checks the order on chain and hands the result back.
//
// Everything is local and real: Gnosis's own Safe, EntryPoint and passkey contracts on the fork, sub3's contract
// deployed on it, Vela's real wallet (its parallel space: only the passkey is a fixture key).
//
// Needs, running:
//   - sub3:  cd website && npm run dev -- --anvil --fork https://rpc.gnosischain.com   (with PUBLIC_VELA_WALLET set to
//            the Vela below), and both fixture accounts funded:
//            node scripts/dev.mjs --fund <address> --fork https://rpc.gnosischain.com
//   - a local ERC-4337 relay for chain 100 on the fork: Vela's scripts/onchain/multisig-fork/relay.py
//            (RPCS='{"100":"http://127.0.0.1:8547"}' RELAY_PORT=8690)
//   - Vela's web wallet (app-web/vela-wallet: `bun run dev`, or its preview) at VELA_WALLET.
//
//   cd website && VELA_WALLET=http://localhost:4173 node tests/e2e/vela.mjs
//
// The first run on a fresh fork is slow (minutes): anvil fetches the forked chain's state slot by slot as the bundle
// executes. Set DEBUG=1 to see both windows' consoles.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { chromium } from 'playwright';

const VELA = process.env.VELA_WALLET ?? 'http://localhost:4173';
const SITE = process.env.SUB3_SITE ?? 'http://localhost:5317';
const API = process.env.SUB3_API ?? 'http://127.0.0.1:8317';
const FORK_RPC = process.env.FORK_RPC ?? 'http://127.0.0.1:8547';
const RELAY = process.env.VELA_RELAY ?? 'http://127.0.0.1:8690';
const CHAIN = 100;
const ACCOUNTS = {
	deployed: { name: 'Parallel One', address: '0xD400866e00B055B20752a826CD5C89b811de130b' },
	counterfactual: { name: 'Parallel Three', address: '0x58cd0ce6A27099220543b31710d7860d75Ba1d3d' }
};
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// The integrating site: where sub3 hands the result back (redirect mode).
const back = createServer((_req, res) => {
	res.setHeader('content-type', 'text/html');
	res.end('<!doctype html><title>back</title><p>back</p>');
});
back.listen(0, '127.0.0.1');
await once(back, 'listening');
const BACK = `http://127.0.0.1:${back.address().port}/back`;

const rpc = async (method, params) => {
	const body = await fetch(FORK_RPC, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
	}).then((r) => r.json());
	if (body.error) throw Error(body.error.message);
	return body.result;
};

/** sub3's answer in BACK's fragment (#sub3=… or #sub3_error=…). */
function resultOf(url) {
	const hash = new URL(url).hash;
	if (hash.startsWith('#sub3_error=')) return { error: decodeURIComponent(hash.slice(12)) };
	assert(hash.startsWith('#sub3='), `no result in ${url}`);
	return JSON.parse(Buffer.from(hash.slice(6), 'base64url').toString('utf8'));
}

/**
 * Press a confirm the way a person does, held (R22: Vela holds some confirms for 1.5 s; a held press is a plain one
 * otherwise). A window the press closes may be gone before it is let go: the press has done its work then.
 */
async function holdPress(locator) {
	try {
		await locator.click({ timeout: 60_000, delay: 1_900 });
	} catch (error) {
		if (!/has been closed/.test(String(error))) throw error;
	}
}

const browser = await chromium.launch({ headless: !process.env.HEADED });
let failed = false;
let context;
// A cold fork fetches each contract from the public chain on first touch — seconds each, longer than a wallet waits
// for its node. Warm the ones a Vela account's operation touches (EntryPoint, Safe singleton, proxy factory, module
// setup, passkey verifiers — Vela's own fork harness warms the same).
await Promise.all(
	[
		'0x0000000071727De22E5E9d8BAf0edAc6f37da032',
		'0x29fcB43b46531BcA003ddC8FCB67FFE91900C762',
		'0x41675C099F32341bf84BFc5382aF534df5C7461a',
		'0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67',
		'0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226',
		'0x2dd68b007B46fBe91B9A7c3EDa5A7a1063cB5b47',
		'0x94a4F6affBd8975951142c3999aEAB7ecee555c2',
		'0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526',
		'0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552',
		'0xa6B71E26C5e0845f74c812102Ca7114b6A896AB2',
		'0x9641d764fc13c8B624c04430C7356C1C7C8102e2',
		'0xcA11bde05977b3631167028862bE2a173976CA11'
	].map((address) => rpc('eth_getCode', [address, 'latest']))
);
// The fork as it was: every run leaves it so (the accounts' deployment state is what this test is about).
const snapshot = await rpc('evm_snapshot', []);
try {
	context = await browser.newContext({ viewport: { width: 480, height: 900 } });
	// Vela, pointed at the fork and the local relay before any of its pages runs.
	await context.addInitScript(
		([vela, relay]) => {
			if (location.origin !== vela) return;
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			localStorage.setItem('vela.dev.console', '1');
			localStorage.setItem('vela.serviceEndpoints', JSON.stringify({ bundlerServiceURL: relay }));
		},
		[new URL(VELA).origin, RELAY]
	);
	const wallet = await context.newPage();
	await wallet.goto(`${VELA}/en/parallel`);
	await wallet.locator('li code').first().waitFor({ timeout: 60_000 });
	await wallet.getByRole('button', { name: 'Enter (seed fixture wallet)' }).click();
	await wallet.waitForURL(/\/en\/wallet$/);
	await wallet.evaluate(
		([chain, url]) =>
			new Promise((resolve, reject) => {
				const open = indexedDB.open('vela', 1);
				open.onupgradeneeded = () => open.result.createObjectStore('kv');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const tx = open.result.transaction('kv', 'readwrite');
					const kv = tx.objectStore('kv');
					kv.put(
						JSON.stringify([{ chainId: chain, rpcURL: url, onlyMine: true }]),
						'vela.networkConfig'
					);
					const shown = kv.get('vela.shownNetworks');
					shown.onsuccess = () => {
						if (shown.result === undefined)
							kv.put(JSON.stringify({ version: 1, shown: [] }), 'vela.shownNetworks');
					};
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
				};
			}),
		[CHAIN, FORK_RPC]
	);
	await wallet.reload();
	log('Vela: the fixture wallet, on the fork');

	/** Choose the active Vela account (the wallet's own switcher). */
	async function useAccount(account) {
		await wallet.goto(`${VELA}/en/wallet`);
		const header = wallet.getByRole('heading', { level: 1 }).first();
		await header.waitFor({ timeout: 60_000 });
		if ((await header.textContent())?.trim() === account.name) return;
		await wallet
			.getByRole('button', { name: /^Parallel / })
			.first()
			.click();
		await wallet.getByText(account.name, { exact: true }).last().click();
		await assert.doesNotReject(
			wallet.getByRole('heading', { level: 1, name: account.name }).waitFor({ timeout: 30_000 })
		);
	}

	/** sub3's /login with Vela, for the active account. */
	async function signIn(account) {
		const page = await context.newPage();
		page.on('pageerror', (e) => log('sub3 page error:', e.message));
		await page.goto(`${SITE}/login?return=${encodeURIComponent(BACK)}`);
		const opened = context.waitForEvent('page');
		await page.getByRole('button', { name: /^Vela/ }).click();
		const vela = await opened;
		vela.on('pageerror', (e) => log('Vela page error:', e.message));
		// First time for this account: the consent card, naming sub3's own origin (the browser's fact).
		const connect = vela.getByRole('button', { name: 'Connect', exact: true });
		await connect
			.waitFor({ timeout: 60_000 })
			.then(() => connect.click())
			.catch(() => {});
		// The sign-in message, in Vela's sheet.
		await vela.getByText('wants you to sign in with your Ethereum account').first().waitFor({
			timeout: 60_000
		});
		await holdPress(vela.getByTestId('signing-confirm'));
		await page.waitForURL((url) => url.href.startsWith(BACK), { timeout: 90_000 });
		const result = resultOf(page.url());
		assert.equal(
			result.address.toLowerCase(),
			account.address.toLowerCase(),
			JSON.stringify(result)
		);
		assert(result.token, 'a session token');
		// sub3 closed Vela's window once it had what it needed.
		assert(vela.isClosed(), 'sub3 closes the Vela window');
		await page.close();
		return result;
	}

	await useAccount(ACCOUNTS.deployed);
	const deployed = await signIn(ACCOUNTS.deployed);
	log('sign-in, deployed Safe (ERC-1271):', deployed.address);

	assert.equal(await rpc('eth_getCode', [ACCOUNTS.counterfactual.address, 'latest']), '0x');
	await useAccount(ACCOUNTS.counterfactual);
	const fresh = await signIn(ACCOUNTS.counterfactual);
	assert.match(fresh.siwe.signature, /(6492){16}$/i, 'an ERC-6492 signature');
	assert.equal(await rpc('eth_getCode', [ACCOUNTS.counterfactual.address, 'latest']), '0x');
	log('sign-in, Safe not deployed yet (ERC-6492):', fresh.address, '— still not deployed');

	// Checkout: the not-yet-deployed account pays; its first operation deploys it.
	{
		const page = await context.newPage();
		page.on('pageerror', (e) => log('sub3 page error:', e.message));
		await page.goto(
			`${SITE}/checkout?product=demo/app&item=pro&return=${encodeURIComponent(BACK)}`
		);
		const opened = context.waitForEvent('page');
		await page.getByRole('button', { name: /^Vela/ }).click();
		const vela = await opened;
		vela.on('pageerror', (e) => log('Vela page error:', e.message));
		if (process.env.DEBUG) {
			vela.on('console', (m) => log('[vela]', m.text().slice(0, 200)));
			page.on('console', (m) => log('[sub3]', m.text().slice(0, 200)));
			page.on(
				'request',
				(r) => r.url().includes(':8547') && log('[sub3 rpc]', r.postData()?.slice(0, 120))
			);
		}
		// Connected already: answered without a card.
		const pay = page.getByRole('button', { name: /^Pay \$/ });
		await pay.waitFor({ timeout: 60_000 });
		await assert.doesNotReject(
			page.waitForFunction(
				() =>
					[...document.querySelectorAll('button')].some(
						(b) => /^Pay \$/.test(b.textContent?.trim() ?? '') && !b.disabled
					),
				null,
				{ timeout: 60_000 }
			)
		);
		await pay.click();
		// One approval for approve + pay, in Vela's sheet.
		await holdPress(vela.getByTestId('signing-confirm'));
		const done = page.getByRole('button', { name: /^Back to / });
		// On a cold fork, anvil executes the bundle while fetching the chain's state from its public RPC one slot at a
		// time: the first payment can take minutes to mine. A warm fork mines it in a second.
		await done.waitFor({ timeout: 300_000 });
		log('checkout paid; sub3 shows the result');
		assert.notEqual(
			await rpc('eth_getCode', [ACCOUNTS.counterfactual.address, 'latest']),
			'0x',
			'the first operation deployed the Safe'
		);
		await done.click();
		await page.waitForURL((url) => url.href.startsWith(BACK), { timeout: 30_000 });
		const result = resultOf(page.url());
		assert.equal(result.type, 'tier');
		assert.equal(result.item, 'pro');
		assert.equal(result.payer.toLowerCase(), ACCOUNTS.counterfactual.address.toLowerCase());
		assert.match(result.txHash, /^0x[0-9a-f]{64}$/);
		const access = await fetch(
			`${API}/v1/access?product=demo/app&user=${ACCOUNTS.counterfactual.address}`
		).then((r) => r.json());
		assert.equal(access.membership?.tier, 'pro', JSON.stringify(access));
		assert.equal(access.membership?.active, true, JSON.stringify(access));
		assert.equal(access.confirmed, true, JSON.stringify(access));
		log(
			'access confirmed by the API: pro, active, until',
			new Date(access.membership.end * 1000).toISOString()
		);
	}
	console.log(
		'Passed: Vela sign-in (ERC-1271 and ERC-6492) and a batched checkout from a fresh Vela account.'
	);
} catch (error) {
	failed = true;
	console.error(error);
	// What every window said when it stopped.
	for (const page of context?.pages() ?? []) {
		const text = await page.evaluate(() => document.body.innerText).catch(() => '(closed)');
		console.error(`--- ${page.url()}\n${text.slice(0, 1200)}`);
	}
} finally {
	await rpc('evm_revert', [snapshot]).catch((e) =>
		console.error('could not restore the fork:', e.message)
	);
	await browser.close();
	back.close();
}
process.exit(failed ? 1 : 0);
