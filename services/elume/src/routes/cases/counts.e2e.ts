// End to end: a step's count is the number of statements its list holds. The count on a step's
// head includes what was not determined (moved into the step it concerns, shown first under
// "Not determined"); the step's full list ("All N statements") once left those out, so the head
// said 40 and the list 39 (permit2-signature, step ①). Now the list holds them too, last.
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { network } from '../inspect/e2e-helpers.ts';

const CASES = fs
	.readdirSync('src/lib/ui/showcase/snapshots')
	.filter((f) => f.endsWith('.json'))
	.map((f) => f.slice(0, -5))
	.sort();
const STEPS = ['facts', 'simulation', 'declarations', 'interpretation'] as const;

test('permit2-signature (en): step ① counts 40, its list says and holds 40, the undetermined one among them', async ({
	page
}) => {
	await network(page);
	await page.addInitScript(() => localStorage.setItem('elume.lang', 'en'));
	await page.goto('/cases/permit2-signature?lang=en');
	const head = page.getByTestId('layer-facts');
	// A click before the page has hydrated is lost: until the step is open.
	await expect(async () => {
		if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
		await expect(head).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
	}).toPass();
	await expect(head.locator('.count')).toHaveText('40');
	const all = page.getByTestId('all-facts');
	await expect(all.locator('summary')).toHaveText('All 40 statements');
	await all.locator('summary').click();
	await expect(all.locator('.all-body > .group > ul > li')).toHaveCount(40);
	await expect(all.locator('.all-body')).toContainText('Who the spender is');
});

for (const lang of ['zh', 'en'] as const)
	test(`every recorded case (${lang}): each step's count is what its list holds`, async ({
		page
	}) => {
		test.setTimeout(240_000);
		await network(page);
		await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
		const wrong: string[] = [];
		for (const id of CASES) {
			await page.goto(`/cases/${id}?lang=${lang}`);
			for (const k of STEPS) {
				const head = page.getByTestId(`layer-${k}`);
				await expect(head).toBeVisible();
				await expect(async () => {
					if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
					await expect(head).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
				}).toPass();
				const count = Number((await head.locator('.count').textContent()) ?? '0');
				const all = page.getByTestId(`all-${k}`);
				if (!(await all.count())) {
					if (count) wrong.push(`${id} ${k}: counts ${count}, lists none`);
					continue;
				}
				const summary = all.locator('summary');
				if (await summary.count())
					await expect(async () => {
						if ((await all.getAttribute('open')) === null) await summary.click();
						await expect(all).toHaveAttribute('open', '', { timeout: 1000 });
					}).toPass();
				await expect(all.locator('.all-body')).toBeVisible();
				const said = Number(
					/\d+/.exec((await all.locator('summary, .raw-head').first().textContent()) ?? '')?.[0]
				);
				const held = await all.locator('.all-body > .group > ul > li').count();
				if (said !== count || held !== count)
					wrong.push(`${id} ${k}: counts ${count}, says ${said}, holds ${held}`);
			}
		}
		expect(wrong).toEqual([]);
	});
