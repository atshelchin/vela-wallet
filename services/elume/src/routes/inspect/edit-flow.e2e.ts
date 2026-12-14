// A case's "Run it live", then the request edited and run again: what the
// link set (its network, its historical state) goes with the link's request,
// and the URL carries the request now shown.
import { expect, test, type Page } from '@playwright/test';
import { decodeFragment, type Inspection } from '../../lib/ui/deeplink.ts';
import { json, requestBox } from './e2e-helpers.ts';

const CASE = 'approve-permit2';
const USDT = '0xdac17f958d2ee523a2206206994597c13d831ec7';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
/** The case's position: just before this transaction, in this block. */
const CASE_TX = '0xbfaeb3d36aa73f0af14374537291af4e504e2ae373f965f99145530e8febb39a';
const CASE_BLOCK = /26,?417,?(400|399)/;

/** No request leaves for a third party; elume's own RPC route answers "not configured". */
async function offline(page: Page) {
	await page.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
		if (local && url.pathname.startsWith('/api/rpc/'))
			return json(route, { error: 'not configured for this chain' }, 404);
		return local ? route.fallback() : route.abort('blockedbyclient');
	});
}

const fragment = (page: Page) =>
	page.evaluate(() => location.hash).then((hash) => decodeFragment(hash));

/** The case page, then "实时运行": the case's request on /inspect, from its link. */
async function runCaseLive(page: Page) {
	await offline(page);
	await page.goto(`/cases/${CASE}?lang=zh`);
	await page
		.getByTestId('recording')
		.getByRole('link', { name: /实时运行/ })
		.click();
	await page.waitForURL(/\/inspect#r=/);
	await expect(page.getByTestId('overview')).toBeVisible({ timeout: 60_000 });
	const linked = (await fragment(page)) as Inspection;
	expect(linked.chain).toBe('1');
	expect(linked.at).toBe(CASE_TX);
	// The link's historical state is said on the card, with a way to drop it.
	await expect(page.getByTestId('at-chip')).toContainText(CASE_TX.slice(0, 8));
	return linked;
}

/** "编辑请求", the request changed in the box, "检查". */
async function editAndRun(page: Page, change: (text: string) => string) {
	await page.getByRole('button', { name: '编辑请求' }).click();
	const box = requestBox(page);
	const text = change(await box.inputValue());
	await expect(async () => {
		await box.fill(text);
		await expect(box).toHaveValue(text, { timeout: 500 });
	}).toPass();
	await page.getByRole('button', { name: '检查', exact: true }).click();
	await expect(page.getByTestId('overview')).toBeVisible();
	return text;
}

const stepTwo = async (page: Page) => {
	const step = page.getByTestId('layer-simulation');
	if ((await step.getAttribute('aria-expanded')) === 'false') await step.click();
	return page.locator('[data-layer=simulation]');
};

test('an edited request is read as itself: not the link’s network, position or URL', async ({
	page
}) => {
	await runCaseLive(page);
	const edited = await editAndRun(page, (t) => t.replace(USDT, USDC));

	// The request names its own chain: no "set by the link" on the card.
	const card = page.getByTestId('overview');
	await expect(card).toContainText(/Ethereum/i);
	await expect(card).not.toContainText('链接设定');
	await expect(card).not.toContainText('from the link');
	// Read on the latest state: no historical chip, step ② not at the case's position.
	await expect(page.getByTestId('at-chip')).toHaveCount(0);
	const step = await stepTwo(page);
	await expect(step).not.toContainText(CASE_BLOCK);
	await expect(step).not.toContainText(CASE_TX.slice(0, 8));
	// The URL is the request shown now.
	await expect.poll(async () => (await fragment(page))?.request).toBe(edited);
	const now = (await fragment(page)) as Inspection;
	expect(now.request).toContain(USDC);
	expect(now.at).toBeUndefined();

	// Back: the form, the edited request in it (not the link's run again); Forward: the result.
	await page.goBack();
	await expect(requestBox(page)).toHaveValue(edited);
	expect((await fragment(page))?.request).toBe(edited);
	await page.goForward();
	await expect(page.getByTestId('overview')).toBeVisible();
	await expect(page.getByTestId('overview')).toContainText('USDC');
});

test('an edited request that names no chain: the picker asks, not the link’s network', async ({
	page
}) => {
	await runCaseLive(page);
	const edited = await editAndRun(page, (t) =>
		t.replace(USDT, USDC).replace(/\s*"chainId": "0x1",/, '')
	);
	await expect(page.getByTestId('network-picker')).toBeVisible();
	await expect(page.getByTestId('network-chosen')).toHaveCount(0);
	await expect(page.getByTestId('overview')).not.toContainText('链接设定');
	await expect(page.getByTestId('at-chip')).toHaveCount(0);
	await expect.poll(async () => (await fragment(page))?.request).toBe(edited);
	const now = (await fragment(page)) as Inspection;
	expect(now.chain).toBeUndefined();
	expect(now.at).toBeUndefined();
});

test('the historical-state chip: ✕ runs again on the latest state; the form field sets it', async ({
	page
}) => {
	const linked = await runCaseLive(page);
	await page.getByTestId('at-chip').getByRole('button').click();
	await expect(page.getByTestId('at-chip')).toHaveCount(0);
	await expect.poll(async () => (await fragment(page))?.at).toBeUndefined();
	// The same request, on the link's network still: only the position went.
	const now = (await fragment(page)) as Inspection;
	expect(now.request).toBe(linked.request);
	expect(now.chain).toBe('1');

	// A block typed in the form's own field is kept, and said.
	await page.getByRole('button', { name: '编辑请求' }).click();
	const advanced = page.getByRole('button', { name: '高级设置' });
	if ((await advanced.getAttribute('aria-expanded')) !== 'true') await advanced.click();
	await page.locator('#s-at').fill('26417400');
	await page.getByRole('button', { name: '检查', exact: true }).click();
	await expect(page.getByTestId('at-chip')).toHaveText('按历史区块 26,417,400 模拟');
	await expect.poll(async () => (await fragment(page))?.at).toBe('26417400');
	await page.getByTestId('at-chip').getByRole('button').click();
	await expect(page.getByTestId('at-chip')).toHaveCount(0);
	await expect.poll(async () => (await fragment(page))?.at).toBeUndefined();
});
