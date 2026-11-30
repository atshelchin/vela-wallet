/**
 * Spec 110 I4, live: a multisig owner outside Vela that has no network — an
 * AirKeys phone — added by filming its `accounts` code and approving a
 * proposal by Lumen Code, on a local Gnosis fork with the real Safe 1.4.1
 * contracts, the real genesis service and its mailbox
 * (`scripts/onchain/multisig-fork/up.sh`).
 *
 * The phone is AirKeys' own phone app core (`AirkeysCore`, read only, as a
 * library: `rust/scripts/airkeys-phone.rs`, built by
 * `rust/scripts/airkeys-crosscheck.mjs` into `rust/target/airkeys-crosscheck`)
 * with a throwaway phrase made for the run (`AIRKEYS_PHRASE_FILE`). It reads
 * the wallet's code from the pixels the page draws, filmed into a video,
 * through its own camera path, and signs; Chromium's fake camera plays the
 * phone's screen back to the wallet (`--use-file-for-fake-video-capture`,
 * the file rewritten before each time the camera opens). Codes that are not
 * the phone's own (another request's answer, another key's, a high `s`) are
 * drawn by the core's sender, a stand-in screen.
 *
 *   scripts/onchain/multisig-fork/up.sh, bun run dev --port 5173, then
 *   AIRKEYS_PHRASE_FILE=… AIRKEYS_CAM=…/cam.y4m bunx playwright test -c playwright.onchain.config.ts e2e/onchain/airkeys.onchain.ts
 *
 * Screenshots go to `AIRKEYS_SHOTS` (390 × 844 and 1280 × 900, English and
 * Chinese).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import {
	GENESIS,
	balanceOf,
	calldata,
	enterParallel,
	rpc,
	setBalance,
	useHarness
} from './harness';

const HERE = dirname(fileURLToPath(import.meta.url));
const RUST = join(HERE, '../../../../rust');
const PHONE = join(RUST, 'target/airkeys-crosscheck/release/airkeys-phone');
const SIGN = join(RUST, 'target/airkeys-crosscheck/release/examples/sign');
const CORE = join(RUST, 'target/release/examples/airkeys_crosscheck');
/**
 * Read when the file is there, else '' and the test is skipped: read at load,
 * a missing file stopped every other suite in `e2e/onchain/` from loading.
 */
const PHRASE_FILE = process.env.AIRKEYS_PHRASE_FILE ?? '';
const PHRASE =
	PHRASE_FILE && existsSync(PHRASE_FILE) ? readFileSync(PHRASE_FILE, 'utf8').trim() : '';
/** A second throwaway phrase: another key. AirKeys' end-to-end checks' own test phrase. */
const OTHER = 'test test test test test test test test test test test junk';
const CAM = process.env.AIRKEYS_CAM ?? '/tmp/airkeys-cam.y4m';
const WORK = dirname(CAM);
const SHOTS = process.env.AIRKEYS_SHOTS ?? join(WORK, 'shots');
const RECIPIENT = '0x000000000000000000000000000000000000bEEF';

/**
 * The Chromium of the Playwright in elume.dev's node_modules when it is
 * there (the same release, 1.65.1, as this app's), else this app's own.
 */
function chromiumPath(): string | undefined {
	try {
		const req = createRequire('/Volumes/data/production11/elume.dev/package.json');
		return (
			req('playwright') as { chromium: { executablePath(): string } }
		).chromium.executablePath();
	} catch {
		return undefined;
	}
}

test.use({
	viewport: { width: 1280, height: 900 },
	launchOptions: {
		executablePath: chromiumPath(),
		args: [
			'--use-fake-device-for-media-stream',
			'--use-fake-ui-for-media-stream',
			`--use-file-for-fake-video-capture=${CAM}`
		]
	}
});
test.setTimeout(15 * 60_000);

mkdirSync(SHOTS, { recursive: true });
const env = (phrase: string) => ({ ...process.env, AIRKEYS_PHRASE: phrase });

/** RGBA frames (`width × height`, each a code frame as drawn) as a camera's 1280 × 720 video. */
function video(
	frames: { width: number; height: number; rgba: Buffer }[],
	fps: number,
	out: string
) {
	const [W, H] = [1280, 720];
	const chunks: Buffer[] = [Buffer.from(`YUV4MPEG2 W${W} H${H} F30:1 Ip A1:1 C420jpeg\n`)];
	const captures = Math.max(30, Math.ceil((frames.length * 30) / fps));
	for (let c = 0; c < captures; c++) {
		const f = frames[Math.floor((c * fps) / 30) % frames.length];
		const k = Math.min((W * 0.9) / f.width, (H * 0.85) / f.height);
		const [w, h] = [Math.floor(f.width * k), Math.floor(f.height * k)];
		const [ox, oy] = [(W - w) >> 1, (H - h) >> 1];
		const rgb = (x: number, y: number): [number, number, number] => {
			if (x < ox || y < oy || x >= ox + w || y >= oy + h) return [20, 22, 26];
			const i = (Math.floor((y - oy) / k) * f.width + Math.floor((x - ox) / k)) * 4;
			return [f.rgba[i], f.rgba[i + 1], f.rgba[i + 2]];
		};
		const yuv = Buffer.alloc((W * H * 3) / 2);
		for (let y = 0; y < H; y++)
			for (let x = 0; x < W; x++) {
				const [r, g, b] = rgb(x, y);
				yuv[y * W + x] = 0.299 * r + 0.587 * g + 0.114 * b;
			}
		for (let y = 0; y < H / 2; y++)
			for (let x = 0; x < W / 2; x++) {
				const [r, g, b] = rgb(x * 2, y * 2);
				yuv[W * H + y * (W / 2) + x] = Math.max(
					0,
					Math.min(255, 128 - 0.168736 * r - 0.331264 * g + 0.5 * b)
				);
				yuv[W * H + (W * H) / 4 + y * (W / 2) + x] = Math.max(
					0,
					Math.min(255, 128 + 0.5 * r - 0.418688 * g - 0.081312 * b)
				);
			}
		chunks.push(Buffer.from('FRAME\n'), yuv);
	}
	writeFileSync(out, Buffer.concat(chunks));
}

/** Any file as a code on a stand-in phone's screen (the core's sender), filmed. */
function standIn(name: string, text: string, out: string): void {
	const file = join(WORK, `${name}.json`);
	writeFileSync(file, text);
	const frames = join(WORK, `${name}.frames`);
	execFileSync(CORE, [
		'code-file',
		file,
		`airkeys-${name}.json`,
		'1080',
		'1800',
		'2.75',
		'0.0635',
		'30',
		frames
	]);
	const all = readFileSync(frames);
	const nl = all.indexOf(10);
	const head = JSON.parse(all.subarray(0, nl).toString()) as {
		width: number;
		height: number;
		fps: number;
		frames: number;
	};
	const size = head.width * head.height * 4;
	const list = Array.from({ length: head.frames }, (_, n) => ({
		width: head.width,
		height: head.height,
		rgba: all.subarray(nl + 1 + n * size, nl + 1 + (n + 1) * size)
	}));
	video(list, head.fps, out);
}

/** The code the page draws, frame by frame as it plays (distinct frames, ~3 s). */
async function filmPage(page: Page): Promise<{ width: number; height: number; rgba: Buffer }[]> {
	const frames = (await page.evaluate(async () => {
		const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="airkeys-code"]')!;
		const out: { width: number; height: number; data: string }[] = [];
		let last = '';
		const until = performance.now() + 3500;
		while (performance.now() < until && out.length < 60) {
			await new Promise((r) => requestAnimationFrame(r));
			const ctx = canvas.getContext('2d')!;
			const { width, height } = canvas;
			const data = ctx.getImageData(0, 0, width, height).data;
			// a cheap fingerprint: a few hundred cells along the diagonal
			let print = '';
			for (let i = 0; i < 400; i++) {
				const at = (Math.floor((i / 400) * height) * width + Math.floor((i / 400) * width)) * 4;
				print += data[at] + ',' + data[at + 1] + ';';
			}
			if (print === last) continue;
			last = print;
			let bin = '';
			for (let i = 0; i < data.length; i += 0x8000)
				bin += String.fromCharCode(...data.subarray(i, i + 0x8000));
			out.push({ width, height, data: btoa(bin) });
		}
		return out;
	})) as { width: number; height: number; data: string }[];
	return frames.map((f) => ({
		width: f.width,
		height: f.height,
		rgba: Buffer.from(f.data, 'base64')
	}));
}

/** The AirKeys screen on top (never the sheet's own buttons beneath it). */
function airkeysScreen(page: Page) {
	return page.locator('[role="dialog"][data-testid^="airkeys-"]').last();
}

async function shot(page: Page, name: string): Promise<void> {
	await page.waitForTimeout(400);
	await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

/** The screen as it is now, named by its width (a layout change would remount it). */
async function shots(page: Page, name: string): Promise<void> {
	await shot(page, `${name}-${page.viewportSize()!.width}`);
}

const N = 10n ** 18n;
const HALF = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n;
const ORDER = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

async function ownersOn(safe: string): Promise<{ owners: string; threshold: number }> {
	const read = async (signature: string) =>
		rpc<string>('eth_call', [{ to: safe, data: await calldata(signature) }, 'latest']);
	return {
		owners: (await read('getOwners()')).toLowerCase(),
		threshold: Number(BigInt(await read('getThreshold()')))
	};
}

/** The locale's words for the AirKeys screens and the member entry. */
function wordsOf(locale: string) {
	return JSON.parse(
		readFileSync(join(RUST, `crates/vela-core/i18n/locales/${locale}/home.json`), 'utf8')
	).home.multisig as { airkeys: Record<string, string>; members: Record<string, string> };
}

/**
 * Every new screen once more in `locale` at `width` (nothing approved,
 * nothing written): the proposal's row, the code, the dropped answers, the
 * camera refused; the member entry, a code that is not an accounts code, the
 * pick screen.
 */
async function tour(
	page: Page,
	t: {
		locale: string;
		width: number;
		multisig: string;
		hash: string;
		membersHref: string;
		several: string;
		reply: string;
	}
): Promise<void> {
	const w = wordsOf(t.locale).airkeys;
	const members = wordsOf(t.locale).members;
	const tag = t.locale;
	await page.setViewportSize({ width: t.width, height: t.width === 390 ? 844 : 900 });
	const { loadShippedCore } = (await import(join(RUST, 'scripts/load-wasm-node.mjs'))) as {
		loadShippedCore: () => Promise<{ multisigLinkCall(m: string, a: string): string }>;
	};
	const core = await loadShippedCore();
	const link = JSON.parse(
		core.multisigLinkCall(
			'proposalLink',
			JSON.stringify({
				origin: new URL(page.url()).origin,
				locale: t.locale,
				link: { chainId: 100, multisig: t.multisig, safeTxHash: t.hash }
			})
		)
	) as string;
	await page.goto(link);
	const row = page.getByTestId('approve-airkeys');
	await expect(row).toBeVisible({ timeout: 90_000 });
	await expect(row).toHaveText(w.approve);
	await row.scrollIntoViewIfNeeded();
	await shots(page, `approve-01-proposal-row-${tag}`);
	await row.click();
	await expect(page.getByTestId('airkeys-ask')).toBeVisible({ timeout: 60_000 });
	await shots(page, `approve-02-code-${tag}`);
	const status = page.getByTestId('airkeys-film-status');
	copyFileSync(join(WORK, 'accounts.y4m'), CAM);
	await page.getByTestId('airkeys-scan-answer').click();
	await expect(status).toHaveText(w.notAnswer, { timeout: 60_000 });
	await shots(page, `approve-03-not-an-answer-${tag}`);
	await airkeysScreen(page).getByRole('button', { name: w.showCode }).click();
	standIn('other-request', JSON.stringify({ ...JSON.parse(t.reply), id: 'f'.repeat(32) }), CAM);
	await page.getByTestId('airkeys-scan-answer').click();
	await expect(status).toHaveText(w.otherRequest, { timeout: 60_000 });
	await shots(page, `approve-04-other-request-${tag}`);
	await airkeysScreen(page).getByRole('button', { name: w.showCode }).click();
	await page.evaluate(() => {
		const g = window as unknown as { __gum?: typeof navigator.mediaDevices.getUserMedia };
		g.__gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
		navigator.mediaDevices.getUserMedia = () =>
			Promise.reject(new DOMException('denied', 'NotAllowedError'));
	});
	await page.getByTestId('airkeys-scan-answer').click();
	await expect(page.getByText(w.cameraAnswer)).toBeVisible();
	await shots(page, `approve-06-camera-denied-${tag}`);
	await page.evaluate(() => {
		const g = window as unknown as { __gum: typeof navigator.mediaDevices.getUserMedia };
		navigator.mediaDevices.getUserMedia = g.__gum;
	});
	await airkeysScreen(page).getByRole('button', { name: w.cancel }).click();
	await expect(page.getByTestId('airkeys-film-answer')).toHaveCount(0);

	await page.goto(t.membersHref.replace('/en/', `/${t.locale}/`));
	await expect(page.getByTestId('member-changes').locator('.rows li')).toHaveCount(3, {
		timeout: 60_000
	});
	await page.getByRole('button', { name: members.add, exact: true }).click();
	const scan = page.getByTestId('scan-airkeys');
	await expect(scan).toHaveText(w.scan);
	await scan.scrollIntoViewIfNeeded();
	await shots(page, `add-01-member-entry-${tag}`);
	standIn('not-accounts', '{"airkeys":1,"type":"evm-signed"}', CAM);
	await scan.click();
	await expect(status).toHaveText(w.notAccounts, { timeout: 60_000 });
	await shots(page, `add-02-not-accounts-${tag}`);
	await airkeysScreen(page).getByRole('button', { name: w.cancel }).click();
	standIn('several', t.several, CAM);
	await scan.click();
	await expect(page.getByTestId('airkeys-pick')).toBeVisible({ timeout: 60_000 });
	await shots(page, `add-03-pick-${tag}`);
	await airkeysScreen(page).getByRole('button', { name: w.cancel }).click();
}

async function errors(page: Page): Promise<string[]> {
	const seen: string[] = [];
	page.on('pageerror', (e) => {
		seen.push(e.message);
		console.log(`[pageerror] ${e.message.slice(0, 400)}`);
	});
	return seen;
}

async function closeSheet(page: Page) {
	await expect(async () => {
		await page.keyboard.press('Escape');
		await expect(page.getByRole('heading', { name: 'Multisig transaction' })).toHaveCount(0, {
			timeout: 1_000
		});
	}).toPass({ timeout: 15_000 });
}

/**
 * The proposer's own review (§3.6; spec 110: its hashes behind "Details"),
 * confirmed with its "Propose and approve".
 */
async function confirmProposal(page: Page): Promise<void> {
	const dialog = page.getByRole('dialog', { name: 'Multisig transaction' });
	await expect(dialog).toBeVisible({ timeout: 60_000 });
	await dialog.getByRole('button', { name: /^Propose( and approve)?$/ }).click();
}

/** Execute it when the sheet offers that (enough approved), and wait for "Executed". */
async function executeIt(page: Page): Promise<void> {
	const done = page.getByText('Executed', { exact: true }).first();
	const execute = page.getByRole('button', { name: /^(Approve and execute|Execute)$/ });
	await expect(done.or(execute.first())).toBeVisible({ timeout: 180_000 });
	if (!(await done.isVisible())) await execute.first().click();
	await expect(done).toBeVisible({ timeout: 180_000 });
}

/** Sends `amount` xDAI from the multisig: the send flow, confirmed on its review. */
async function proposeSend(page: Page, amount: string): Promise<void> {
	await page.getByRole('button', { name: 'Send', exact: true }).first().click();
	const rows = page.getByRole('button', { name: /^xDAI Gnosis/ });
	await expect(rows).toHaveCount(2, { timeout: 60_000 });
	await rows.last().click({ timeout: 60_000 });
	await page.getByRole('textbox', { name: 'Recipient' }).fill(RECIPIENT);
	await page.getByRole('textbox', { name: 'xDAI' }).fill(amount);
	const advance = page.getByRole('button', { name: 'Continue' });
	await expect(advance).toBeEnabled({ timeout: 30_000 });
	await advance.click();
	await page.getByRole('button', { name: /^Propose( and approve)?$/ }).click();
	await confirmProposal(page);
}

test('an AirKeys owner: added by its accounts code, approves by Lumen Code, the Safe executes', async ({
	page,
	context
}) => {
	test.skip(!PHRASE, 'AIRKEYS_PHRASE_FILE names no file: a throwaway 12-word phrase for the run');
	expect(PHRASE.split(' ').length).toBe(12);
	const thrown = await errors(page);
	await useHarness(context);
	await enterParallel(page);

	// The phone's own account #0, as the phone app shows it.
	const accounts = JSON.parse(
		execFileSync(PHONE, ['accounts', join(WORK, 'accounts.y4m')], { env: env(PHRASE) }).toString()
	) as { accounts: { network: string; index: number; address: string }[] };
	const airkeys = accounts.accounts.find((a) => a.network === 'evm')!;
	console.log(`AirKeys #${airkeys.index}: ${airkeys.address}`);

	let multisig = '';
	let membersHref = '';
	await test.step('a multisig of two Vela accounts, one of two, deployed', async () => {
		await page
			.getByRole('button', { name: /Parallel One/ })
			.first()
			.click();
		await page.getByRole('button', { name: 'Add account' }).click();
		await page.getByRole('button', { name: /^Create multisig/ }).click();
		await page.getByRole('textbox', { name: /^Name/ }).fill('AirKeys test');
		await page.getByText('Parallel Two', { exact: true }).click();
		await page.getByRole('button', { name: 'Next' }).click();
		while (!(await page.getByText('1 of 2', { exact: true }).isVisible()))
			await page.getByRole('button', { name: 'Fewer approvals' }).click();
		await page.getByRole('button', { name: 'Next' }).click();
		const group = page.getByRole('radiogroup', { name: 'First network' });
		const radio = group.getByRole('radio', { name: 'Gnosis', exact: true });
		if (!(await radio.isVisible()))
			await group.getByRole('button', { name: /^More networks/ }).click();
		await radio.click();
		await page.getByRole('button', { name: 'Create', exact: true }).click();
		await page.getByRole('button', { name: 'Done' }).click();
		multisig = (await page.evaluate(() => localStorage.getItem('vela.activeMultisig')))!;
		expect(multisig).toMatch(/^0x[0-9a-fA-F]{40}$/);
		await setBalance(multisig, 5n * N);
		await page.reload();
		await proposeSend(page, '0.1');
		await executeIt(page);
		await closeSheet(page);
		expect(await rpc<string>('eth_getCode', [multisig, 'latest'])).not.toBe('0x');
	});

	await test.step('add the AirKeys owner by filming its accounts code', async () => {
		await page.goto('/en/wallet');
		const members = page.getByRole('link', { name: /Needs 1 of 2 members/ }).first();
		membersHref = (await members.getAttribute('href')) ?? '';
		await members.click();
		await page.waitForURL(/\/settings/);
		membersHref = new URL(page.url()).pathname + new URL(page.url()).search;
		const changes = page.getByTestId('member-changes');
		await expect(changes.locator('.rows li')).toHaveCount(2, { timeout: 60_000 });
		await page.getByRole('button', { name: 'Add member' }).click();
		await expect(page.getByTestId('scan-airkeys')).toBeVisible();
		await shots(page, 'add-01-member-entry-en');

		// first a code that is not an accounts code: dropped in one line, filming goes on
		standIn('not-accounts', '{"airkeys":1,"type":"evm-signed"}', CAM);
		await page.getByTestId('scan-airkeys').click();
		await expect(page.getByTestId('airkeys-film-status')).toHaveText(
			"That code isn't an AirKeys accounts code.",
			{ timeout: 60_000 }
		);
		await shots(page, 'add-02-not-accounts-en');
		await airkeysScreen(page).getByRole('button', { name: 'Cancel' }).click();

		// a code with several accounts: the pick screen
		const several = execFileSync(SIGN, ['accounts', 'evm', '0', '1', '2'], {
			env: env(PHRASE)
		}).toString();
		standIn('several', several, CAM);
		await page.getByTestId('scan-airkeys').click();
		await expect(page.getByTestId('airkeys-pick')).toBeVisible({ timeout: 60_000 });
		await shots(page, 'add-03-pick-en');
		await airkeysScreen(page).getByRole('button', { name: 'Cancel' }).click();

		// the phone's own accounts code (one account): taken
		copyFileSync(join(WORK, 'accounts.y4m'), CAM);
		await page.getByTestId('scan-airkeys').click();
		await shots(page, 'add-04-filming-en');
		// the phone app shares accounts #0 to #99: the person picks #0
		const pick = page.getByTestId('airkeys-pick');
		await expect(pick).toBeVisible({ timeout: 60_000 });
		await pick.getByRole('button', { name: /^AirKeys #0 / }).click();
		await expect(page.getByTestId('member-resolved')).toContainText(airkeys.address, {
			timeout: 60_000
		});
		await expect(page.getByTestId('member-name')).toHaveValue('AirKeys #0');
		// the approvals after: two
		while (!(await page.getByTestId('threshold-value').textContent())?.startsWith('2 of'))
			await page.getByRole('button', { name: 'More approvals' }).click();
		await expect(page.getByTestId('member-plan')).toContainText('Gnosis: 1 of 2 → 2 of 3');
		await shots(page, 'add-05-entry-filled-en');
		await page.getByRole('button', { name: 'Propose and approve' }).click();
		await confirmProposal(page);
		await shots(page, 'add-06-proposed-en');
		await executeIt(page);
		await closeSheet(page);
		const now = await ownersOn(multisig);
		expect(now.owners).toContain(airkeys.address.slice(2).toLowerCase());
		expect(now.threshold).toBe(2);
		console.log(`the Safe's owners now hold ${airkeys.address}, threshold ${now.threshold}`);
	});

	let safeTxHash = '';
	let digits = '';
	await test.step('a proposal; "Approve with AirKeys" shows the request as a code', async () => {
		await page.goto('/en/wallet');
		await proposeSend(page, '0.25');
		await expect(page.getByText('1/2 approved').first()).toBeVisible({ timeout: 120_000 });
		const row = page.getByTestId('approve-airkeys');
		await expect(row).toBeVisible({ timeout: 60_000 });
		await shots(page, 'approve-01-proposal-row-en');
		await row.click();
		await expect(page.getByTestId('airkeys-ask')).toBeVisible({ timeout: 60_000 });
		digits = (await page.getByTestId('airkeys-digits').locator('.value').textContent())!.trim();
		await shots(page, 'approve-02-code-en');
		// the full sheet's hashes are open beneath: the safeTxHash's first eight digits
		safeTxHash = (await page.evaluate(() => {
			const text = document.body.innerText;
			return /safeTxHash\s+(0x[0-9a-f]{64})/.exec(text)?.[1] ?? '';
		}))!;
		console.log(`the wallet shows ${digits}; a hash on the sheet: ${safeTxHash}`);
	});

	let reply = '';
	await test.step('the phone films the wallet’s code through its own camera path and signs', async () => {
		const frames = await filmPage(page);
		console.log(
			`filmed ${frames.length} distinct frames of the wallet's code (${frames[0].width}×${frames[0].height} px)`
		);
		video(frames, 20, join(WORK, 'wallet.y4m'));
		const run = spawnSync(PHONE, ['film', join(WORK, 'wallet.y4m'), join(WORK, 'answer.y4m')], {
			env: env(PHRASE),
			maxBuffer: 1 << 26
		});
		expect(run.status, run.stderr.toString()).toBe(0);
		const review = JSON.parse(run.stderr.toString().trim().split('\n').at(-1)!) as {
			title: string;
			digits: string;
			from: string;
			fields: { label: string; value: string }[];
		};
		console.log(`the phone shows: ${review.title}, digits ${review.digits}, from ${review.from}`);
		console.log(`  ${review.fields.map((f) => `${f.label}: ${f.value}`).join(' · ')}`);
		expect(review.title).toBe('Safe transaction');
		expect(review.digits).toBe(digits);
		expect(review.from).toBe(airkeys.address);
		expect(review.fields.find((f) => f.label === 'Safe')?.value.toLowerCase()).toBe(
			multisig.toLowerCase()
		);
		reply = run.stdout.toString().trim();
		const r = JSON.parse(reply) as { digest: string };
		expect(r.digest.slice(2, 10)).toBe(digits);
		safeTxHash = r.digest;
	});

	await test.step('what is not this answer is dropped, and filming goes on', async () => {
		const good = JSON.parse(reply) as Record<string, string>;
		// a code that is not an answer: the phone's accounts code
		copyFileSync(join(WORK, 'accounts.y4m'), CAM);
		await page.getByTestId('airkeys-scan-answer').click();
		const status = page.getByTestId('airkeys-film-status');
		await expect(status).toHaveText("That code isn't an answer.", { timeout: 60_000 });
		await shots(page, 'approve-03-not-an-answer-en');
		await airkeysScreen(page).getByRole('button', { name: 'Show the code again' }).click();

		// an answer for another request
		standIn('other-request', JSON.stringify({ ...good, id: 'f'.repeat(32) }), CAM);
		await page.getByTestId('airkeys-scan-answer').click();
		await expect(status).toHaveText('That answer is for another request.', { timeout: 60_000 });
		await shots(page, 'approve-04-other-request-en');
		await airkeysScreen(page).getByRole('button', { name: 'Show the code again' }).click();

		// an answer signed by another key: AirKeys' signer, another phrase, the same id and typed data
		const otherAccount = JSON.parse(
			execFileSync(SIGN, ['accounts', 'evm', '0'], { env: env(OTHER) }).toString()
		).accounts[0];
		const request = JSON.parse(
			Buffer.from(
				JSON.parse(execFileSync(CORE, ['read-y4m', join(WORK, 'wallet.y4m')]).toString()).hex,
				'hex'
			).toString()
		);
		expect(request.id).toBe(good.id);
		request.from = { index: 0, address: otherAccount.address };
		const theirs = spawnSync(SIGN, [], { input: JSON.stringify(request), env: env(OTHER) });
		expect(theirs.status).toBe(0);
		const byOther = JSON.parse(theirs.stdout.toString()) as Record<string, string>;
		expect(byOther.digest).toBe(good.digest);
		standIn('other-key', JSON.stringify(byOther), CAM);
		await page.getByTestId('airkeys-scan-answer').click();
		await expect(status).toHaveText("That answer doesn't match.", { timeout: 60_000 });
		await airkeysScreen(page).getByRole('button', { name: 'Show the code again' }).click();
		// and claiming to be the owner, signed by the other key
		standIn('other-key-claimed', JSON.stringify({ ...byOther, address: good.address }), CAM);
		await page.getByTestId('airkeys-scan-answer').click();
		await expect(status).toHaveText("That answer doesn't match.", { timeout: 60_000 });
		await shots(page, 'approve-05-no-match-en');
		await airkeysScreen(page).getByRole('button', { name: 'Show the code again' }).click();

		// the phone's own signature in its high-s form
		const sig = good.signature.slice(2);
		const s = BigInt('0x' + sig.slice(64, 128));
		expect(s <= HALF).toBe(true);
		const v = parseInt(sig.slice(128), 16);
		const high = `0x${sig.slice(0, 64)}${(ORDER - s).toString(16).padStart(64, '0')}${(v === 27 ? 28 : 27).toString(16)}`;
		standIn('high-s', JSON.stringify({ ...good, signature: high }), CAM);
		await page.getByTestId('airkeys-scan-answer').click();
		await expect(status).toHaveText("That answer doesn't match.", { timeout: 60_000 });
		await airkeysScreen(page).getByRole('button', { name: 'Show the code again' }).click();

		// the camera refused: said, with the way to ask again
		await page.evaluate(() => {
			const w = window as unknown as { __gum?: typeof navigator.mediaDevices.getUserMedia };
			w.__gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
			navigator.mediaDevices.getUserMedia = () =>
				Promise.reject(new DOMException('denied', 'NotAllowedError'));
		});
		await page.getByTestId('airkeys-scan-answer').click();
		await expect(page.getByTestId('airkeys-film')).toHaveAttribute('data-status', 'denied');
		await expect(page.getByText('Allow the camera to read the answer.')).toBeVisible();
		await shots(page, 'approve-06-camera-denied-en');
		await page.evaluate(() => {
			const w = window as unknown as { __gum: typeof navigator.mediaDevices.getUserMedia };
			navigator.mediaDevices.getUserMedia = w.__gum;
		});
		await airkeysScreen(page).getByRole('button', { name: 'Show the code again' }).click();
	});

	await test.step('the phone’s answer is taken; the approval reaches the mailbox', async () => {
		copyFileSync(join(WORK, 'answer.y4m'), CAM);
		await page.getByTestId('airkeys-scan-answer').click();
		await shots(page, 'approve-07-filming-en');
		await expect(page.getByTestId('airkeys-film-answer')).toHaveCount(0, { timeout: 60_000 });
		await expect(page.getByText('2/2 approved').first()).toBeVisible({ timeout: 120_000 });
		await shots(page, 'approve-08-approved-en');
		const mailbox = (await (
			await fetch(`${GENESIS}/api/proposals/${multisig}/${safeTxHash}?chainId=100`)
		).json()) as { approvals?: { owner: string; signature?: string }[] };
		console.log(`mailbox: ${JSON.stringify(mailbox).slice(0, 600)}`);
		expect(
			JSON.stringify(mailbox).toLowerCase().includes(airkeys.address.slice(2).toLowerCase())
		).toBe(true);
	});

	await test.step('the proposal executes on the fork with the AirKeys signature', async () => {
		const before = await balanceOf(RECIPIENT);
		// the executor is Parallel One, who approved: with the threshold at two,
		// the Safe must take the AirKeys signature for the second
		const as = page.getByTestId('actor-choice');
		if (await as.isVisible()) await as.getByText('Parallel One', { exact: true }).click();
		await page.getByRole('button', { name: 'Execute', exact: true }).click();
		await expect(page.getByText('Executed', { exact: true }).first()).toBeVisible({
			timeout: 180_000
		});
		await shots(page, 'approve-09-executed-en');
		expect((await balanceOf(RECIPIENT)) - before).toBe(25n * 10n ** 16n);
		// The execution's calldata holds the phone's own 65 bytes: the Safe checked them.
		const sig = (JSON.parse(reply) as { signature: string }).signature.slice(2);
		const head = await rpc<string>('eth_blockNumber', []);
		let found = '';
		for (let b = Number(BigInt(head)); b > Number(BigInt(head)) - 5 && !found; b--) {
			const block = await rpc<{ transactions: { hash: string; input: string }[] }>(
				'eth_getBlockByNumber',
				['0x' + b.toString(16), true]
			);
			found = block.transactions.find((t) => t.input.toLowerCase().includes(sig))?.hash ?? '';
		}
		expect(found).not.toBe('');
		const receipt = await rpc<{ status: string; logs: { address: string; topics: string[] }[] }>(
			'eth_getTransactionReceipt',
			[found]
		);
		expect(receipt.status).toBe('0x1');
		// ExecutionSuccess(bytes32 txHash, uint256 payment) from the multisig
		const success = '0x442e715f626346e8c54381002da614f62bee8d27386535b2521ec8540898556e';
		expect(
			receipt.logs.some(
				(l) => l.address.toLowerCase() === multisig.toLowerCase() && l.topics[0] === success
			)
		).toBe(true);
		console.log(
			`executed in ${found}: its calldata carries the AirKeys signature; ExecutionSuccess from the Safe`
		);
	});

	await test.step('the new screens in Chinese, and on a phone', async () => {
		// a second proposal, waiting on the AirKeys member
		await page.goto('/en/wallet');
		await proposeSend(page, '0.05');
		await expect(page.getByText('1/2 approved').first()).toBeVisible({ timeout: 120_000 });
		await page
			.getByRole('dialog', { name: 'Multisig transaction' })
			.getByText('Details', { exact: true })
			.first()
			.click();
		const hash = (await page.evaluate(
			() => /safeTxHash\s+(0x[0-9a-f]{64})/.exec(document.body.innerText)?.[1]
		))!;
		expect(hash).toMatch(/^0x[0-9a-f]{64}$/);
		await closeSheet(page);
		const several = execFileSync(SIGN, ['accounts', 'evm', '0', '1', '2'], {
			env: env(PHRASE)
		}).toString();
		for (const [locale, width] of [
			['zh', 1280],
			['zh', 390],
			['en', 390]
		] as const) {
			await tour(page, { locale, width, multisig, hash, membersHref, several, reply });
		}
	});

	expect(thrown).toEqual([]);
});
