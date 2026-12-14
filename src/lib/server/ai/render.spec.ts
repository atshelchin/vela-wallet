// One set of claims per request, rendered per locale; the same claims again from the cache.
import { describe, expect, it } from 'vitest';
import { GLOSSARY_ZH, renderLines, renderingProblem, renderSystem } from './render.ts';
import type { ChatProvider } from './provider.ts';
import { MemoryStore } from './source/store.ts';

describe('renderingProblem', () => {
	const en =
		'The source raises NothingToClaim when this cumulativeAmount was already used, so {{party}} probably saw it twice; 1 month.';
	it('accepts a rendering that keeps every token, number and name', () => {
		expect(
			renderingProblem(
				en,
				'按合约源码，cumulativeAmount 用过才会报错 NothingToClaim，所以 {{party}} 很可能见过两次；1 个月。',
				'zh'
			)
		).toBeNull();
	});
	it('adds no link, domain or address the canonical line does not have', () => {
		const en = 'The source shows it would pay the merchant from your account.';
		expect(
			renderingProblem(
				en,
				'按合约源码，本会从你的账户付款给商户，详见 https://evil.example/x。',
				'zh'
			)
		).toMatch(/link|domain|address/);
		expect(
			renderingProblem(en, '按合约源码，本会从你的账户付款给商户 uniswap-claim.xyz。', 'zh')
		).toMatch(/link|domain|address/);
		expect(
			renderingProblem(
				en,
				'按合约源码，本会从你的账户付款给商户 0x00000000000000000000000000000000000000aa。',
				'zh'
			)
		).toMatch(/link|domain|address/);
	});
	it('takes one more clause only where the English has a subordinate one', () => {
		// zh puts "when …" first, with a comma: the same claim.
		expect(
			renderingProblem(
				'The source raises NothingToClaim when this amount was already claimed.',
				'按合约源码，当这个数量已经领取过时，会报错 NothingToClaim。',
				'zh'
			)
		).toBeNull();
		// A plain line given a clause of its own: refused.
		expect(
			renderingProblem(
				'The source shows it would pay the merchant from your account.',
				'按合约源码，本会从你的账户付款给商户，这很安全。',
				'zh'
			)
		).toBe('a clause was added');
	});
	it("says a newcomer's words for a failure: 报错, 失败并撤销, never 抛出 or 回滚", () => {
		const en =
			'The source raises NothingToClaim when this amount was already claimed; in the simulation it reverts.';
		expect(
			renderingProblem(
				en,
				'按合约源码，当这个数量已经领取过时会抛出 NothingToClaim；模拟中它会回滚。',
				'zh'
			)
		).not.toBeNull();
		expect(
			renderingProblem(
				en,
				'按合约源码，当这个数量已经领取过时会报错 NothingToClaim；模拟中它会失败并撤销。',
				'zh'
			)
		).toBeNull();
	});
	it('addresses the reader as 你', () => {
		expect(
			renderingProblem(
				'The source shows submit takes the ETH you send.',
				'按合约源码，submit 会拿走您发送的 ETH。',
				'zh'
			)
		).toMatch(/你/);
	});
	it('keeps a code reference in backticks verbatim', () => {
		const en = 'The source shows the debt is recorded against your account (`onBehalfOf`).';
		expect(
			renderingProblem(en, '按合约源码，债务会记在你的账户名下（`onBehalfOf`）。', 'zh')
		).toBeNull();
		expect(
			renderingProblem(en, '按合约源码，债务会记在你的账户名下（onBehalfOf）。', 'zh')
		).toMatch(/code reference/);
	});
	it('accepts a number said again for "that month"', () => {
		expect(
			renderingProblem(
				'The source shows it would lock the tokens for 1 month and release them after that month.',
				'按合约源码，本会把代币锁定 1 个月，并在这 1 个月后释放。',
				'zh'
			)
		).toBeNull();
	});
	it('refuses one that loses a token, a number or a name, or adds a name or clauses', () => {
		expect(
			renderingProblem(
				en,
				'按合约源码，cumulativeAmount 用过才会以 NothingToClaim 回滚；1 个月。',
				'zh'
			)
		).toBe('tokens differ');
		expect(
			renderingProblem(
				en,
				'按合约源码 {{party}} 以 NothingToClaim 回滚，cumulativeAmount 用过。',
				'zh'
			)
		).toBe('numbers differ');
		expect(
			renderingProblem(en, '按合约源码 {{party}} 回滚，cumulativeAmount 用过；1 个月。', 'zh')
		).toBe('a name was lost');
		expect(
			renderingProblem(
				en,
				'按合约源码 {{party}} 以 NothingToClaim 回滚，cumulativeAmount 用过，USDC 也是；1 个月。',
				'zh'
			)
		).toBe('a name was added');
		expect(
			renderingProblem(
				en,
				'按合约源码，{{party}}，以 NothingToClaim，回滚，cumulativeAmount，用过，很可能，见过，两次；1 个月。',
				'zh'
			)
		).toBe('a clause was added');
	});
});

describe('quoted text', () => {
	it("passes through verbatim: a contract's revert string is its own text", () => {
		const en = 'The source raises "Min return not reached" when the amount is under minReturn.';
		expect(
			renderingProblem(
				en,
				'按合约源码，金额低于 minReturn 时会报错 "Min return not reached"。',
				'zh'
			)
		).toBeNull();
		expect(
			renderingProblem(en, '按合约源码，金额低于 minReturn 时会报“未达到最低回报”。', 'zh')
		).toMatch(/verbatim/);
	});
});

describe('the zh glossary', () => {
	it('keeps "Safe" (the wallet) as its name, never 金库', () => {
		const en = "The source shows the Safe's ETH and tokens can be moved by sweepETH.";
		expect(
			renderingProblem(en, '按合约源码，Safe 的 ETH 和代币可以被 sweepETH 转走。', 'zh')
		).toBeNull();
		expect(
			renderingProblem(en, '按合约源码，金库的 ETH 和代币可以被 sweepETH 转走。', 'zh')
		).toMatch(/must be rendered as Safe/);
	});

	it('is in the prompt, and a rendering that uses another word is refused', () => {
		for (const g of GLOSSARY_ZH) expect(renderSystem('zh')).toContain(`${g.en} → ${g.said}`);
		const en = 'The source shows it would pay the merchant and the treasury.';
		expect(renderingProblem(en, '按合约源码，本会付给商户和金库。', 'zh')).toBeNull();
		expect(renderingProblem(en, '按合约源码，本会付给商家和国库。', 'zh')).toMatch(
			/must be rendered as/
		);
	});
});

describe('renderLines', () => {
	const meter = {
		model: 'm',
		provider: '',
		generationId: null,
		promptTokens: 1,
		completionTokens: 1,
		reasoningTokens: 0,
		cachedTokens: 0,
		costUsd: 0,
		ms: 1,
		ok: true,
		error: null
	};
	const replying = (...answers: string[][]): ChatProvider & { asked: string[] } => {
		const asked: string[] = [];
		return {
			name: 'fake',
			asked,
			async chat(r) {
				asked.push(String(r.messages[1].content));
				const lines = answers[asked.length - 1] ?? [];
				return {
					message: { content: JSON.stringify({ lines: lines.map((text) => ({ text })) }) },
					finish: 'stop',
					meter
				};
			}
		};
	};
	const items = [
		{
			id: 'S1',
			group: 'source' as const,
			section: 'Source: Shop',
			label: 'function buy — src/Shop.sol:1-3',
			text: '1| function buy() { pay(merchant); }',
			basis: 'Inference' as const,
			basisDetail: ''
		}
	];
	const line = {
		text: 'The source shows it would pay the merchant.',
		cites: ['S1'],
		basis: 'Inference' as const
	};

	it('renders a failed line once more with the reason, and only then drops it (never English)', async () => {
		const p = replying(['按合约源码，本会付给商家。'], ['按合约源码，本会付给商户。']);
		const out = await renderLines([line], 'zh', items, [], p, 'm');
		expect(out.firstFailures).toBe(1);
		expect(out.fallbacks).toBe(0);
		expect(out.lines[0].text).toBe('按合约源码，本会付给商户。');
		expect(p.asked[1]).toContain('must be rendered as 商户');
		const bad = replying(['按合约源码，本会付给商家。'], ['按合约源码，本会付给商家。']);
		const twice = await renderLines([line], 'zh', items, [], bad, 'm');
		// Decision D6: the line is dropped, never shown as its English on the Chinese page.
		expect(twice.lines).toEqual([]);
		expect(twice.fallbacks).toBe(1);
		expect(twice.calls).toHaveLength(2);
	});

	it('refuses a "rendering" that came back in English, then drops the line (D6)', async () => {
		// A line every other check passes as it is (no hedge, no glossary word to render).
		const plainLine = {
			text: 'It sends the USDC to the other account.',
			cites: ['E1'],
			basis: 'Inference' as const
		};
		const sent = [
			{
				id: 'E1',
				group: 'effect' as const,
				section: 'Effects',
				label: 'Transfer: USDC',
				text: '5 USDC to the other account',
				basis: 'Verified' as const,
				basisDetail: ''
			}
		];
		const english = replying([plainLine.text], [plainLine.text]);
		const out = await renderLines([plainLine], 'zh', sent, [], english, 'm');
		expect(out.firstFailures).toBe(1);
		expect(english.asked[1]).toMatch(/not in the page's language/);
		expect(out.lines).toEqual([]);
		// Rendered with Traditional characters on the Simplified page: refused too.
		const traditional = replying(['它把 USDC 轉給這個帳戶。'], ['它把 USDC 轉給這個帳戶。']);
		const t = await renderLines([plainLine], 'zh', sent, [], traditional, 'm');
		expect(traditional.asked[1]).toMatch(/Traditional/);
		expect(t.lines).toEqual([]);
		// The same line in Chinese: kept.
		const ok = replying(['它把 USDC 转给另一个账户。']);
		expect((await renderLines([plainLine], 'zh', sent, [], ok, 'm')).lines[0]?.text).toBe(
			'它把 USDC 转给另一个账户。'
		);
	});
});

describe('the claims store with a shorter row life than ours (D1: 7 days)', () => {
	it('an expired claims row is recomputed while a live reading row is reused, and the reverse', async () => {
		let now = 0;
		const store = new MemoryStore(256, 64 * 1024 * 1024, () => now);
		await store.put('claims:v:k', { lines: [] }, 7 * 24 * 3600_000);
		await store.put('read:v1:k', { sentences: [] }, 30 * 24 * 3600_000);
		now = 8 * 24 * 3600_000;
		expect(await store.get('claims:v:k')).toBeUndefined();
		expect(await store.get('read:v1:k')).toEqual({ sentences: [] });
		await store.put('claims:v:k', { lines: [] }, 7 * 24 * 3600_000);
		now += 31 * 24 * 3600_000 - 8 * 24 * 3600_000;
		expect(await store.get('read:v1:k')).toBeUndefined();
	});
});
