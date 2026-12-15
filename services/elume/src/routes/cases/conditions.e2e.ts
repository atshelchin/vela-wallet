// End to end: the card never drops a condition (Contract 7). For every recorded
// case, in both languages, every condition of the core's overview lines (`what`,
// `now`, `later`) is said, as `conditionText` renders it, inside the card row of
// that line (answer-what / answer-now / answer-later) — except "in this
// simulation", which the row's grade mark says instead: "render every condition
// of a line, or do not render the line". A row the card leaves out on purpose
// (`now` when the core marks it as restating `what`) is skipped; any other row
// missing fails.
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { conditionText } from '../../lib/brief/index.ts';
import { tidyZh } from '../../lib/brief/tidy.ts';
import { shortAddress, short4 } from '../../lib/format/address.ts';

const DIR = 'src/lib/ui/showcase/snapshots';
type Line = { id: unknown; conditions?: unknown[]; restates_what?: boolean };
type Overview = { what: Line; now: Line; later?: Line | null };

const cases = fs
	.readdirSync(DIR)
	.filter((f) => f.endsWith('.json'))
	.map((f) => ({
		id: f.slice(0, -5),
		overview: JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')).report?.value?.overview as
			Overview | undefined
	}));

const tag = (x: unknown) =>
	x && typeof x === 'object' && 'kind' in x ? String((x as { kind: unknown }).kind) : String(x);

/** Every address anywhere in a value (a condition's account, zone, …). */
const addressesIn = (x: unknown): string[] =>
	JSON.stringify(x ?? null).match(/0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g) ?? [];

test('every recorded case has an overview', () => {
	expect(cases.length).toBeGreaterThan(0);
	for (const c of cases) expect(c.overview?.what, c.id).toBeTruthy();
});

for (const lang of ['zh', 'en'] as const) {
	for (const c of cases) {
		test(`${lang} ${c.id}: every condition is said in its row`, async ({ page }) => {
			const ov = c.overview!;
			const f = {
				code: lang,
				intl: lang === 'zh' ? 'zh-CN' : 'en',
				native: 'ETH',
				checking: false
			};
			const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
			/** The condition as the card says it; an address may be in its 4+4 form (overview.ts). */
			const forms = (cond: unknown) => {
				const t = conditionText(cond, f);
				const said = norm(lang === 'zh' ? tidyZh(t) : t);
				let short = said;
				for (const a of addressesIn(cond)) short = short.split(shortAddress(a)).join(short4(a));
				return [...new Set([said, short])];
			};
			await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
			await page.goto(`/cases/${c.id}?lang=${lang}`);
			const card = page.getByTestId('simple').first();
			await expect(card).toBeVisible();
			// <html lang> is the registry's full tag (script and region) for Simplified Chinese.
			await expect(page.locator('html')).toHaveAttribute(
				'lang',
				lang === 'zh' ? 'zh-Hans-CN' : 'en'
			);

			const lines: [string, Line | null | undefined][] = [
				['what', ov.what],
				['now', ov.now],
				['later', ov.later]
			];
			for (const [key, line] of lines) {
				const row = card.getByTestId(`answer-${key}`);
				if (!line) {
					await expect(row, `${key}: the core sends no such line`).toHaveCount(0);
					continue;
				}
				// The run's answer restates 内容: one short confirmation, its conditions not said again.
				if (key === 'now' && line.restates_what === true) {
					await expect(row, 'now restates what: one confirmation').toHaveCount(1);
					await expect(row).toContainText(
						lang === 'zh' ? '与上面“内容”一行相同' : 'The same as “Content” above'
					);
					continue;
				}
				await expect(row, `${key} ${tag(line.id)}: its row`).toHaveCount(1);
				const text = norm(await row.innerText());
				for (const cond of line.conditions ?? []) {
					if (tag(cond) === 'InThisSimulation') continue;
					// A swap minimum's unit caveat is step ①'s, not the card's (dropped by its kind).
					if (key === 'what' && tag(cond) === 'IfUnitIsReceivedToken') continue;
					const said = forms(cond);
					expect(
						said.some((s) => text.includes(s)),
						`${key} ${tag(line.id)}: ${tag(cond)} — expected one of ${JSON.stringify(said)} in ${JSON.stringify(text)}`
					).toBe(true);
				}
			}
		});
	}
}
