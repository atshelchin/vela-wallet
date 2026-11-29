/**
 * Spec 110 step 3, stage 3, live: a multisig member's approval signed on the
 * REAL SignThis page (`signthis.getvela.app/b/<H>/sign.html`) — the core's
 * request is the member's `SafeMessage` over the SafeTx's preimage, and the
 * approval the core accepts goes to the mailbox — then "approve and
 * execute" in one press, one window. And the page's check line under
 * "Share it again" and "Create", captured.
 *
 *   bun run dev --port 5173
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis-multisig.live.ts
 *
 * The multisig world (`../stub-multisig.ts`) stands in for the genesis
 * service, its mailbox and the Gnosis chain; the relay is stood in for by
 * `../stub-chain.ts`. Nothing but SignThis is real. The member is a fresh
 * `getvela.app` passkey account: its record here, its private key in the
 * SignThis window's virtual authenticator. The outside owner is anvil's
 * public dev key #1.
 */
import { webcrypto } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
	MultisigWorld,
	OUTSIDE,
	holdMultisig,
	multisigOf,
	storedRow,
	transferTx,
	useWorldNetworks
} from '../stub-multisig';
import { happyRelay, stubRelay } from '../stub-chain';

const SHOTS = 'e2e/live/.shots/signthis';
const H = '3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895';
const SIGNTHIS = 'https://signthis.getvela.app';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const RECIPIENT = '0x' + 'ab'.repeat(20);
const THIRD = '0x' + '3c'.repeat(20);
const RELAY = /vela-relay(-cf)?\.getvela\.app/;
const USER_OP_HASH = '0x' + 'a1'.repeat(32);
const TX_HASH = '0x' + 'b2'.repeat(32);

test.setTimeout(8 * 60_000);

const hex = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(bytes)).toString('hex');

async function safeAddress(raw: Uint8Array): Promise<string> {
	const loader = pathToFileURL(
		fileURLToPath(new URL('../../../../rust/scripts/load-wasm-node.mjs', import.meta.url))
	).href;
	const { loadShippedCore } = (await import(loader)) as {
		loadShippedCore: () => Promise<{
			computeSafeAddress: (x: Uint8Array, y: Uint8Array) => { address: string };
		}>;
	};
	return (await loadShippedCore()).computeSafeAddress(raw.slice(1, 33), raw.slice(33, 65)).address;
}

interface Key {
	raw: Uint8Array;
	pkcs8: Buffer;
	credentialId: Uint8Array;
	address: string;
}

async function freshKey(): Promise<Key> {
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign',
		'verify'
	]);
	const raw = new Uint8Array(await webcrypto.subtle.exportKey('raw', pair.publicKey));
	const pkcs8 = Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey));
	const credentialId = webcrypto.getRandomValues(new Uint8Array(16));
	return { raw, pkcs8, credentialId, address: await safeAddress(raw) };
}

/** The member's record (venue Vela's sheet, as an older build wrote it), the rpId pinned, writes allowed. */
async function seed(context: BrowserContext, key: Key): Promise<void> {
	await context.addInitScript(
		([pub, id, addr]) => {
			if (location.hostname !== 'localhost') return;
			(
				window as unknown as { __VELA_WEBAUTHN_PROXY_RPID__?: string }
			).__VELA_WEBAUTHN_PROXY_RPID__ = 'getvela.app';
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			localStorage.setItem('vela.launch.played', String(Date.now()));
			localStorage.setItem('vela.dev.console', '1');
			// Every write is answered by the stand-ins here; the dev build's
			// guard would otherwise refuse the mailbox's POST before it leaves.
			localStorage.setItem('vela.dev.allowProductionWrites', '1');
			const w = window as unknown as { __walletPasskeyAsks: number };
			w.__walletPasskeyAsks = 0;
			const get = navigator.credentials.get.bind(navigator.credentials);
			navigator.credentials.get = (o?: CredentialRequestOptions) => {
				w.__walletPasskeyAsks += 1;
				return get(o);
			};
			if (localStorage.getItem('vela.accounts')) return;
			localStorage.setItem(
				'vela.accounts',
				JSON.stringify([
					{
						id,
						name: 'Member',
						address: addr,
						public_key_hex: pub,
						created_at_iso: '2026-11-28T00:00:00.000Z',
						keys: [
							{ credential_id: id, public_key_hex: pub, name: 'Member', transports: 'internal' }
						],
						sign_in_key: { credential_id: id, method: 'platform', transports: 'internal' },
						signing_domain: 'getvela.app',
						signing_venue: { type: 'in_vela' }
					}
				])
			);
			localStorage.setItem('vela.activeAccountIndex', '0');
		},
		[hex(key.raw), hex(key.credentialId), key.address] as const
	);
}

/** The world first (its default-deny), then SignThis through, real; `gate` may hold or refuse it. */
async function network(
	context: BrowserContext,
	world: MultisigWorld,
	gate: { mode: 'open' | 'refuse' | 'slow' } = { mode: 'open' }
) {
	await world.install(context);
	const reached: string[] = [];
	await context.route(`${SIGNTHIS}/**`, async (route) => {
		reached.push(new URL(route.request().url()).pathname);
		if (gate.mode === 'refuse') return route.abort('connectionrefused');
		if (gate.mode === 'slow') await new Promise((resolve) => setTimeout(resolve, 15_000));
		return route.continue();
	});
	return { reached, gate };
}

async function authenticator(context: BrowserContext, target: Page, key: Key): Promise<void> {
	const cdp = await context.newCDPSession(target);
	await cdp.send('WebAuthn.enable');
	const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true
		}
	});
	await cdp.send('WebAuthn.addCredential', {
		authenticatorId,
		credential: {
			credentialId: Buffer.from(key.credentialId).toString('base64'),
			isResidentCredential: true,
			rpId: 'getvela.app',
			privateKey: key.pkcs8.toString('base64'),
			userHandle: Buffer.from('Member').toString('base64'),
			signCount: 0
		}
	});
}

async function shots(page: Page, name: string): Promise<string[]> {
	mkdirSync(SHOTS, { recursive: true });
	const paths: string[] = [];
	for (const [label, size] of [
		['phone', PHONE],
		['desktop', DESKTOP]
	] as const) {
		await page.setViewportSize(size);
		await page.waitForTimeout(700);
		const path = `${SHOTS}/${name}-${label}.png`;
		await page.screenshot({ path });
		paths.push(path);
	}
	await page.setViewportSize(PHONE);
	await page.waitForTimeout(300);
	return paths;
}

/** In the SignThis window: the member's key, then Sign. Returns what the page showed. */
async function signThere(context: BrowserContext, popup: Page, key: Key, shot: string) {
	await authenticator(context, popup, key);
	await popup.waitForLoadState('domcontentloaded');
	expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
	const sign = popup.getByRole('button', { name: 'Sign', exact: true });
	await expect(sign).toBeVisible({ timeout: 60_000 });
	const shown = (await popup.locator('body').innerText()).replace(/\s+/g, ' ');
	mkdirSync(SHOTS, { recursive: true });
	await popup.screenshot({ path: `${SHOTS}/${shot}.png` });
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	const closed = popup.waitForEvent('close', { timeout: 60_000 });
	await sign.click();
	await closed;
	return shown;
}

const asks = (page: Page) =>
	page.evaluate(() => (window as unknown as { __walletPasskeyAsks: number }).__walletPasskeyAsks);

async function openProposal(page: Page) {
	const row = page.getByRole('main').getByText('Send 0.1 xDAI', { exact: true }).first();
	await expect(row).toBeVisible({ timeout: 90_000 });
	await row.click();
	await expect(page.getByRole('heading', { name: 'Multisig transaction' })).toBeVisible();
}

test('(m1) a member approves on SignThis: the approval the core accepted reaches the mailbox', async ({
	context,
	page
}) => {
	const step = (l: string) => console.log(`[multisig m1] ${l}`);
	const key = await freshKey();
	const world = new MultisigWorld();
	world.simulates = true;
	world.traces = true;
	// Three members, three approvals needed: the member's is the second.
	const ms = await multisigOf([key.address, OUTSIDE.address, THIRD], 3, 'Live approval', '0x51');
	world.record(ms);
	const hash = await world.proposeAsOutsideOwner(
		100,
		ms.address,
		transferTx(RECIPIENT, 10n ** 17n, 0)
	);
	step(`member ${key.address}; multisig ${ms.address}; proposal ${hash}`);
	const net = await network(context, world);
	await seed(context, key);
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await useWorldNetworks(page);
	await holdMultisig(page, ms);
	await openProposal(page);
	const approve = page.getByRole('button', { name: 'Approve', exact: true });
	await expect(approve).toBeEnabled({ timeout: 60_000 });
	expect(net.reached).toContain(`/b/${H}/sign.html`);
	step('the sheet checked the page; Approve is open');
	for (const p of await shots(page, 'i-multisig-approve')) step(`screenshot ${p}`);
	// The short sheet: the hashes, number and technical rows behind one closed
	// "Details"; at phone width, one screen.
	const details = page.getByTestId('proposal-details');
	await expect(details).toBeVisible();
	await expect(details).not.toHaveAttribute('open');
	await expect(page.getByText('The hashes signed')).toBeHidden();
	const fit = await page.evaluate(() => {
		const dialog = document.querySelector('[role="dialog"]');
		const scroller = [dialog, ...(dialog?.querySelectorAll('*') ?? [])].find(
			(el) =>
				el instanceof HTMLElement &&
				el.scrollHeight > el.clientHeight + 1 &&
				getComputedStyle(el).overflowY !== 'visible'
		) as HTMLElement | undefined;
		return scroller
			? { scrolls: true, over: scroller.scrollHeight - scroller.clientHeight }
			: { scrolls: false, over: 0 };
	});
	step(
		`at phone width the closed sheet ${fit.scrolls ? `scrolls by ${fit.over} px` : 'fits one screen'}`
	);
	const blocks = await page.evaluate(() =>
		[...document.querySelectorAll('[role="dialog"] *')]
			.filter(
				(el) =>
					el instanceof HTMLElement &&
					el.offsetHeight > 24 &&
					el.parentElement?.closest('[role="dialog"]') &&
					el.parentElement?.childElementCount &&
					el.parentElement.querySelector(':scope > [data-testid="proposal-details"]')
			)
			.map(
				(el) =>
					`${(el as HTMLElement).dataset.testid ?? el.className.toString().split(' ')[0] ?? el.tagName}:${(el as HTMLElement).offsetHeight}`
			)
	);
	step(`the sheet's blocks (px): ${blocks.join(', ')}`);
	await details.locator(':scope > summary').click();
	await expect(page.getByText('The hashes signed')).toBeVisible();
	for (const p of await shots(page, 'i-multisig-approve-details')) step(`screenshot ${p}`);
	await details.locator(':scope > summary').click();
	const popupOpened = context.waitForEvent('page');
	await approve.click();
	const popup = await popupOpened;
	const shown = await signThere(context, popup, key, 'i-multisig-approve-slip');
	step(`SignThis showed: ${JSON.stringify(shown.slice(0, 500))}`);
	await expect.poll(() => world.submissions.length, { timeout: 60_000 }).toBeGreaterThanOrEqual(1);
	const submitted = world.submissions[world.submissions.length - 1] as {
		approval: { owner?: string; type?: string };
	};
	step(`the mailbox took: ${JSON.stringify(submitted.approval).slice(0, 300)}…`);
	expect(String(submitted.approval.owner).toLowerCase()).toBe(key.address.toLowerCase());
	const proposal = world.mailbox.find((p) => p.safeTxHash.toLowerCase() === hash.toLowerCase());
	expect(proposal?.approvals).toHaveLength(2);
	expect(await asks(page)).toBe(0);
	step('two approvals in the mailbox; the wallet asked no passkey itself');
});

test('(m5) a member whose key is outside SignThis (an outside wallet): "Approve with another wallet" opens the hashes', async ({
	context,
	page
}) => {
	const step = (l: string) => console.log(`[multisig m5] ${l}`);
	const key = await freshKey();
	const world = new MultisigWorld();
	world.simulates = true;
	world.traces = true;
	// The member here, the proposer (approved), and THIRD — kept as an
	// outside wallet: its row offers "Sign with another wallet".
	const ms = await multisigOf([key.address, OUTSIDE.address, THIRD], 3, 'Outside approval', '0x55');
	world.record(ms);
	const hash = await world.proposeAsOutsideOwner(
		100,
		ms.address,
		transferTx(RECIPIENT, 10n ** 17n, 0)
	);
	step(`multisig ${ms.address}; proposal ${hash}`);
	await network(context, world);
	await seed(context, key);
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await useWorldNetworks(page);
	await holdMultisig(page, ms);
	await page.evaluate((third) => {
		const rows = JSON.parse(localStorage.getItem('vela.multisigAccounts') ?? '[]');
		rows[0].members = { ...(rows[0].members ?? {}), [third]: { kind: 'wallet' } };
		localStorage.setItem('vela.multisigAccounts', JSON.stringify(rows));
	}, THIRD);
	await page.reload();
	await openProposal(page);
	const outsideButton = page.getByRole('button', { name: 'Approve with another wallet' }).first();
	await expect(outsideButton).toBeVisible({ timeout: 60_000 });
	await expect(page.getByTestId('proposal-details')).toBeVisible();
	await outsideButton.click();
	await expect(page.getByTestId('proposal-details')).toHaveCount(0, { timeout: 30_000 });
	await expect(page.getByTestId('review-hashes')).toBeAttached();
	step('"Approve with another wallet" pressed: the whole sheet, the hashes signed open');
	await page.getByTestId('review-hashes').scrollIntoViewIfNeeded();
	for (const p of await shots(page, 'i-multisig-outside-member')) step(`screenshot ${p}`);
});

test('(m2) "approve and execute": one press, one SignThis window, one signature', async ({
	context,
	page
}) => {
	// Stage 3 run (2026-11-28): the press opens ONE SignThis window (the
	// sheet's fix: the core signs once), and it waits for its request — but in
	// this stood-in world the executor's own operation stops before its
	// signature, after the relay's gas estimate, with the core's "unknown
	// failure". What the world lacks for it is not found yet; see the report.
	test.fixme(process.env.VELA_LIVE_EXECUTE !== '1', 'the stood-in world cannot execute yet');
	const step = (l: string) => console.log(`[multisig m2] ${l}`);
	const key = await freshKey();
	const world = new MultisigWorld();
	world.simulates = true;
	world.traces = true;
	// Two members, two approvals: the outside owner's, and the executor's own as msg.sender.
	const ms = await multisigOf([key.address, OUTSIDE.address], 2, 'Live execute', '0x52');
	world.record(ms);
	world.balances.set(`100:${ms.address.toLowerCase()}`, 10n ** 18n);
	world.balances.set(`100:${key.address.toLowerCase()}`, 10n ** 18n);
	// Deployed on Gnosis: the execution is the multisig's own, with no deployment.
	world.safes.set(`100:${ms.address.toLowerCase()}`, {
		owners: ms.owners,
		threshold: ms.threshold,
		nonce: 0
	});
	await world.proposeAsOutsideOwner(100, ms.address, transferTx(RECIPIENT, 10n ** 17n, 0));
	await network(context, world);
	const methods: string[] = [];
	const relay = happyRelay(USER_OP_HASH, TX_HASH, () => 'pending');
	await stubRelay(context, RELAY, (method, params) => {
		methods.push(method);
		return relay(method, params);
	});
	await seed(context, key);
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await useWorldNetworks(page);
	await holdMultisig(page, ms);
	const said: string[] = [];
	page.on('console', (message) => said.push(`${message.type()}: ${message.text()}`));
	await openProposal(page);
	const both = page.getByRole('button', { name: 'Approve and execute', exact: true });
	await expect(both).toBeEnabled({ timeout: 90_000 });
	step('"Approve and execute" is offered and open');
	for (const p of await shots(page, 'i-multisig-approve-execute')) step(`screenshot ${p}`);
	let windows = 0;
	context.on('page', () => (windows += 1));
	const popupOpened = context.waitForEvent('page');
	await both.click();
	const popup = await popupOpened;
	const shown = await signThere(context, popup, key, 'i-multisig-execute-slip').catch(
		(error: unknown) => {
			for (const line of said.filter((l) => /error|warn|UserOp|multisig|relay|fee/i.test(l)))
				step(`console ${line.slice(0, 300)}`);
			step(`relay methods asked: ${[...new Set(methods)].join(', ')}`);
			throw error;
		}
	);
	step(`SignThis showed: ${JSON.stringify(shown.slice(0, 500))}`);
	await expect
		.poll(() => methods.includes('eth_sendUserOperation'), { timeout: 90_000 })
		.toBe(true);
	step(`relay methods asked: ${[...new Set(methods)].join(', ')}`);
	expect(windows).toBe(1);
	expect(await asks(page)).toBe(0);
	step('one window, one signature, the operation sent; the wallet asked no passkey itself');
});

test('(m3) the check line under "Share it again"', async ({ context, page }) => {
	const step = (l: string) => console.log(`[multisig m3] ${l}`);
	const key = await freshKey();
	const world = new MultisigWorld();
	const ms = await multisigOf([key.address, OUTSIDE.address], 2, 'Unshared', '0x53');
	// Not recorded by the service, and not shared from here: "Share it again".
	const gate = { mode: 'slow' as 'open' | 'refuse' | 'slow' };
	await network(context, world, gate);
	// The service will not take its record now: it stays "not shared".
	await context.route('https://safe-genesis.getvela.app/api/import', (route) =>
		route.fulfill({
			status: 503,
			headers: { 'access-control-allow-origin': '*' },
			body: 'busy'
		})
	);
	await seed(context, key);
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await useWorldNetworks(page);
	await page.evaluate(
		({ row, address }) => {
			localStorage.setItem('vela.multisigAccounts', JSON.stringify([row]));
			localStorage.setItem('vela.activeMultisig', address);
		},
		{ row: { ...storedRow(ms), recorded: false, shared: false }, address: ms.address }
	);
	await page.goto('/en/settings');
	const share = page.getByRole('button', { name: 'Share it again', exact: true });
	await expect(share).toBeVisible({ timeout: 90_000 });
	await share.scrollIntoViewIfNeeded();
	await expect(page.getByText('Checking the signing page…').first()).toBeVisible({
		timeout: 30_000
	});
	await expect(share).toBeDisabled();
	step('"Share it again" is shut while the page is checked, and says so');
	for (const p of await shots(page, 'j-share-again-checking')) step(`screenshot ${p}`);
	gate.mode = 'refuse';
	await page.reload();
	await expect(share).toBeVisible({ timeout: 90_000 });
	const failed = page.getByTestId('signthis-door-failed');
	await expect(failed).toBeVisible({ timeout: 60_000 });
	await failed.scrollIntoViewIfNeeded();
	step(`the line says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`);
	// A ceremony (the owner's proof) is never recovery: no offer, however long.
	await expect(page.getByTestId('signthis-recovery-use')).toHaveCount(0);
	for (const p of await shots(page, 'j-share-again-failed')) step(`screenshot ${p}`);
});

test('(m4) the check line under "Create"', async ({ context, page }) => {
	const step = (l: string) => console.log(`[multisig m4] ${l}`);
	const key = await freshKey();
	const world = new MultisigWorld();
	const gate = { mode: 'slow' as 'open' | 'refuse' | 'slow' };
	await network(context, world, gate);
	await seed(context, key);
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await useWorldNetworks(page);
	await page.goto('/en/settings');
	await page
		.getByRole('button', { name: /Switch account/ })
		.first()
		.click();
	await page.getByRole('button', { name: 'Create multisig', exact: true }).click();
	const dialog = page.getByRole('dialog', { name: 'New multisig' });
	await expect(dialog).toBeVisible({ timeout: 30_000 });
	await dialog.getByPlaceholder('e.g. Team fund').fill('Team fund');
	const mine = dialog.getByRole('checkbox').first();
	if (!(await mine.isChecked())) await mine.check({ force: true });
	await dialog.getByPlaceholder("Member's address (0x…)").fill(OUTSIDE.address);
	await dialog.getByRole('button', { name: 'Add', exact: true }).click();
	await dialog.getByRole('button', { name: 'Next', exact: true }).click();
	await dialog.getByRole('button', { name: 'Next', exact: true }).click();
	const create = dialog.getByRole('button', { name: 'Create', exact: true });
	await expect(create).toBeVisible({ timeout: 30_000 });
	// Its first network: Gnosis, the world's chain.
	const gnosis = dialog.getByRole('radio', { name: 'Gnosis', exact: true });
	if (!(await gnosis.isVisible()))
		await dialog.getByRole('button', { name: /^More networks/ }).click();
	await gnosis.click();
	await expect(dialog.getByText('Checking the signing page…')).toBeVisible({ timeout: 30_000 });
	await expect(create).toBeDisabled();
	step('"Create" is shut while the page is checked, and says so');
	for (const p of await shots(page, 'j-create-multisig-checking')) step(`screenshot ${p}`);
	await expect(create).toBeEnabled({ timeout: 60_000 });
	step('the check passed: "Create" is open');
	for (const p of await shots(page, 'j-create-multisig-ready')) step(`screenshot ${p}`);
});
