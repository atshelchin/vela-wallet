/**
 * Preferences that do what they say (spec 028 T436 — SC-406).
 *
 * These rows were drawn in 023 and inert until now, which is the worst kind of
 * control: a person taps 深色, nothing happens, and they conclude the wallet is
 * broken rather than that the row is. So each assertion here is "the thing the
 * row NAMES actually changed", and then again after a reload — a preference
 * that does not survive is a preference that was never set.
 *
 * ×3 engines, because storage is the promise being made (`STORAGE_SUITES` in
 * playwright.config.ts).
 */
import { expect, test, type Page } from '@playwright/test';
import { en, seedSignedIn } from './live-helpers';

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
	await seedSignedIn(page);
});

async function openSettings(page: Page): Promise<void> {
	await page.goto('/en/settings');
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
}

test('a chosen date format is what the app then prints, and it survives a reload', async ({
	page
}) => {
	await openSettings(page);
	await page.getByText(en('settings.localization.dateTitle'), { exact: true }).click();

	// The sheet's labels ARE the formats doing their job, so the row is picked
	// by the date it would print.
	await page.getByText('2026-06-13', { exact: true }).click();

	// The list row now shows the same sample under the new preset.
	await expect(page.getByText('2026-06-13', { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
	await expect(page.getByText('2026-06-13', { exact: true })).toBeVisible();
});

test('a chosen number format changes how a figure is grouped, and survives', async ({ page }) => {
	await openSettings(page);
	await page.getByText(en('settings.localization.numberTitle'), { exact: true }).click();
	await page.getByText('1.234.567,89', { exact: true }).click();

	await expect(page.getByText('1.234.567,89', { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
	await expect(page.getByText('1.234.567,89', { exact: true })).toBeVisible();
});

test('choosing a theme pins the palette the whole app already reads', async ({ page }) => {
	await openSettings(page);
	// `isDarkTheme()` resolves a pinned `data-theme` first (spec 012 FR-009);
	// this writes exactly what that already reads, rather than a second answer.
	await page.getByRole('radio', { name: en('settings.appearance.themeLight') }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

	await page.reload();
	// Applied before first paint by the inline script in app.html — a theme that
	// arrives in `onMount` shows the OS palette first and then flips.
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

	// `auto` UNPINS rather than writing a resolved value, or a wallet set to
	// follow the system would stop following it at sunset.
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
	await page.getByRole('radio', { name: en('settings.appearance.themeAuto') }).click();
	await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'light');
});

test('a chosen text size multiplies every token, and survives a reload', async ({ page }) => {
	await openSettings(page);
	// The slider is a native range input, so it speaks in stops: the sixth is
	// `xlarge`, and what the stylesheet reads is the factor on the root.
	await page.getByRole('slider', { name: en('settings.appearance.textScale') }).fill('5');
	await expect(page.locator('html')).toHaveCSS('--text-scale', '1.35');

	await page.reload();
	// Applied before first paint by the inline script in app.html, like the
	// theme — a size that arrives in `onMount` paints standard first and jumps.
	await expect(page.locator('html')).toHaveCSS('--text-scale', '1.35');
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
	await expect(page.getByRole('slider', { name: en('settings.appearance.textScale') })).toHaveValue(
		'5'
	);

	// Standard UNSETS the property rather than writing 1.
	await page.getByRole('slider', { name: en('settings.appearance.textScale') }).fill('2');
	await expect(page.locator('html')).not.toHaveCSS('--text-scale', '1.35');
});

test.describe('on the desktop', () => {
	// Past the desktop breakpoint (1280): the three-column settings, whose
	// language row is a dropdown rather than a sheet.
	test.use({ viewport: { width: 1440, height: 900 } });

	test('the app sidebar and the settings nav stand the full height', async ({ page }) => {
		await openSettings(page);
		// Both columns are sunken panels; ending mid-screen reads as a broken
		// layout, which is what happened when nothing framed them.
		for (const column of [page.locator('aside.sidebar'), page.locator('nav.settings-nav')]) {
			const box = await column.boundingBox();
			expect(box?.height).toBe(900);
		}
	});

	test('choosing a language from the dropdown moves to that locale', async ({ page }) => {
		await openSettings(page);
		await page.getByRole('button', { name: en('settings.sections.appearance') }).click();
		await page.getByRole('button', { name: en('language.title') }).click();
		// Endonyms, not corpus strings: 简体中文 reads the same in every locale.
		await page.getByRole('option', { name: '简体中文' }).click();

		// On the web a language is a route, and the choice is pinned for next time.
		await page.waitForURL(/\/zh\/settings$/);
		expect(await page.evaluate(() => localStorage.getItem('vela.language'))).toBe('zh');
	});

	test('the text size slider is live on the desktop too', async ({ page }) => {
		await openSettings(page);
		await page.getByRole('button', { name: en('settings.sections.appearance') }).click();
		await page.getByRole('slider', { name: en('settings.appearance.textScale') }).fill('0');
		await expect(page.locator('html')).toHaveCSS('--text-scale', '0.82');
	});
});
