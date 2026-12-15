/**
 * A transaction entered by its hash, as a card again: per state (agrees with the chain; not
 * reproduced; gas differs; run at the block's start; failed on chain; "if sent now"; a receipt
 * with no request), what the card says in one line each, and that every statement the card no
 * longer says in full is in the steps, in the core's own words. Rendered whole (`Result`) from the
 * current core's reports (`*.json` here), a few edited to reach the states no recording has.
 */
import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Result from '../../report/Result.svelte';
import TxLookup from '../../report/TxLookup.svelte';
import { i18n } from '../../i18n/index.svelte.ts';
import { msgText } from '../../msg/render.ts';
import type { Msg } from '../../msg/types.ts';
import worked from './worked-before.json';
import workedNow from './worked-now.json';
import okx from './okx-before.json';
import utb from './utb-before.json';

type Statement = { role: { kind: string }; fact: { label: string; msg: Msg | null } };
type View = { result: { value: { mined: { statements: Statement[] } } } };
const statements = (v: unknown) => (v as View).result.value.mined.statements;

/** A copy of `view` with the statement of `role` given another message. */
function edited(view: unknown, role: string, msg: Msg): unknown {
	const v = structuredClone(view);
	const s = statements(v).find((x) => x.role.kind === role)!;
	s.fact.msg = msg;
	return v;
}

async function page(view: unknown, lang: 'zh' | 'en') {
	i18n.apply(lang);
	const { container } = await render(Result, {
		view: structuredClone(view) as never,
		initial: null
	});
	await tick();
	const card = container.querySelector<HTMLElement>('[data-testid=overview]')!;
	const one = (id: string) => card.querySelector<HTMLElement>(`[data-testid=${id}]`);
	/** Every step opened, every <details> in it opened: the steps' text. */
	const steps = async () => {
		for (let round = 0; round < 3; round++) {
			for (const b of container.querySelectorAll<HTMLButtonElement>(
				'[data-layer] > button.head[aria-expanded="false"]'
			))
				b.click();
			await tick();
			for (const d of container.querySelectorAll<HTMLDetailsElement>(
				'[data-testid=layers] details'
			))
				d.open = true;
			await tick();
		}
		return container.querySelector('[data-testid=layers]')!.textContent ?? '';
	};
	return { card, one, steps };
}

const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

describe('a mined transaction’s card, compact', () => {
	it('agrees (zh): status · time · fee in one line; a quiet "与链上一致"; the rest in the steps', async () => {
		const { card, one, steps } = await page(worked, 'zh');
		expect(one('onchain-status')!.textContent).toBe('成功');
		expect(one('onchain-time')!.textContent).toMatch(/^2026年11月\d+日 \d\d:\d\d/);
		const fee = one('onchain-fee')!;
		expect(fee.textContent).toBe('手续费 ≈0.0000043 ETH');
		expect(fee.title).toBe('0.000004300727923968 ETH');
		expect(one('moment-phrase')!.textContent).toBe('按它上链前一刻的状态');
		expect(one('moment-phrase')!.classList.contains('attn')).toBe(false);
		const rerun = one('card-rerun')!;
		expect(rerun.dataset.kind).toBe('matches');
		expect(rerun.textContent).toBe('与链上一致');
		expect(rerun.classList.contains('mined-attn')).toBe(false);
		// The full sentences are not on the card…
		const text = flat(card.textContent ?? '');
		const all = statements(worked).filter((s) => s.fact.msg);
		for (const s of all) expect(text).not.toContain(flat(msgText(s.fact.msg!, 'zh', 'zh-CN')));
		expect(card.querySelector('[data-testid=mined-note], [data-testid=rerun-line]')).toBeNull();
		// …each is in the steps, in the core's words.
		const inSteps = flat(await steps());
		for (const s of all) expect(inSteps).toContain(flat(msgText(s.fact.msg!, 'zh', 'zh-CN')));
	});

	it('agrees (en): the same, in English', async () => {
		const { one } = await page(worked, 'en');
		expect(one('onchain-status')!.textContent).toBe('Succeeded');
		expect(one('onchain-fee')!.textContent).toBe('fee ≈0.0000043 ETH');
		expect(one('moment-phrase')!.textContent).toBe('on the state just before it was mined');
		expect(one('card-rerun')!.textContent).toBe('matches the chain');
	});

	for (const lang of ['zh', 'en'] as const)
		it(`not reproduced, run at the block's start, failed on chain (okx, ${lang})`, async () => {
			const { one } = await page(okx, lang);
			expect(one('onchain-status')!.dataset.status).toBe('Failed');
			expect(one('onchain-status')!.textContent).toBe(lang === 'zh' ? '失败' : 'Failed');
			const phrase = one('moment-phrase')!;
			expect(phrase.classList.contains('attn')).toBe(true);
			expect(phrase.textContent).toBe(
				lang === 'zh'
					? '按区块 26,462,592 开头的状态（未计入它前面的 198 笔交易）'
					: 'on the state at the start of block 26,462,592 (the 198 transactions before it not applied)'
			);
			const rerun = one('card-rerun')!;
			expect(rerun.dataset.kind).toBe('notReproduced');
			expect(rerun.classList.contains('mined-attn')).toBe(true);
		});

	it('gas differs (utb edited): what differs, in the attention style', async () => {
		const view = edited(utb, 'Gas', {
			id: { kind: 'RerunGasDiffers' },
			slots: [
				{ name: 'run', value: { kind: 'Count', n: '140001' } },
				{ name: 'chain', value: { kind: 'Count', n: '142544' } }
			]
		} as Msg);
		for (const lang of ['zh', 'en'] as const) {
			const { one } = await page(view, lang);
			const rerun = one('card-rerun')!;
			expect(rerun.dataset.kind).toBe('gasDiffers');
			expect(rerun.classList.contains('mined-attn')).toBe(true);
			expect(rerun.textContent).toBe(
				lang === 'zh'
					? 'gas 与链上不同：这里 140,001，链上 142,544；重新运行不精确'
					: 'Gas differs from the chain: 140,001 here, 142,544 on chain; the re-run is not exact'
			);
		}
	});

	it('run at the block’s start though the re-run agrees (worked edited): said, in the attention style', async () => {
		const view = edited(worked, 'Moment', {
			id: { kind: 'MomentBeforeNotApplied' },
			slots: [
				{ name: 'block', value: { kind: 'Block', number: '26469551', hash: null } },
				{ name: 'n', value: { kind: 'Count', n: '287' } },
				{ name: 'why', value: { kind: 'Word', word: { kind: 'TraceRefused' } } }
			]
		} as Msg);
		const { one } = await page(view, 'zh');
		expect(one('moment-phrase')!.classList.contains('attn')).toBe(true);
		const rerun = one('card-rerun')!;
		expect(rerun.dataset.kind).toBe('blockStart');
		expect(rerun.textContent).toBe('不是按上链前一刻的状态运行的：结果可能与链上不同');
		expect(rerun.classList.contains('mined-attn')).toBe(true);
	});

	it('failed on chain, reproduced (utb): 失败 on the chain line, the re-run matches', async () => {
		const { one } = await page(utb, 'zh');
		expect(one('onchain-status')!.textContent).toBe('失败');
		expect(one('card-rerun')!.dataset.kind).toBe('matches');
	});

	for (const lang of ['zh', 'en'] as const)
		it(`if sent now (${lang}): the preface in one line at the top; the original's result under the run`, async () => {
			const { card, one, steps } = await page(workedNow, lang);
			const preface = one('moment-preface')!;
			expect(flat(preface.textContent ?? '')).toBe(
				lang === 'zh'
					? '已在区块 26,469,551 上链（成功），nonce 6,117,445 已用过，原样不能再发送；重复的调用可能失败。'
					: 'Already mined in block 26,469,551 (succeeded); nonce 6,117,445 is used, so it cannot be sent again as it is, and a repeated call can fail.'
			);
			// At the top: before the title.
			const title = card.querySelector('h2.title')!;
			expect(
				preface.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
			expect(one('moment-phrase')!.textContent).toBe(
				lang === 'zh' ? '按最新状态（区块 26,469,930）' : 'on the latest state (block 26,469,930)'
			);
			expect(one('card-rerun')!.textContent).toBe(
				lang === 'zh' ? '原交易在链上成功' : 'the original succeeded on chain'
			);
			// The core's full preface is in the steps.
			const full = statements(workedNow).find((s) => s.role.kind === 'NowPreface')!.fact.msg!;
			expect(flat(await steps())).toContain(
				flat(msgText(full, lang, lang === 'zh' ? 'zh-CN' : 'en'))
			);
		});

	it('a receipt with no request (a deposit): the one line, and the whole receipt folded under it', async () => {
		i18n.apply('zh');
		const mined = structuredClone(
			(worked as unknown as { result: { value: { mined: { statements: Statement[] } } } }).result
				.value.mined
		);
		mined.statements = mined.statements.filter((s) =>
			['OnChain', 'Fee', 'Confirmations'].includes(s.role.kind)
		);
		const { container } = await render(TxLookup, {
			lookup: {
				hash: `0x${'7e'.repeat(32)}`,
				status: { kind: 'NotRequest' },
				statements: [
					{
						label: 'Not a request',
						msg: {
							id: { kind: 'TxNotRequestDeposit' },
							slots: [{ name: 'kind', value: { kind: 'Ident', ident: '0x7e' } }]
						} as Msg
					}
				],
				choose: [],
				mined
			}
		});
		const q = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!;
		expect(q('onchain-status').textContent).toBe('成功');
		expect(q('onchain-fee').textContent).toBe('手续费 ≈0.0000043 ETH');
		const details = q('lookup-receipt-details');
		expect(details.querySelectorAll('[data-testid=onchain-line]')).toHaveLength(3);
		expect(details.textContent).toContain('它之后已有 377 个区块（截至区块 26,469,928）');
	});
});
