// Every recorded case shows the AI's plain sentence on its page, in English and in Chinese, as a
// finished live run shows it: the sentence (its addresses as the card shows them), the small
// line, "recorded with the case" and "Basis"; never "nothing to add", never a supplement line
// without its sentence. A page in a language the AI does not write shows no AI block.
import { page } from 'vitest/browser';
import { afterAll, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AiBlock from '../result/AiBlock.svelte';
import { i18n } from '../i18n/index.svelte.ts';
import { CASES } from './cases.ts';
import { loadSnapshot } from './snapshots.ts';
import { recordedBrief, recordingOf } from '../ai/recorded.ts';
import { addressPieces, addressesOf } from '../ai/code.ts';
import { evidenceOf } from '#lib/explain/evidence.ts';
import { cardShortsOf } from '#lib/format/address.ts';
import type { Report } from '#lib/core/inspect.ts';

const SHORT = /0x[0-9a-fA-F]{4,8}(?:…|\.{3})[0-9a-fA-F]{4,8}|0x[0-9a-fA-F]{40}/g;
/** The sentence with its addresses taken out, spaces folded: what both spellings share. */
const bare = (text: string) => text.replace(SHORT, '').replace(/\s+/g, ' ').trim();

describe('every recorded case shows its AI sentence', () => {
	afterAll(() => i18n.apply('en'));

	for (const c of CASES) {
		for (const code of ['en', 'zh'] as const) {
			it(`${c.id} (${code}): the plain sentence, the small line, Basis; never "nothing to add"`, async () => {
				const s = await loadSnapshot(c.id);
				const report = (s.report as { value: Report }).value;
				const stored = s.explanations?.[code];
				const text = (stored?.explanation as { plain?: { text?: string } } | undefined)?.plain
					?.text;
				expect(text?.trim(), 'a recorded plain sentence').toBeTruthy();
				const note = recordingOf(s.explanations, code);
				expect(recordedBrief(note?.explanation, code)?.plain).toBe(text!.trim());
				// Every address it names resolves to one the report states (shown short, as the card does).
				const known = addressesOf(report);
				const named = addressPieces(text!, known).filter((p) => p.address);
				expect(named.length).toBe((text!.match(SHORT) ?? []).length);
				// Every statement a Basis row cites from the report is one on the page.
				const ids = new Set(evidenceOf(report as never).map((e) => e.id));
				const support = (
					stored?.explanation as { plain?: { support?: { kind: string; cites: string[] }[] } }
				).plain?.support;
				for (const row of support ?? []) {
					if (row.kind !== 'source') expect(row.cites.some((id) => ids.has(id))).toBe(true);
				}

				i18n.apply(code);
				render(AiBlock, { report, reveal: async () => true, recordedNote: note });
				const plain = page.getByTestId('ai-plain');
				await expect.element(plain).toBeVisible();
				const shown = plain.element().textContent ?? '';
				expect(bare(shown)).toBe(bare(text!));
				// Each in the card's own short form (round 11: four and four, beside the card).
				const cardShort = cardShortsOf((report as { overview?: unknown }).overview);
				for (const p of named) expect(shown).toContain(cardShort(p.address!));
				await expect.element(page.getByTestId('ai-small')).toHaveTextContent(i18n.t.ai.recorded);
				expect(document.querySelector('[data-testid="ai-nothing"]')).toBeNull();
				// Nothing else on the surface: one sentence, one small line, the Basis control.
				const block = document.querySelector('[data-testid="ai-recorded"]')!;
				expect(block.querySelectorAll('p').length).toBe(3);
				await page.getByTestId('ai-basis-toggle').click();
				await expect.element(page.getByTestId('ai-basis-foot')).toBeVisible();
				expect(document.querySelectorAll('[data-testid="ai-basis-row"]').length).toBeGreaterThan(0);
			});
		}

		it(`${c.id}: a page the AI does not write in (ru) shows no AI block`, async () => {
			const s = await loadSnapshot(c.id);
			i18n.apply('ru');
			render(AiBlock, {
				report: (s.report as { value: Report }).value,
				reveal: async () => true,
				recordedNote: recordingOf(s.explanations, 'ru')
			});
			expect(document.querySelector('[data-testid="ai-block"]')).toBeNull();
		});
	}
});
