/**
 * The observer's page (a transaction entered by its hash): rendered whole from the current core's
 * report (`*.json` here, kept current by `fixtures.spec.ts`), the card, every step opened, every
 * `<details>` opened, the wallet-compare step and the AI block, in Chinese and English, and read
 * as text (with titles and accessible names). No word addresses the reader as the one who signed
 * or sent it: not 你 / 您 in Chinese, not you / your in English, but for the few phrases that
 * address the reader as the person using Elume (their browser, their private key, the auditors
 * they trust), listed below. A grep over the page, not a sample.
 */
import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Result from '../../report/Result.svelte';
import { i18n } from '../../i18n/index.svelte.ts';
import worked from './worked-before.json';
import workedNow from './worked-now.json';
import okx from './okx-before.json';
import utb from './utb-before.json';
import { MINED_CARD_WORDS } from '../mined-card.ts';

/** Reader-addressed phrases: about the person using Elume, not about the sender. */
const READER: Record<'zh' | 'en', RegExp[]> = {
	zh: [/你的浏览器/g, /你的私钥/g, /你信任的审计方/g, /你自己的/g, /你的会话/g],
	en: [/your browser/gi, /your private key/gi, /auditors? you trust/gi, /your own/gi]
};

const SECOND: Record<'zh' | 'en', RegExp> = {
	zh: /[你您]/,
	en: /\b(you|your|yours|you're|yourself)\b/i
};

async function pageText(view: unknown, lang: 'zh' | 'en') {
	i18n.apply(lang);
	const { container } = await render(Result, {
		view: structuredClone(view) as never,
		initial: null
	});
	await tick();
	// Every step, and the compare step, opened; then every <details> inside.
	for (let round = 0; round < 3; round++) {
		for (const b of container.querySelectorAll<HTMLButtonElement>(
			'[data-layer] > button.head[aria-expanded="false"]'
		))
			b.click();
		await tick();
		for (const d of container.querySelectorAll('details')) d.open = true;
		await tick();
	}
	const attrs = [...container.querySelectorAll('[title],[aria-label]')]
		.map((e) => `${e.getAttribute('title') ?? ''} ${e.getAttribute('aria-label') ?? ''}`)
		.join(' ');
	return `${container.textContent ?? ''} ${attrs}`;
}

function hits(text: string, lang: 'zh' | 'en') {
	let t = text;
	for (const r of READER[lang]) t = t.replace(r, '');
	const out: string[] = [];
	const re = new RegExp(SECOND[lang].source, `${SECOND[lang].flags}g`);
	for (const m of t.matchAll(re)) {
		const i = m.index ?? 0;
		out.push(t.slice(Math.max(0, i - 30), i + 30).replace(/\s+/g, ' '));
	}
	return out;
}

describe('the observer perspective (a transaction entered by its hash)', () => {
	for (const [name, view] of [
		['worked example, just before it was mined', worked],
		['worked example, as if sent now', workedNow],
		['a failed swap, not reproduced', okx],
		['a failed swap', utb]
	] as const)
		for (const lang of ['zh', 'en'] as const)
			it(`${name} (${lang}): no second person for the sender`, async () => {
				const text = await pageText(view, lang);
				expect(text.length).toBeGreaterThan(500);
				expect(hits(text, lang)).toEqual([]);
			});

	it('the same page for a request still says it to the signer', async () => {
		// Sanity: the gate would see second person where it is meant (a signer's page).
		const signer = structuredClone(worked) as { result: { value: { perspective: unknown } } };
		signer.result.value.perspective = { kind: 'Signer' };
		const text = await pageText(signer, 'zh');
		expect(hits(text, 'zh').length).toBeGreaterThan(0);
	});

	it('the compact card’s own words (every state, not only those recorded) have no second person', () => {
		for (const lang of ['zh', 'en'] as const) {
			const w = MINED_CARD_WORDS[lang];
			const said = [
				...Object.values(w.status),
				w.fee('1 ETH'),
				w.moment.before,
				w.moment.blockStart('1', '2'),
				w.moment.unread,
				w.moment.now('1'),
				w.preface('1', { kind: 'Succeeded', label: w.status.Succeeded }, '2'),
				...(['Succeeded', 'Failed', 'Pending', 'NotRead'] as const).map((kind) =>
					w.rerun.original({ kind, label: w.status[kind] })
				),
				...Object.entries(w.rerun).map(([k, x]) =>
					k === 'original'
						? ''
						: typeof x === 'function'
							? (x as (a: string, b: string) => string)('1', '2')
							: x
				),
				w.receiptDetails
			].join(' ');
			expect(hits(said, lang)).toEqual([]);
		}
	});
});
