// A transaction entered by its hash or an explorer link (txhash V1), offline: every RPC answered
// from the core's own recording of the worked example (public chain data,
// rust/…/inspect/fixtures/mined/replay/worked-example.json.gz). Elume's relay serves no trace,
// as in production; the block's trace comes from the "public" RPC the chain directory names.
// The card says each thing in one line; the core's full sentences are the steps'.
import { expect, test, type Page } from '@playwright/test';
import {
	MINED_HASH as HASH,
	MINED_LINK as LINK,
	enterRequest as enter,
	minedOffline as offline,
	openSettings,
	inspectButton,
	requestBox
} from './e2e-helpers.ts';

/**
 * A step opened, and its full list of statements ("All N statements", where the core files the
 * receipt's and the re-run's statements): until open (a click before hydration is lost).
 */
async function stepAll(page: Page, key: 'facts' | 'simulation' = 'facts') {
	const head = page.getByTestId(`layer-${key}`);
	await expect(async () => {
		if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
		await expect(head).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
	}).toPass();
	const all = page.getByTestId(`all-${key}`);
	await expect(async () => {
		if ((await all.getAttribute('open')) === null) await all.locator('summary').click();
		await expect(all).toHaveAttribute('open', '', { timeout: 1000 });
	}).toPass();
	return all;
}

test.describe('a transaction by its hash or link', () => {
	test('an Etherscan link: the receipt beside the re-run, just before it was mined', async ({
		page
	}) => {
		await offline(page, false);
		await page.goto('/inspect');
		await enter(page, LINK);
		const card = page.getByTestId('overview');
		// The receipt in one line: status · time · fee (the exact fee on hover).
		await expect(card.getByTestId('onchain-status')).toHaveText('Succeeded', { timeout: 60_000 });
		await expect(card.getByTestId('onchain-fee')).toHaveText('fee ≈0.0000043 ETH');
		await expect(card.getByTestId('onchain-fee')).toHaveAttribute(
			'title',
			'0.000004300727923968 ETH'
		);
		// The account that sent it, in the third person.
		await expect(card.getByTestId('card-sender')).toContainText('Sender');
		// The moment, short beside the switch; the re-run agrees with the receipt: one quiet mark.
		await expect(page.getByTestId('moment-before')).toHaveAttribute('aria-pressed', 'true');
		await expect(page.getByTestId('moment-phrase')).toHaveText(
			'on the state just before it was mined'
		);
		await expect(card.getByTestId('card-rerun')).toHaveText('matches the chain');
		// Said exactly in step ①: the block, its place, the moment's earlier transactions, the gas.
		const one = await stepAll(page);
		await expect(one).toContainText('in block 26,469,551, transaction 288 of 288');
		await expect(one).toContainText('287 transactions before it');
		await expect(await stepAll(page, 'simulation')).toContainText('29,022');
	});

	test('the "state at" field is not used for a transaction entered by its hash', async ({
		page
	}) => {
		await offline(page, false);
		await page.goto('/inspect');
		await expect(async () => {
			await requestBox(page).fill(LINK);
			await expect(inspectButton(page)).toBeEnabled({ timeout: 500 });
		}).toPass();
		await openSettings(page);
		await expect(page.locator('#s-at')).toBeDisabled();
		await expect(page.getByTestId('at-by-moment')).toBeVisible();
	});

	test('switching to "if sent now" says first that it is already mined', async ({ page }) => {
		await offline(page, false);
		await page.goto('/inspect');
		await enter(page, LINK);
		await expect(page.getByTestId('moment-now')).toBeEnabled({ timeout: 60_000 });
		await page.getByTestId('moment-now').click();
		await expect(page.getByTestId('moment-now')).toHaveAttribute('aria-pressed', 'true', {
			timeout: 60_000
		});
		const preface = page.getByTestId('moment-preface');
		await expect(preface).toContainText('Already mined in block 26,469,551 (succeeded)');
		await expect(preface).toContainText('6,117,445');
		await expect(page.getByTestId('card-rerun')).toHaveText('the original succeeded on chain');
		// The card never says the transaction failed: the re-run's failure is a new call's.
		await expect(page.getByTestId('overview')).not.toContainText('If sent anyway');
	});

	test('a bare hash is found through the relay, and said in Chinese', async ({ page }) => {
		await offline(page, true, 'zh');
		// The language is the URL's (a saved choice no longer overrides it).
		await page.goto('/zh-hans/inspect');
		await enter(page, HASH);
		const card = page.getByTestId('overview');
		await expect(card.getByTestId('onchain-status')).toHaveText('成功', { timeout: 60_000 });
		await expect(card.getByTestId('card-sender')).toContainText('发送方');
		await expect(page.getByTestId('moment-before')).toContainText('上链前一刻');
		await expect(page.getByTestId('moment-now')).toContainText('假如现在发送');
		await expect(page.getByTestId('moment-phrase')).toHaveText('按它上链前一刻的状态');
		// The relay served no trace: the public RPC did (step ①, no stray space around its name).
		const one = await stepAll(page);
		await expect(one).toContainText('287');
		await expect(one).toContainText('取自公共 RPC');
		await expect(one).toContainText('按 Elume 的中继返回的交易');
	});

	test('a test network Elume does not run is refused by name', async ({ page }) => {
		await offline(page, false);
		await page.goto('/inspect');
		await enter(page, `https://sepolia.basescan.org/tx/${HASH}`);
		await expect(page.getByText('Base Sepolia, a test network Elume does not run')).toBeVisible({
			timeout: 30_000
		});
	});
});
