/**
 * §39 (R22 follow-up, r22-3 / r22-4): charged = shown on a relay whose gas
 * price MOVES — on a Gnosis fork, a Send's real operation bundled by the
 * harness's relay (`relay.py`, `MOVING_GAS` / `POST /v1/test/gas`).
 *
 * The relay here publishes no in-band per-gas price, so an execution's fee is
 * the Marked charge (3 × gas × max(the relay's price, the chain's)); the
 * prices set stay above the fork's ~1 gwei and under the core's bound of
 * three times it.
 *
 * - (b) the quote FALLS between the look and the press: it lands, and the
 *   fee recipient receives exactly the figure the sheet showed at the press;
 * - (c) the quote RISES under the press: nothing is signed or sent, the stop
 *   says why ("The network fee went up to ≈ … since you pressed; nothing was
 *   signed. Press again to pay …"), and the next press lands charging exactly
 *   the figure it shows;
 * - (a) the price moves up and down on EVERY quote: every press either lands
 *   at exactly the figure it showed or stops with those words — never a
 *   charge above what was shown, and never a livelock.
 */
import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';
import { en } from '../live-helpers';
import { RELAY, balanceOf, enterParallel, setBalance, useHarness } from './harness';

const SHOTS = 'e2e/onchain/.shots';
const RECIPIENT = '0x000000000000000000000000000000000000bEEF';
/** relay.py's FEE_RECIPIENT: where every in-band fee goes. */
const FEE_RECIPIENT = '0x5c3D966577b66a12B815119f1af452Ed7adf260c';

/** Set the relay's gas cycle (gwei), from its start. */
async function gas(gwei: number[]): Promise<void> {
	const r = await fetch(`${RELAY}/v1/test/gas`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ gwei })
	});
	expect(r.ok).toBe(true);
}

const gwei = (wei: bigint) => Number(wei) / 1e9;

function calls(body: string | null): { method?: string }[] {
	if (!body) return [];
	try {
		const parsed = JSON.parse(body) as { method?: string } | { method?: string }[];
		return Array.isArray(parsed) ? parsed : [parsed];
	} catch {
		return [];
	}
}

async function shot(page: Page, name: string): Promise<void> {
	await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
}

/**
 * The harness pointed at, with the relay's quotes watched: every operation
 * sent counted, every gas price the wallet was quoted kept (ms since the
 * start, gwei). The relay is made one that reports its network fee per gas
 * (`networkFeePerGas`, as vela-relay's quote does): relay.py's moving price
 * is then the network price the Marked charge is based on — without it the
 * core bases the charge on the chain's own price, and the relay's move moves
 * nothing.
 */
async function movingRelay(context: BrowserContext) {
	await useHarness(context);
	// Gnosis is the fork, and only the fork.
	await context.route(
		(url) => url.hostname !== '127.0.0.1' && /gnosis/i.test(url.href),
		(route) => route.abort()
	);
	const relay = {
		submitted: 0,
		t0: Date.now(),
		seen: [] as { at: number; gwei: number }[],
		/** Send's press reads the relay's float first: held here while `holdFloat`. */
		holdFloat: false,
		floatAsked: 0,
		release: () => {}
	};
	await context.route(`${RELAY}/**`, async (route: Route) => {
		if (
			relay.holdFloat &&
			route.request().method() === 'GET' &&
			route.request().url().includes('/v1/treasury/')
		) {
			relay.floatAsked += 1;
			await new Promise<void>((resolve) => (relay.release = resolve));
			return route.continue();
		}
		const asked = calls(route.request().postData());
		if (asked.some((c) => c.method === 'eth_sendUserOperation')) relay.submitted += 1;
		if (!asked.some((c) => c.method === 'pimlico_getUserOperationGasPrice'))
			return route.continue();
		const response = await route.fetch();
		const body = (await response.json()) as unknown;
		const rows = (Array.isArray(body) ? body : [body]) as {
			result?: Record<string, { maxFeePerGas: string; networkFeePerGas?: string }>;
		}[];
		for (const row of rows) {
			for (const tier of Object.values(row.result ?? {})) {
				tier.networkFeePerGas = tier.maxFeePerGas;
			}
			const standard = row.result?.standard?.maxFeePerGas;
			if (standard) relay.seen.push({ at: Date.now() - relay.t0, gwei: gwei(BigInt(standard)) });
		}
		return route.fulfill({ response, json: body });
	});
	return relay;
}

/** The Marked charge at `g` gwei for 5.6 M gas (the relay's estimate for a deployed account): 3 × gas × price. */
const atPrice = (g: number) => 3n * 5_600_000n * BigInt(Math.round(g * 1e9));

// The relay's own fixed price again for whatever runs next on this harness.
test.afterEach(async () => {
	await gas([]);
});

/**
 * The plain Send, on the same moving price: a fall between the look and the
 * press signs the figure shown; a rise stops — "The network fee went up since
 * you pressed, so nothing was signed…" — sends nothing, and the next press
 * pays the figure then shown.
 */
test('a Send on a moving relay price: a fall lands at the figure shown; a rise stops, said why, and the next press pays its shown figure', async ({
	page,
	context
}) => {
	test.setTimeout(600_000);
	const relay = await movingRelay(context);
	page.on('pageerror', (e) => console.log(`[pageerror] ${e.message.slice(0, 300)}`));
	const FROM = '0xD400866e00B055B20752a826CD5C89b811de130b'; // Parallel One (deployed on Gnosis)
	await gas([2]);
	await enterParallel(page, [FROM]);
	await setBalance(FROM, 2n * 10n ** 18n);
	const AMOUNT = 10n ** 16n; // 0.01 xDAI
	const FEE_MOVED = en('send.feeMoved');

	const feeRow = () =>
		page.getByText(en('send.estFeeLabel'), { exact: true }).first().locator('xpath=..');
	const rowText = async () => (await feeRow().innerText()).replace(/\s+/g, ' ').trim();
	const confirm = () => page.getByRole('button', { name: en('send.confirmSendBtn') });

	async function send(name: string, look: number, pressAt: number) {
		await gas([look]);
		await page.reload();
		await page
			.getByRole('button', { name: en('componentsUi.dock.send'), exact: true })
			.first()
			.click();
		await page
			.getByRole('button', { name: /^xDAI Gnosis/ })
			.last()
			.click({ timeout: 60_000 });
		await page.getByRole('textbox', { name: en('send.recipientLabel') }).fill(RECIPIENT);
		await page.getByRole('textbox', { name: 'xDAI' }).fill('0.01');
		const advance = page.getByRole('button', { name: en('send.continueBtn') });
		await expect(advance).toBeEnabled({ timeout: 60_000 });
		await advance.click();
		await expect(confirm()).toBeEnabled({ timeout: 60_000 });
		const lookFigure = String(Number(atPrice(look)) / 1e18);
		await expect.poll(rowText, { timeout: 60_000 }).toContain(lookFigure);
		const stops: string[] = [];
		for (let n = 1; n <= 4; n++) {
			const shown = await rowText();
			const before = await balanceOf(FEE_RECIPIENT);
			const paidBefore = await balanceOf(RECIPIENT);
			const sentBefore = relay.submitted;
			const stop = page.getByText(FEE_MOVED, { exact: true });
			console.log(`[send ${name}] press ${n} at ${Date.now() - relay.t0} ms on "${shown}"`);
			await expect(confirm()).toBeEnabled({ timeout: 60_000 });
			if (n === 1) {
				// Send freezes its figures at the press; the price moves UNDER it:
				// the press's read of the relay's float is held while the fee card
				// asks again and meets `pressAt` — then the signature's moment comes.
				relay.holdFloat = true;
				const asked = relay.floatAsked;
				await confirm().click();
				await expect.poll(() => relay.floatAsked, { timeout: 30_000 }).toBeGreaterThan(asked);
				const quotes = relay.seen.length;
				await gas([pressAt]);
				await expect
					.poll(() => relay.seen.slice(quotes).some((s) => s.gwei === pressAt), {
						timeout: 120_000
					})
					.toBe(true);
				await page.waitForTimeout(2_000);
				// The row still draws the figure pressed.
				expect(await rowText()).toBe(shown);
				relay.holdFloat = false;
				relay.release();
			} else {
				await confirm().click();
			}
			let landed = false;
			await expect
				.poll(
					async () => {
						landed = (await balanceOf(FEE_RECIPIENT)) > before;
						return landed || (await stop.isVisible());
					},
					{ timeout: 180_000, intervals: [500] }
				)
				.toBe(true);
			if (!landed) {
				stops.push(FEE_MOVED);
				await shot(page, `fee-moves-send-${name}-stop-${n}`);
				// Nothing signed, nothing sent, nothing charged.
				expect(relay.submitted).toBe(sentBefore);
				expect(await balanceOf(FEE_RECIPIENT)).toBe(before);
				console.log(`[send ${name}] press ${n}: stopped: "${FEE_MOVED}"`);
				await expect.poll(rowText, { timeout: 60_000 }).not.toBe(shown);
				continue;
			}
			await expect.poll(async () => (await balanceOf(RECIPIENT)) - paidBefore).toBe(AMOUNT);
			const charged = (await balanceOf(FEE_RECIPIENT)) - before;
			await shot(page, `fee-moves-send-${name}-sent`);
			console.log(
				`[send ${name}] press ${n}: shown "${shown}" → landed; fee recipient received ${charged} wei`
			);
			return { stops, shown, charged };
		}
		throw new Error(`[send ${name}] no press landed`);
	}

	// A fall between the look and the press: the figure shown is signed.
	const fell = await send('falls', 2, 1.5);
	expect(fell.stops).toEqual([]);
	expect(fell.shown).toContain('0.0336');
	expect(fell.charged).toBe(atPrice(2));
	// A rise under the press: stopped, said why; the next press pays the new figure.
	const rose = await send('rises', 1.5, 2.5);
	expect(rose.stops).toHaveLength(1);
	expect(rose.shown).toContain('0.042');
	expect(rose.charged).toBe(atPrice(2.5));
	console.log(
		`[send] the wallet was quoted: ${relay.seen.map((s) => `${s.at}ms:${s.gwei}`).join(', ')}`
	);
});
