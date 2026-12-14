// End to end: "How do I copy the request from my wallet?" under the paste box opens in place
// (no popup, no navigation), shows the picked wallet's numbered steps and what its copy leaves
// out, says for another wallet what is true and what still works (never console code: D4), and
// closes again. Nothing is fetched for it.
import { expect, test } from '@playwright/test';
import { network } from './e2e-helpers.ts';

for (const lang of ['en', 'zh'] as const)
	test(`the wallet copy guide expands and collapses in place (${lang})`, async ({ page }) => {
		const outside: string[] = [];
		page.on('request', (r) => {
			const u = new URL(r.url());
			if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') outside.push(r.url());
		});
		await network(page);
		await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
		await page.goto(`/inspect?lang=${lang}`);
		const url = page.url();
		const toggle = page.getByTestId('wallet-guide-toggle');
		const body = page.getByTestId('wallet-guide-body');
		await expect(toggle).toHaveText(
			lang === 'zh' ? '怎么从钱包复制请求？' : 'How do I copy the request from my wallet?'
		);
		await expect(body).toBeHidden();
		// Once the page is interactive (hydrated): open it.
		await expect(async () => {
			if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
			await expect(body).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 15_000 });
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		// MetaMask first: its steps for a transaction and a signature, and what its copy leaves out.
		const steps = body.getByTestId('wallet-guide-steps');
		await expect(steps.locator('ol').first().locator('li')).toHaveCount(4);
		await expect(body.getByTestId('wallet-guide-missing')).toBeVisible();
		await body.locator('[data-wallet="rabby"]').click();
		await expect(body.locator('[data-wallet="rabby"]')).toHaveAttribute('aria-pressed', 'true');
		await expect(steps).toContainText(lang === 'zh' ? '查看原始数据' : 'View Raw >');
		// Another wallet (D4): no console code for an ordinary user; what still works, and the
		// developer docs for a developer on their own machine.
		await body.locator('[data-wallet="other"]').click();
		await expect(body.getByTestId('wallet-guide-other')).toBeVisible();
		await expect(body.locator('code')).toHaveCount(0);
		await expect(body).not.toContainText('window.ethereum');
		await expect(body.getByTestId('wallet-guide-docs')).toHaveAttribute('href', /\/docs#capture$/);
		// The paste box is still there, and nothing navigated.
		await expect(page.locator('#request')).toBeVisible();
		expect(page.url()).toBe(url);
		await toggle.click();
		await expect(body).toBeHidden();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(outside).toEqual([]);
	});
