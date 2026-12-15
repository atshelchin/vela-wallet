/**
 * Arc Testnet, live: a Vela account made with a virtual passkey — every step
 * a person takes, on the real chain and relay.
 */
import { expect, test, type Page } from '@playwright/test';
import { en } from '../live-helpers';
import {
	FUNDER,
	balanceOf,
	createAccount,
	fund,
	live,
	livePage,
	shot,
	toTestnet
} from './live-helpers';

test.skip(!live, 'needs ARC_FUNDER and ARC_FUNDER_KEY');

/** Reload, as a person pulls to refresh, until the USDC holding is on the home. */
async function seeHolding(page: Page): Promise<void> {
	const row = page.getByRole('button', { name: /^USDC Arc Testnet/ });
	for (let attempt = 0; attempt < 6; attempt++) {
		await page.reload();
		// The read settles first ("Checking…" goes); then the row is there or not.
		const seen = await row
			.first()
			.waitFor({ timeout: 60_000 })
			.then(() => true)
			.catch(() => false);
		if (seen) return;
	}
	throw new Error('the USDC holding never showed');
}

/** Send `amount` USDC on Arc to `to` with the regular send flow; returns once it landed. */
async function sendUsdc(page: Page, to: string, amount: string, name: string): Promise<void> {
	await page
		.getByRole('button', { name: en('componentsUi.dock.send'), exact: true })
		.first()
		.click();
	await expect(page.getByRole('heading', { name: en('send.selectTokenTitle') })).toBeVisible();
	await page
		.getByRole('button', { name: /^USDC Arc Testnet/ })
		.last()
		.click({ timeout: 120_000 });
	await page.getByRole('textbox', { name: en('send.recipientLabel') }).fill(to);
	await page.getByRole('textbox', { name: 'USDC' }).fill(amount);
	const advance = page.getByRole('button', { name: en('send.continueBtn') });
	await expect(advance).toBeEnabled({ timeout: 120_000 });
	await shot(page, `${name}-form`);
	await advance.click();
	await expect(page.getByRole('heading', { name: en('send.confirmTitle') })).toBeVisible();
	await shot(page, `${name}-confirm`);
}

test('a Vela account on Arc Testnet: create with a passkey, receive, send', async ({ browser }) => {
	const context = await browser.newContext();
	const page = await livePage(context);
	page.on('response', (r) => {
		const u = r.url();
		if (/balance|5042002|arc\.network|tokens|portfolio/i.test(u) && !u.includes('localhost'))
			console.log('[net]', r.status(), r.request().method(), u.slice(0, 140));
	});
	page.on('console', (m) => {
		if (/balance|5042002|Arc/i.test(m.text())) console.log('[log]', m.text().slice(0, 200));
	});
	await page.goto('/en');
	await page.getByText('Create Wallet').click();
	const alice = await createAccount(page, 'Arc Alice');
	await toTestnet(page);
	await shot(page, 'a1-home');

	await test.step('receive: funds arrive and show', async () => {
		// A new account's first send deploys it: about 0.2 USDC at Arc's prices.
		fund(alice, '0.5');
		await seeHolding(page);
		await shot(page, 'a2-funded');
	});

	await test.step('send 0.2 USDC back to the funder, through the relay', async () => {
		const before = balanceOf(FUNDER);
		await sendUsdc(page, FUNDER, '0.2', 'a3');
		await page.getByRole('button', { name: en('send.confirmSendBtn') }).click();
		await expect(page.getByText(en('send.txSubmittedTitle'))).toBeVisible({ timeout: 120_000 });
		await expect
			.poll(() => balanceOf(FUNDER) - before, { timeout: 180_000, intervals: [3000] })
			.toBe(2n * 10n ** 17n);
		await shot(page, 'a4-sent');
	});
	await context.close();
});
