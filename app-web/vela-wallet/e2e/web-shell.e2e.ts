/**
 * The web shell at both widths — what the founder saw broken on 2026-09-05,
 * pinned so it stays fixed:
 *
 * - A destination back in the sidebar or the tab bar on one route alone. The
 *   web has the wallet and Settings (spec 111: no address book, no dApp
 *   browser): one list, `WEB_DESTINATIONS`, every route.
 * - The wallet a strip down the left of the screen: a flex item given no
 *   `flex` is as wide as its content, and the gallery stage — a block — had
 *   hidden that.
 *
 * Chromium only: nothing here is about storage.
 */
import { expect, test } from '@playwright/test';
import { en, seedSignedIn } from './live-helpers';

const ROUTES = ['/en/wallet', '/en/settings'];

test.beforeEach(async ({ page }) => {
	await seedSignedIn(page);
});

test.describe('at desktop width', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('the sidebar names the two destinations on every route', async ({ page }) => {
		const expected = [en('componentsUi.mainNav.wallet'), en('componentsUi.mainNav.settings')];
		for (const route of ROUTES) {
			await page.goto(route);
			await expect(page.getByText('E2E Wallet').first()).toBeVisible();
			await expect(page.locator('aside.sidebar nav button')).toHaveText(expected);
		}
	});

	test('the wallet takes the whole width beside its sidebar', async ({ page }) => {
		await page.goto('/en/wallet');
		await expect(page.getByText('E2E Wallet').first()).toBeVisible();
		// The wallet's own root spans the viewport; its main column is what is
		// left after the sidebar — not the width of a skeleton and two headings.
		const root = await page.locator('aside.sidebar').locator('..').boundingBox();
		expect(root?.width).toBe(1440);
		const main = await page.locator('aside.sidebar + main').boundingBox();
		expect(main?.width ?? 0).toBeGreaterThan(1000);
	});
});

test.describe('at phone width', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('the tab bar has two tabs on every route', async ({ page }) => {
		for (const route of ROUTES) {
			await page.goto(route);
			// The tab bar is what every route draws once it has ruled.
			await expect(page.locator('nav.tabbar')).toBeVisible();
			await expect(page.locator('nav.tabbar button')).toHaveCount(2);
		}
	});
});
