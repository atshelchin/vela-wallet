// A SignThis request in the browser, opened exactly as the signing page hands it over:
// `/inspect#r=<base64url(request bytes)>` (signthis.dev src/page/explainer.ts), with the bytes
// built from the conformance vectors as the signing page's own harness builds them
// (dev/samples.ts), and as a Lumen Code of `signthis-request.json` filmed by /scan.
//
// Every outside request is refused (as in the Inspect suite), so the engine's report is its
// offline one. SIGNTHIS_E2E_OUT=<dir> also saves a screenshot and the panel's text per case.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { expect, test, type Page } from '@playwright/test';
import { analyse } from '#lib/vendor/signthis/core/analyse.ts';
import { ACCOUNT, inspectPath, requestBytes, vector, VELA } from './fixtures.ts';

/** The fingerprint SignThis's own analyse() gives for a vector's recipe (what the signing page shows). */
const fingerprint = (name: string) => analyse(vector(name).recipe).view.fingerprint;

const OUT = process.env.SIGNTHIS_E2E_OUT;

async function offline(page: Page) {
	await page.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
		if (local && url.pathname.startsWith('/api/rpc/'))
			return route.fulfill({ status: 404, body: '{"error":"not configured"}' });
		return local ? route.fallback() : route.abort('blockedbyclient');
	});
}

async function record(page: Page, name: string) {
	if (!OUT) return;
	fs.mkdirSync(OUT, { recursive: true });
	await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
	const panel = await page.getByTestId('signthis').innerText();
	const overview = (await page.getByTestId('overview').count())
		? await page.getByTestId('overview').first().innerText()
		: null;
	fs.writeFileSync(
		path.join(OUT, `${name}.json`),
		JSON.stringify({ url: page.url().slice(0, 120), panel, overview }, null, 2)
	);
}

/** Opens the link and checks the challenge digits against the vector's own `expect`. */
async function open(page: Page, name: string, o: Parameters<typeof requestBytes>[1] = {}) {
	await offline(page);
	await page.goto(inspectPath(requestBytes(name, o)));
	const panel = page.getByTestId('signthis');
	await expect(panel).toBeVisible({ timeout: 30_000 });
	const v = vector(name);
	await expect(page.getByTestId('signthis-fingerprint')).toHaveText(fingerprint(name));
	await expect(page.getByTestId('signthis-challenge-hex')).toHaveText(v.expect!);
	return panel;
}

test.describe('a SignThis request opened from the signing page’s link', () => {
	test('(a) the ERC-20 transfer SafeOp: challenge, reading, the Safe’s call explained', async ({
		page
	}) => {
		const panel = await open(page, VELA.transfer);
		await expect(page.getByTestId('signthis-equal')).toBeVisible();
		await expect(page.getByTestId('signthis-wrapper')).toHaveAttribute('data-kind', 'SafeOp');
		await expect(panel.getByTestId('signthis-call').first()).toContainText('transfer');
		await expect(page.getByTestId('signthis-claims')).toContainText('Elume test');
		const derived = page.getByTestId('signthis-derived');
		await expect(derived).toHaveAttribute('data-shape', 'safe-op');
		await expect(page.getByTestId('signthis-checks')).toBeVisible();
		await expect(page.getByTestId('signthis-limits')).toContainText('EntryPoint');
		// Grades in words: verified, inference, inconclusive, claim.
		const grades = await panel
			.getByTestId('signthis-grade')
			.evaluateAll((els) => els.map((e) => e.getAttribute('data-basis')));
		for (const g of ['Verified', 'Claim', 'Inference', 'Inconclusive']) expect(grades).toContain(g);
		expect(grades).not.toContain('Simulated');
		// The engine's own report of the call, below the panel.
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await expect(page.getByTestId('overview')).toBeVisible({ timeout: 30_000 });
		// The link stays the signing page's own.
		expect(page.url()).toContain(inspectPath(requestBytes(VELA.transfer)).slice('/inspect'.length));
		await record(page, 'a-erc20-transfer');
		// The SafeOp as a user operation, on request; and back.
		await page.getByTestId('signthis-mode').click();
		await expect(derived).toHaveAttribute('data-mode', 'userOp');
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await record(page, 'a-erc20-transfer-as-user-op');
	});

	test('(b) the batch with a fee leg: four calls from the Safe', async ({ page }) => {
		await open(page, VELA.batch);
		await expect(page.getByTestId('signthis-derived')).toContainText('4');
		await expect(page.locator('[data-kind=batch]')).toBeVisible();
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await record(page, 'b-batch');
	});

	test('(c) personal_sign: the message the Safe signs', async ({ page }) => {
		await open(page, VELA.personalSign);
		await expect(page.getByTestId('signthis-message')).toHaveText('Hello');
		await expect(page.getByTestId('signthis-derived')).toHaveAttribute('data-shape', 'message');
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await record(page, 'c-personal-sign');
	});

	test('typed data (a Permit) and a multisig approval: the panel beside their report', async ({
		page
	}) => {
		for (const [name, shape] of [
			[VELA.typedV4, 'typed-data'],
			[VELA.approval, 'approval']
		] as const) {
			await open(page, name);
			await expect(page.getByTestId('signthis-derived')).toHaveAttribute('data-shape', shape);
			await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
			await expect(page.getByTestId('signthis')).toBeVisible();
			await record(page, `c2-${shape}`);
		}
	});

	test('(d) a text sign-in: shown, and plainly not explained', async ({ page }) => {
		await open(page, VELA.signIn);
		await expect(page.getByTestId('signthis-text')).toContainText('vela-signin');
		await expect(page.getByTestId('signthis-none')).toHaveAttribute('data-why', 'text');
		// The fingerprint of a text challenge is the start of its SHA-256 (SPEC §4), said so.
		await expect(page.getByTestId('signthis-fingerprint')).toHaveAttribute('data-of', 'sha256');
		await expect(page.getByTestId('signthis-fingerprint-sha256')).toBeVisible();
		expect(fingerprint(VELA.signIn)).not.toBe(vector(VELA.signIn).expect!.slice(2, 10));
		await expect(page.getByTestId('result')).toHaveCount(0);
		await record(page, 'd-text-signin');
	});

	test('(e) a wrong expect: the challenge built, and that it differs', async ({ page }) => {
		const v = vector(VELA.transfer);
		const wrong = v.expect!.slice(0, -1) + (v.expect!.endsWith('0') ? '1' : '0');
		await open(page, VELA.transfer, { expect: wrong });
		const differs = page.getByTestId('signthis-differs');
		await expect(differs).toContainText(wrong);
		await expect(differs).toContainText('mismatch');
		await expect(page.getByTestId('signthis-equal')).toHaveCount(0);
		await record(page, 'e-wrong-expect');
	});

	test('a SafeOp that creates the account: the creation first, the call explained as before', async ({
		page
	}) => {
		await open(page, ACCOUNT.creation);
		const creation = page.getByTestId('signthis-creation');
		await expect(creation).toBeVisible();
		await expect(page.getByTestId('signthis-creation-owners').locator('button')).not.toHaveCount(0);
		await expect(page.getByTestId('signthis-creation-threshold')).toHaveText(/^\d+$/);
		// It comes before the calls, and its grades are in words.
		const order = await page.evaluate(() => {
			const c = document.querySelector('[data-testid=signthis-creation]')!;
			const sub = document.querySelector('[data-testid=signthis-substance]')!;
			return !!(c.compareDocumentPosition(sub) & Node.DOCUMENT_POSITION_FOLLOWING);
		});
		expect(order).toBe(true);
		const grades = await creation
			.getByTestId('signthis-grade')
			.evaluateAll((els) => els.map((e) => e.getAttribute('data-basis')));
		expect(grades).toContain('Verified');
		expect(grades).toContain('Inconclusive');
		await expect(page.getByTestId('signthis-limits')).toContainText('initCode');
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await record(page, 'i-safeop-creation');
	});

	test('a Coinbase Smart Wallet transfer (a raw v0.6 user operation hash)', async ({ page }) => {
		await open(page, ACCOUNT.coinbase);
		await expect(page.getByTestId('signthis-found')).toBeVisible();
		await expect(page.getByTestId('signthis-userop')).toContainText('100');
		await expect(page.getByTestId('signthis-derived')).toHaveAttribute('data-shape', 'user-op');
		await expect(page.getByTestId('signthis-attributed')).toBeVisible();
		await expect(page.getByTestId('signthis-checks')).toBeVisible();
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await expect(page.getByTestId('overview')).toBeVisible({ timeout: 30_000 });
		await record(page, 'j-coinbase-transfer');
	});

	test('calls in a hash that names no chain: shown, not attributed', async ({ page }) => {
		await open(page, ACCOUNT.unattributed);
		await expect(page.getByTestId('signthis-none')).toHaveAttribute('data-why', 'unattributed');
		await expect(page.getByTestId('result')).toHaveCount(0);
		await record(page, 'k-unattributed');
	});

	test('a refused request: the reason, nothing compared', async ({ page }) => {
		await offline(page);
		await page.goto(
			inspectPath(
				requestBytes('policy/refuse/delegatecall_target/random-address/safeop-executeUserOp')
			)
		);
		await expect(page.getByTestId('signthis-stopped')).toHaveAttribute('data-code', 'refused');
		await expect(page.getByTestId('signthis-reason')).toHaveText('delegatecall_target');
		await expect(page.getByTestId('signthis-challenge')).toHaveCount(0);
		await record(page, 'f-refused');
	});

	test('SignThis’s token table, and claims that contradict what is signed (SPEC §4.2, §4.3)', async ({
		page
	}) => {
		// The signing page's own sample `claims-token`: 25 USDC on Base, the claims say USDT.
		const claims = { requester: 'Elume test', token: 'USDT', amount: '25 USDT' };
		await open(page, VELA.transfer, { claims });
		await expect(page.getByTestId('signthis-token')).toContainText('25\u00a0USDC');
		await expect(page.getByTestId('signthis-token')).toContainText('SignThis’s own token table');
		await expect(page.getByTestId('signthis-network')).toHaveText('Base (8453)');
		await expect(page.getByTestId('signthis-claim-differs')).toHaveText(['USDT', '25 USDT']);
		const line = page.getByTestId('signthis-claim-mismatch');
		await expect(line).toHaveAttribute('data-kinds', 'symbol');
		await expect(line).toContainText('The requester says USDT. What is signed is 25\u00a0USDC.');
		// The engine's own report of the call still follows.
		await expect(page.getByTestId('overview')).toBeVisible({ timeout: 30_000 });
		await record(page, 'l-claims-differ');
		// The same request with claims that agree: nothing is said about them.
		await page.goto('about:blank');
		await open(page, VELA.transfer, { claims: { token: 'USDC', amount: '25 USDC' } });
		await expect(page.getByTestId('signthis-token')).toContainText('25\u00a0USDC');
		await expect(page.getByTestId('signthis-claim-mismatch')).toHaveCount(0);
		await expect(page.getByTestId('signthis-claim-differs')).toHaveCount(0);
	});

	test('in Simplified Chinese', async ({ page }) => {
		await offline(page);
		await page.goto(`/zh-hans${inspectPath(requestBytes(VELA.personalSign))}`);
		await expect(page.getByTestId('signthis')).toContainText('SignThis 签名请求');
		await expect(page.getByTestId('signthis-fingerprint')).toHaveText(
			fingerprint(VELA.personalSign)
		);
		await record(page, 'g-zh');
	});

	test('pasted into the box', async ({ page }) => {
		await offline(page);
		await page.goto('/inspect');
		const text = new TextDecoder().decode(requestBytes(VELA.personalSign));
		await expect(async () => {
			await page.locator('#request').fill(text);
			await page.locator('#request').press('ControlOrMeta+Enter');
			await expect(page.getByTestId('signthis')).toBeVisible({ timeout: 2000 });
		}).toPass({ timeout: 30_000 });
		await expect(page.getByTestId('signthis-fingerprint')).toHaveText(
			fingerprint(VELA.personalSign)
		);
	});
});

test('the scan path: signthis-request.json filmed from a Lumen Code', async ({ page, context }) => {
	test.setTimeout(120_000);
	const bytes = requestBytes(VELA.transfer);
	// Elume's vendored reference sender, bundled for a blank page (no CSP there).
	const bundle = await build({
		stdin: {
			contents:
				"export { preparePayload, Sender } from './src/lib/lumen/vendor/transfer.js';\n" +
				"export { Renderer } from './src/lib/lumen/vendor/render.js';",
			resolveDir: process.cwd(),
			loader: 'js'
		},
		bundle: true,
		format: 'iife',
		globalName: 'Lumen',
		write: false
	});
	const show = await context.newPage();
	await show.setContent('<canvas id="c"></canvas>');
	await show.addScriptTag({ content: bundle.outputFiles[0].text });
	const webm: string = await show.evaluate(
		async ({ file, name }) => {
			type L = {
				preparePayload: (b: Uint8Array, n: string) => Promise<unknown>;
				Sender: new (p: unknown, o: object) => { nextFrame(): { cells: unknown; layout: unknown } };
				Renderer: new (
					l: unknown,
					m: number,
					px: number,
					q: number
				) => { width: number; height: number; draw(c: unknown, px: Uint32Array): void };
			};
			const lumen = (window as unknown as { Lumen: L }).Lumen;
			const tx = new lumen.Sender(await lumen.preparePayload(new Uint8Array(file), name), {
				mode: 1,
				ecc: 1,
				X: 64,
				Y: 64
			});
			const c = document.getElementById('c') as HTMLCanvasElement;
			const g = c.getContext('2d')!;
			let renderer: InstanceType<L['Renderer']> | null = null;
			const draw = () => {
				const { cells, layout } = tx.nextFrame();
				renderer ??= new lumen.Renderer(layout, 1, 6, 2);
				c.width = renderer.width;
				c.height = renderer.height;
				const px = new Uint32Array(renderer.width * renderer.height);
				renderer.draw(cells, px);
				g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), renderer.width), 0, 0);
			};
			draw();
			const timer = setInterval(draw, 1000 / 12);
			const recorder = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' });
			const chunks: Blob[] = [];
			recorder.ondataavailable = (e) => chunks.push(e.data);
			recorder.start(200);
			await new Promise((r) => setTimeout(r, 7000));
			recorder.stop();
			await new Promise((r) => (recorder.onstop = r));
			clearInterval(timer);
			const out = new Uint8Array(await new Blob(chunks).arrayBuffer());
			let binary = '';
			for (let i = 0; i < out.length; i += 0x8000)
				binary += String.fromCharCode(...out.subarray(i, i + 0x8000));
			return btoa(binary);
		},
		{ file: [...bytes], name: 'signthis-request.json' }
	);
	await show.close();

	await offline(page);
	await page.goto('/scan');
	await expect(async () => {
		await page.getByTestId('scan-file').setInputFiles({
			name: 'code.webm',
			mimeType: 'video/webm',
			buffer: Buffer.from(webm, 'base64')
		});
		await expect(page.getByTestId('scan-page')).not.toHaveAttribute('data-phase', 'intro', {
			timeout: 2000
		});
	}).toPass({ timeout: 20_000 });
	const received = page.getByTestId('scan-received');
	await expect(received).toBeVisible({ timeout: 60_000 });
	await expect(received).toContainText('SignThis get');
	await expect(received).toContainText('signthis-request.json');
	if (OUT) await page.screenshot({ path: path.join(OUT, 'h-scan-received.png'), fullPage: true });
	await received.getByRole('button', { name: /Inspect this request/ }).click();
	// The same link the signing page would have opened: these exact bytes.
	await expect(page).toHaveURL(
		new RegExp(`/inspect#r=${Buffer.from(bytes).toString('base64url')}$`)
	);
	await expect(page.getByTestId('signthis-fingerprint')).toHaveText(fingerprint(VELA.transfer));
	await record(page, 'h-scan-inspected');
});
