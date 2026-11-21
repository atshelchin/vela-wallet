// Every identicon in a rendered result is a button that enlarges the same way, and the
// enlarged view stays inside the viewport — on a 390 px phone, in the overview, in every
// layer and in the raw row (three recordings: a send, an approval, a Safe batch).
import { expect, test } from '@playwright/test';

for (const id of ['send-usdc', 'approve-permit2', 'safe-multisend']) {
	test(`${id}: every identicon enlarges, in view`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.addInitScript(() => localStorage.setItem('elume.lang', 'zh'));
		await page.goto(`/cases/${id}?lang=zh`);
		const reading = page.getByTestId('elume-reading');
		await expect(reading.getByTestId('overview')).toBeVisible();
		await page.waitForLoadState('networkidle');
		// Everything open: each layer, every "more", and the raw row.
		for (const head of await reading.locator('[data-testid^="layer-"]').all())
			if ((await head.getAttribute('aria-expanded')) === 'false') await head.click();
		const more = reading.locator('[data-layer] button.more:not([aria-expanded="true"])');
		for (let k = 0; k < 20 && (await more.count()); k++) await more.first().click();
		const raw = reading.getByTestId('raw-row');
		if (await raw.count()) await raw.locator('summary').first().click();

		// Every identicon there is, visible or folded: each is a button.
		const all = reading.locator('[data-identicon]');
		expect(await all.count()).toBeGreaterThan(0);
		for (const tagName of await all.evaluateAll((es) => es.map((e) => e.tagName)))
			expect(tagName).toBe('BUTTON');
		const icons = reading.locator('[data-identicon]:visible');
		const n = await icons.count();
		expect(n).toBeGreaterThan(0);
		for (let i = 0; i < n; i++) {
			const icon = icons.nth(i);
			if (!(await icon.isVisible())) continue;
			// A button, by element and by role, with the enlarge name.
			expect(await icon.evaluate((e) => e.tagName)).toBe('BUTTON');
			await expect(icon).toHaveAttribute('aria-label', /放大头像/);
			await icon.scrollIntoViewIfNeeded();
			await icon.click();
			const panel = page.getByTestId('identicon-enlarged');
			await expect(panel).toBeVisible();
			await expect(async () => {
				const box = (await panel.boundingBox())!;
				expect(box.x, `${id} #${i} left`).toBeGreaterThanOrEqual(0);
				expect(box.x + box.width, `${id} #${i} right`).toBeLessThanOrEqual(390);
				expect(box.y, `${id} #${i} top`).toBeGreaterThanOrEqual(0);
				expect(box.y + box.height, `${id} #${i} bottom`).toBeLessThanOrEqual(844);
			}).toPass({ timeout: 2000 });
			// Nothing covers it (no ancestor clips it): the point at its centre is the panel's own.
			const own = await panel.evaluate((p) => {
				const r = p.getBoundingClientRect();
				const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
				return !!hit && p.contains(hit);
			});
			expect(own, `${id} #${i} unclipped`).toBe(true);
			await expect(panel).toContainText('0x');
			// Escape closes it, and focus is back on the icon.
			await page.keyboard.press('Escape');
			await expect(panel).toHaveCount(0);
			await expect(icon).toBeFocused();
		}
	});
}
