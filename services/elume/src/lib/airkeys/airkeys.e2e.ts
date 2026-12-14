// An AirKeys `evm-sign` request in the browser: opened as a link (`/inspect#r=<base64url(bytes)>`),
// pasted into the box, and filmed from a Lumen Code of `airkeys-evm-sign.json` by /scan. The
// digits shown must be the phone's (the digest's first 4 bytes, pinned in fixtures.ts from an
// independent implementation), and the engine's report follows.
//
// Every outside request is refused (as in the SignThis suite), so the engine's report is its
// offline one. AIRKEYS_E2E_OUT=<dir> also saves a screenshot and the panel's text per case.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { expect, test, type Page } from '@playwright/test';
import { bytesOf, FROM, HELLO, request, SAFE_USDC } from './fixtures.ts';

const OUT = process.env.AIRKEYS_E2E_OUT;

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
	const panel = await page.getByTestId('airkeys').innerText();
	const report = (await page.getByTestId('result').count())
		? await page.getByTestId('result').first().innerText()
		: null;
	fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ panel, report }, null, 2));
}

const linkTo = (bytes: Uint8Array) => `/inspect#r=${Buffer.from(bytes).toString('base64url')}`;
const SAFE_TX = bytesOf(request({ typedData: SAFE_USDC.typedData }));
const digits = (digest: string) => digest.slice(2, 10);

test.describe('an AirKeys request', () => {
	test('a Safe transaction from a link: the phone’s digits, what is signed, the report', async ({
		page
	}) => {
		await offline(page);
		await page.goto(linkTo(SAFE_TX));
		const panel = page.getByTestId('airkeys');
		await expect(panel).toBeVisible({ timeout: 30_000 });
		await expect(page.getByTestId('airkeys-digits')).toHaveText(digits(SAFE_USDC.digest));
		await expect(page.getByTestId('airkeys-compare')).toContainText('They must be the same.');
		const what = page.getByTestId('airkeys-what');
		await expect(what).toHaveAttribute('data-kind', 'safe-tx');
		await expect(what).toContainText('A Safe transaction');
		await expect(page.getByTestId('airkeys-chain')).toHaveText('Base (8453)');
		await expect(page.getByTestId('airkeys-safetxhash')).toContainText('safeTxHash');
		await expect(page.getByTestId('airkeys-signer')).toContainText('#0');
		await expect(page.getByTestId('airkeys-signer')).toContainText('EOA');
		// The rest behind disclosures: the full digest, and the derivation's check.
		await expect(page.getByTestId('airkeys-digest')).toBeHidden();
		await page.getByTestId('airkeys-details').locator('> summary').click();
		await expect(page.getByTestId('airkeys-digest')).toHaveText(SAFE_USDC.digest);
		await expect(page.getByTestId('airkeys-checks')).toContainText('eth_signTypedData_v4');
		await expect(page.getByTestId('airkeys-threshold')).toContainText('threshold');
		// Grades in words, as the SignThis panel's.
		const grades = await panel
			.getByTestId('signthis-grade')
			.evaluateAll((els) => els.map((e) => e.getAttribute('data-basis')));
		for (const g of ['Verified', 'Claim', 'Inference']) expect(grades).toContain(g);
		expect(grades).not.toContain('Simulated');
		// The engine's own report of the typed data, below the panel.
		const result = page.getByTestId('result');
		await expect(result).toBeVisible({ timeout: 30_000 });
		await expect(page.getByTestId('overview')).toBeVisible({ timeout: 30_000 });
		await expect(result).toContainText('Safe');
		// The panel comes first.
		const first = await page.evaluate(() => {
			const a = document.querySelector('[data-testid=airkeys]')!;
			const r = document.querySelector('[data-testid=result]')!;
			return !!(a.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING);
		});
		expect(first).toBe(true);
		// The link stays the one that was opened.
		expect(page.url()).toContain(linkTo(SAFE_TX).slice('/inspect'.length));
		await record(page, 'a-safe-tx');
	});

	test('a message: its digits and its text', async ({ page }) => {
		await offline(page);
		await page.goto(linkTo(bytesOf(request({ message: HELLO.message }))));
		await expect(page.getByTestId('airkeys-digits')).toHaveText(digits(HELLO.digest), {
			timeout: 30_000
		});
		await expect(page.getByTestId('airkeys-message')).toHaveText('Hello from AirKeys');
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await record(page, 'b-message');
	});

	test('an invalid request: the reason, no digits, no report', async ({ page }) => {
		await offline(page);
		const bad = request(
			{ typedData: SAFE_USDC.typedData },
			{ from: { ...FROM, address: FROM.address.toLowerCase() } }
		);
		await page.goto(linkTo(bytesOf(bad)));
		await expect(page.getByTestId('airkeys-stopped')).toBeVisible({ timeout: 30_000 });
		await expect(page.getByTestId('airkeys-reason')).toHaveText('bad_checksum');
		await expect(page.getByTestId('airkeys-digits')).toHaveCount(0);
		await expect(page.getByTestId('result')).toHaveCount(0);
		await record(page, 'c-invalid');
	});

	test('in Simplified Chinese', async ({ page }) => {
		await offline(page);
		await page.goto(`/zh-hans${linkTo(SAFE_TX)}`);
		await expect(page.getByTestId('airkeys')).toContainText('AirKeys 签名请求', {
			timeout: 30_000
		});
		await expect(page.getByTestId('airkeys-digits')).toHaveText(digits(SAFE_USDC.digest));
		await expect(page.getByTestId('airkeys-what')).toContainText('一笔 Safe 交易');
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
		await record(page, 'd-zh');
	});

	test('pasted into the box', async ({ page }) => {
		await offline(page);
		await page.goto('/inspect');
		const text = JSON.stringify(request({ typedData: SAFE_USDC.typedData }), null, 2);
		await expect(async () => {
			await page.locator('#request').fill(text);
			await page.locator('#request').press('ControlOrMeta+Enter');
			await expect(page.getByTestId('airkeys')).toBeVisible({ timeout: 2000 });
		}).toPass({ timeout: 30_000 });
		await expect(page.getByTestId('airkeys-digits')).toHaveText(digits(SAFE_USDC.digest));
		await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
	});
});

test('the scan path: airkeys-evm-sign.json filmed from a Lumen Code', async ({ page, context }) => {
	test.setTimeout(120_000);
	const bytes = SAFE_TX;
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
		{ file: [...bytes], name: 'airkeys-evm-sign.json' }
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
	await expect(received).toContainText('AirKeys evm-sign');
	await expect(received).toContainText('airkeys-evm-sign.json');
	await received.getByRole('button', { name: /Inspect this request/ }).click();
	await expect(page).toHaveURL(
		new RegExp(`/inspect#r=${Buffer.from(bytes).toString('base64url')}$`)
	);
	await expect(page.getByTestId('airkeys-digits')).toHaveText(digits(SAFE_USDC.digest));
	await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
	await record(page, 'e-scan-inspected');
});
