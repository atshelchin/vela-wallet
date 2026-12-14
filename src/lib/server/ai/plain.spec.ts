// The plain paragraph through the server path: written, checked by code, then by the support
// check; fail closed at each step. And the one value the charge path reads: a paragraph or a
// line survived (`accepted`), or neither did (`nothing_to_add`, not charged).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { BATCH_DISPERSE } from '#lib/explain/fixtures/recorded.ts';
import type { ReportJson } from '#lib/explain/types.ts';
import { explainWith } from './index.ts';
import { AI_TABLE_KEYS } from '#lib/locale/registry.ts';
import {
	inLanguage,
	kindNounProblems,
	novelClaims,
	plainInputOf,
	plainParagraph,
	plainSystem,
	pullFormOf,
	pullProblems,
	secondProblems,
	shapeProblems,
	mendPadding,
	cutQuoted,
	restatingClaims,
	sameFigureRule,
	plainCheckSystem
} from './plain.ts';
import type { ChatProvider, ChatRequest } from './provider.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

const SEND_ETH = JSON.parse(
	readFileSync(new URL('../../ui/showcase/snapshots/send-eth.json', import.meta.url), 'utf8')
).report as ReportJson;

const meter = (model: string) => ({
	model,
	provider: 'rec',
	generationId: null,
	promptTokens: 10,
	completionTokens: 10,
	reasoningTokens: 0,
	cachedTokens: 0,
	costUsd: 0.0001,
	ms: 1,
	ok: true,
	error: null
});

/** The writer answers the drafts in turn; the support check answers `check(draft)`. */
function scripted(drafts: string[], check: (draft: string) => Record<string, unknown>) {
	const asked: ChatRequest[] = [];
	let n = 0;
	const provider: ChatProvider = {
		name: 'scripted',
		async chat(r) {
			asked.push(r);
			if (r.schema?.name === 'plain') {
				const text = drafts[Math.min(n++, drafts.length - 1)];
				return {
					message: { content: JSON.stringify({ text, facts: ['P1'], relations: [], gloss: null }) },
					finish: 'stop',
					meter: meter(r.model)
				};
			}
			const draft = String(r.messages.at(-1)?.content ?? '').split('[PARAGRAPH]\n')[1] ?? '';
			return {
				message: { content: JSON.stringify(check(draft)) },
				finish: 'stop',
				meter: meter(r.model)
			};
		}
	};
	return { provider, asked };
}
const supported = () => ({
	claims: [{ claim: 'you send ETH', supported: true, by: 'P3' }],
	unsupported: [],
	verdict: '',
	glossInvented: false,
	contradicts: false,
	padded: '',
	reason: 'every claim is a fact'
});
const o = { writerModel: 'w', verifierModel: 'v' };
const GOOD = 'You send ≈0.0670312 ETH to 0xEdb3…a7B5.';

describe('the plain paragraph', () => {
	it('kept when the code and the support check pass; graded as an interpretation', async () => {
		const { provider } = scripted([GOOD], supported);
		const r = await plainParagraph({ result: SEND_ETH }, 'en', provider, o);
		expect(r.plain).toMatchObject({ text: GOOD, basis: 'Inference' });
		expect(r.calls.map((c) => c.step)).toEqual(['plain', 'plain_check']);
	});

	it('a verdict is sent back, twice, then dropped if it stays (no support check is asked for it)', async () => {
		const bad = 'You send ≈0.0670312 ETH to 0xEdb3…a7B5, a normal payment that is safe.';
		const { provider } = scripted([bad, bad, bad], supported);
		const r = await plainParagraph({ result: SEND_ETH }, 'en', provider, o);
		expect(r.plain).toBeNull();
		expect(r.reason).toBe('plain_verdict');
		expect(r.calls.map((c) => c.step)).toEqual(['plain', 'plain', 'plain']);
	});

	it('the second draft fixes the first: kept', async () => {
		const { provider, asked } = scripted(
			['Basically, you send ≈0.0670312 ETH to 0xEdb3…a7B5!', GOOD],
			supported
		);
		const r = await plainParagraph({ result: SEND_ETH }, 'en', provider, o);
		expect(r.plain?.text).toBe(GOOD);
		// The second turn is told what was wrong.
		expect(String(asked[1].messages.at(-1)?.content)).toMatch(/plain_tone/);
	});

	it('an unsupported claim the support check names: fail closed, the reason kept for the ledger', async () => {
		const { provider } = scripted([GOOD, GOOD], () => ({
			...supported(),
			claims: [{ claim: 'the recipient is an exchange', supported: false, by: '' }],
			unsupported: ['the recipient is an exchange']
		}));
		const r = await plainParagraph({ result: SEND_ETH }, 'en', provider, o);
		expect(r.plain).toBeNull();
		expect(r.reason).toMatch(/^plain_check_rejected: unsupported: the recipient is an exchange/);
	});

	it('no answer from the support check is not a pass', async () => {
		const { provider } = scripted([GOOD], () => ({}));
		const r = await plainParagraph({ result: SEND_ETH }, 'en', provider, o);
		expect(r.plain).toBeNull();
	});

	it('the writer’s rules carry both readers’ bar, each in its own language', () => {
		const zh = plainSystem('zh');
		expect(zh).toMatch(/Simplified Chinese/);
		expect(zh).toMatch(/你, never 您/);
		for (const word of ['简单来说', '钥匙', '用掉']) expect(zh).toContain(word);
		const en = plainSystem('en');
		for (const word of ['In simple terms', 'a bank card', 'so that']) expect(en).toContain(word);
	});
});

describe('one run, one answer: the outcome the charge path reads', () => {
	it('a certain skip of the lines with a paragraph that survives: accepted (charged), the skip still said', async () => {
		const { provider } = scripted([GOOD], supported);
		const { explanation, usage } = await explainWith(provider, SEND_ETH, 'en', {
			...o,
			plain: true
		});
		expect(explanation.lines).toEqual([]);
		expect(explanation.plain?.text).toBe(GOOD);
		expect(explanation.skipKind).toBe('no_code');
		expect(usage.outcome).toBe('accepted');
		expect(usage.plain).toMatchObject({ kept: true });
	});

	it('neither a paragraph nor a line survives: nothing_to_add (not charged)', async () => {
		const bad = 'You send 9 ETH to 0xEdb3…a7B5.';
		const { provider } = scripted([bad, bad], supported);
		const { explanation, usage } = await explainWith(provider, SEND_ETH, 'en', {
			...o,
			plain: true
		});
		expect(explanation.plain).toBeUndefined();
		expect(usage.outcome).toBe('nothing_to_add');
		expect(usage.plain).toMatchObject({ kept: false, reason: 'plain_unsupported' });
		// What the dropped paragraph cost is in the usage all the same (the owner pays for it).
		expect(usage.calls.filter((c) => c.step === 'plain')).toHaveLength(3);
	});

	it('a batch: the paragraph is written whether or not a supplement line survives', async () => {
		const text =
			'You approve Disperse for 0.5 USDC, then call its disperseToken. In the simulation 0.3 USDC goes to 0xd8dA…6045 and 0.2 USDC to 0xde0B…7BAe.';
		const { provider } = scripted([text], supported);
		// No source fetch: no supplement line can be asked, the paragraph still is.
		const { explanation, usage } = await explainWith(provider, BATCH_DISPERSE as ReportJson, 'en', {
			...o,
			plain: true,
			sourceFetch: null
		});
		expect(explanation.plain?.text).toBe(text);
		expect(usage.outcome).toBe('accepted');
	});
});

describe('progressive: a second sentence appended to the first, never rewriting it', () => {
	const READING = [
		{
			text: 'disperseToken pays each recipient from the caller.',
			cites: ['S1'],
			line: 0,
			source: 'Disperse'
		}
	];
	it('appended: the whole starts with the first, the checks judged the two together', async () => {
		const first =
			'You approve Disperse for up to 0.5 USDC, then pay 0.3 USDC to 0xd8dA…6045 and 0.2 USDC to 0xde0B…7BAe.';
		const second = 'Its disperseToken takes the total from your account first.';
		const { provider, asked } = scripted([second], () => ({
			...supported(),
			second: [{ claim: 'disperseToken takes the total from you', by: 'R1', restates: '' }]
		}));
		const r = await plainParagraph(BATCH_DISPERSE, 'en', provider, o, READING, first);
		expect(r.reason ?? '').toBe('');
		expect(r.plain?.text).toBe(`${first} ${second}`);
		expect(r.plain?.first).toBe(first);
		// The writer saw the first as already shown; the check saw both.
		expect(String(asked[0].messages.at(-1)?.content)).toMatch(/\[FIRST SENTENCE, already shown\]/);
		expect(String(asked[1].messages.at(-1)?.content)).toContain(`${first} ${second}`);
	});

	it('nothing to add: empty text, no check asked, the first stands alone', async () => {
		const { provider } = scripted([''], supported);
		const r = await plainParagraph({ result: SEND_ETH }, 'en', provider, o, READING, GOOD);
		expect(r).toMatchObject({ plain: null, reason: 'nothing_more' });
		expect(r.calls.map((c) => c.step)).toEqual(['plain']);
	});

	it('a second sentence that marks its source or runs long is sent back', () => {
		expect(secondProblems('The source shows each recipient is paid.', 'en')[0].rule).toBe(
			'plain_tone'
		);
		expect(secondProblems('源码显示每个收款人从你的账户收款。', 'zh')[0].rule).toBe('plain_tone');
		expect(
			secondProblems('The verified source shows it takes the tokens from its caller.', 'en')[0].rule
		).toBe('plain_tone');
		expect(secondProblems('源码表明，没有可领金额时报 NothingToClaim。', 'zh')[0].rule).toBe(
			'plain_tone'
		);
		const long =
			'claim 会从 MerkleDistributor 自身资金中按你账户仍可领的金额支付，没有剩余可领金额时会报 NothingToClaim，因此本次模拟未转出任何资金。';
		expect(secondProblems(long, 'zh').map((p) => p.rule)).toEqual(['plain_length']);
		expect(secondProblems('没有可领的金额时，它报 NothingToClaim。', 'zh')).toEqual([]);
	});

	it('every code check judges the two together: a verdict in the second drops it (the first stands)', async () => {
		const first =
			'You approve Disperse for up to 0.5 USDC, then call its disperseToken: 0.3 USDC to 0xd8dA…6045 and 0.2 USDC to 0xde0B…7BAe.';
		const again = 'Its disperseToken pays the two recipients from you, which is safe.';
		const { provider } = scripted([again, again, again], supported);
		const r = await plainParagraph(BATCH_DISPERSE, 'en', provider, o, READING, first);
		expect(r.plain).toBeNull();
		expect(r.reason).toBe('plain_verdict');
	});

	it('a second sentence whose every claim restates the first: no second sentence', async () => {
		const first =
			'You approve Disperse for up to 0.5 USDC, then pay 0.3 USDC to 0xd8dA…6045 and 0.2 USDC to 0xde0B…7BAe.';
		const { provider } = scripted(['Its disperseToken pays them from your account.'], () => ({
			...supported(),
			second: [
				{ claim: 'it pays the recipients', by: 'R1', restates: 'pay 0.3 USDC … and 0.2 USDC' }
			]
		}));
		const r = await plainParagraph(BATCH_DISPERSE, 'en', provider, o, READING, first);
		expect(r).toMatchObject({ plain: null, reason: 'second_restates' });
		expect(novelClaims({ second: [{ claim: 'x', by: 'R1', restates: '' }] })).toEqual(['x']);
		expect(novelClaims({ second: [{ claim: 'x', by: '', restates: '' }] })).toEqual([]);
		expect(novelClaims(null)).toEqual([]);
	});
});

describe('the approve-then-pull form (typed relations only)', () => {
	const rel = (kind: string, text: string) => ({ kind, text }) as never;
	const USED = {
		batch: true,
		relations: [
			rel(
				'same_amount',
				'the amount allowed in call 1 (0.5 USDC) is the amount the run takes from you'
			),
			rel(
				'allowance_used',
				'in the simulation, during call 2, Disperse takes 0.5 USDC from you, using the allowance granted in call 1'
			),
			rel(
				'allowance_used_up',
				"Disperse's allowance over your USDC, granted in this request, is used up in the run: nothing is left"
			)
		]
	};
	const LEFT = {
		batch: true,
		relations: [
			USED.relations[1],
			rel('allowance_left', "after the run, Disperse's allowance over your USDC is 0.2")
		]
	};
	it('is read from the relations: used up, some left, or absent (the sequential form)', () => {
		expect(pullFormOf(USED)).toEqual({ kind: 'used_up' });
		expect(pullFormOf(LEFT)).toEqual({ kind: 'left', amount: '0.2' });
		expect(pullFormOf({ batch: true, relations: [] })).toBeNull();
		expect(pullFormOf({ ...USED, batch: false })).toBeNull();
	});
	it('point first, the allowance in one trailing clause; never a walk or a call label', () => {
		const zh =
			'你付 0.5 USDC 给 Disperse 的 disperseToken：0.3 给 0xd8dA…6045，0.2 给 0xde0B…7BAe；刚授权的额度随即用完。';
		const en =
			'You pay 0.5 USDC through Disperse’s disperseToken: 0.3 to 0xd8dA…6045 and 0.2 to 0xde0B…7BAe; the allowance you grant is used up at once.';
		expect(pullProblems(zh, USED, 'zh')).toEqual([]);
		expect(pullProblems(en, USED, 'en')).toEqual([]);
		const walk =
			'你授权 Disperse 动用你最多 0.5 USDC，随后调用它的 disperseToken，把 0.5 USDC 分给两人；它用调用 1 的授权转走，授权已用完。';
		expect(pullProblems(walk, USED, 'zh').map((p) => p.rule)).toContain('plain_point');
		expect(
			pullProblems(
				'You first approve Disperse, then it pays 0.3 and 0.2; the allowance is used up.',
				USED,
				'en'
			)[0].rule
		).toBe('plain_point');
		// What stays in force is never dropped.
		expect(
			pullProblems('你付 0.3 USDC 给 Disperse 的 disperseToken。', LEFT, 'zh')[0].message
		).toMatch(/0\.2/);
		expect(
			pullProblems(
				'你付 0.3 USDC 给 Disperse 的 disperseToken；还留有 0.2 USDC 的授权。',
				LEFT,
				'zh'
			)
		).toEqual([]);
		expect(pullProblems(en, { batch: true, relations: [] }, 'en')).toEqual([]);
	});
});

describe('the noun follows the typed kind', () => {
	it('a contract whose control changes is never "the account"', () => {
		const facts =
			'P4: afterwards (later): afterwards the party may control the contract; contract (Owner): LendingPoolAddressesProvider';
		expect(kindNounProblems('之后它可以控制该账户。', facts, 'zh')[0].rule).toBe('plain_party');
		expect(kindNounProblems('之后它可以控制该合约。', facts, 'zh')).toEqual([]);
		expect(kindNounProblems('It can then control the account.', facts, 'en')[0].rule).toBe(
			'plain_party'
		);
		expect(
			kindNounProblems('之后它可以控制该账户。', 'account (Owner): 0x1111…1111', 'zh')
		).toEqual([]);
	});
});

describe('round 6: what the sentence says', () => {
	const snap = (id: string) => ({
		result: JSON.parse(
			readFileSync(new URL(`../../ui/showcase/snapshots/${id}.json`, import.meta.url), 'utf8')
		).report
	});
	const rules = (id: string, tag: 'en' | 'zh', text: string) => {
		const input = plainInputOf(snap(id), tag)!;
		return shapeProblems(text, input, tag).map((p) => p.rule);
	};
	it('a bound is exact: "at least ≈" / "至少 ≈" is sent back; the facts give it without ≈', () => {
		expect(
			rules('uniswap-swap', 'zh', '你用 5,000 USDC 换 USDT，至少收到 ≈5,009.01 USDT。')
		).toContain('plain_unsupported');
		expect(
			rules('uniswap-swap', 'en', 'You swap 5,000 USDC for at least ≈5,009.01 USDT.')
		).toContain('plain_unsupported');
		expect(
			rules('uniswap-swap', 'zh', '你用 5,000 USDC 换 USDT，至少收到 5,009.013824 USDT。')
		).toEqual([]);
		// Round 11 (F18): a bound shortened ("至少 5,009.01" for 5,009.013824) is sent back.
		expect(
			rules('uniswap-swap', 'zh', '你用 5,000 USDC 换 USDT，至少收到 5,009.01 USDT。')
		).toContain('plain_unsupported');
		// Round 7 live: "最多卖出 ≈22,662.8" passed the check.
		expect(
			rules(
				'uniswapx-order',
				'zh',
				'你签了一张订单：最多卖出 ≈22,662.8 USDT，至少换回 12.53172 WETH。'
			)
		).toContain('plain_unsupported');
		expect(plainInputOf(snap('uniswap-swap'), 'en')!.text).toMatch(
			/amount \(Min\): at least 5,009\.013824 USDT/
		);
	});
	it('"only as its code allows" is never said; the card line is not shown; Permit2’s own rule is a fact', () => {
		expect(
			rules(
				'approve-permit2',
				'zh',
				'你允许 Permit2 无上限地动用你的 USDT；此后 Permit2 只能按它的代码动用 USDT。'
			)
		).toContain('plain_padded');
		expect(
			rules(
				'approve-permit2',
				'en',
				'You approve Permit2 for all your USDT; it may move them only as its code allows.'
			)
		).toContain('plain_padded');
		const input = plainInputOf(snap('approve-permit2'), 'en')!;
		expect(input.text).not.toMatch(/only as its code allows/);
		expect(input.text).toMatch(
			/only for a spender you approve inside Permit2, or with a further permit you sign/
		);
	});
	it('an argument’s name is not a role', () => {
		expect(
			rules(
				'utb-swap-fails',
				'en',
				'You call swapAndExecute on UTB, with the target set to 0x97CCDB…b15fD4; it fails.'
			)
		).toContain('plain_raw');
		expect(
			rules(
				'utb-swap-fails',
				'en',
				'You call swapAndExecute on UTB, but it fails with "SafeERC20: low-level call failed".'
			)
		).toEqual([]);
	});
	it('an order is one sentence within its ceiling; a far deadline the card does not name is not a fact', () => {
		const long =
			'你签了一张挂单，不上链：用 41 件、共 9 个系列的东西换回 0.000975 ETH，订单条款允许的人在此后都能成交；签名最晚可在 2032 年 12 月 31 日前提交。';
		expect(rules('kevin-rose-seaport-2023', 'zh', long)).toContain('plain_length');
		expect(plainInputOf(snap('kevin-rose-seaport-2023'), 'zh')!.text).not.toMatch(
			/can be used until 2032/
		);
		expect(
			rules(
				'kevin-rose-seaport-2023',
				'zh',
				'你签一张挂单：用 41 件、共 9 个系列的东西只换回 0.000975 ETH，条款允许的人都能成交。'
			)
		).toEqual([]);
	});
	it('a replaced implementation is said as such, with the new code only', () => {
		expect(
			rules(
				'bybit-2025',
				'zh',
				'你签名让 Safe 0x1Db92e…2dFCF4 以自身身份运行 0x962214…5C7242 的代码；其实现由 0x34CfAC…Fe3F5F 换成 0xbDd077…969516。'
			)
			// The code that makes the change, the old code, and "以自身身份" (what follows the change).
		).toEqual(['plain_padded', 'plain_padded', 'plain_padded']);
		// Round 8: nothing after the change in the first sentence (the card's next row says it).
		for (const [tag, text] of [
			[
				'en',
				'You sign for the Safe 0x1Db92e…2dFCF4 to replace its implementation with the code at 0xbDd077…969516, once the Safe executes it; from then on that code may run as the Safe and hand it control.'
			],
			[
				'en',
				'You sign for the Safe 0x1Db92e…2dFCF4 to replace its implementation with the code at 0xbDd077…969516, once the Safe executes it, and that code controls the Safe.'
			],
			[
				'zh',
				'你签名让 Safe 0x1Db92e…2dFCF4 把自己的实现换成 0xbDd077…969516 的代码，Safe 执行后生效；此后由该代码控制这个 Safe。'
			]
		] as const)
			expect(rules('bybit-2025', tag, text), text).toEqual(['plain_padded']);
		// "执行之后" is when it takes effect, not what follows.
		expect(
			rules(
				'bybit-2025',
				'zh',
				'你签名让 Safe 0x1Db92e…2dFCF4 把自己的实现换成 0xbDd077…969516 的代码，Safe 执行之后生效。'
			)
		).toEqual([]);
		expect(
			rules(
				'bybit-2025',
				'zh',
				'你签名让 Safe 0x1Db92e…2dFCF4 以自身身份运行 0x962214…5C7242 的代码。'
			)
		).toContain('plain_point');
		// The code that made the change is not shown to the writer as what runs afterwards (round 7).
		const facts = plainInputOf(snap('bybit-2025'), 'zh')!.text;
		expect(facts).not.toMatch(/afterwards that code may run as the account/);
		expect(facts).toMatch(/replaces the implementation/);
		expect(
			rules(
				'bybit-2025',
				'zh',
				'你签名让 Safe 0x1Db92e…2dFCF4 把自己的实现换成 0xbDd077…969516 的代码，Safe 执行后生效。'
			)
		).toEqual([]);
		// The live miss (round 6): the new code in a shorter form of its address is the same account.
		expect(
			rules(
				'bybit-2025',
				'zh',
				'你签名让 Safe 0x1Db9…FCF4 把自己的实现换成 0xbDd0…9516 的代码，Safe 执行后生效。'
			)
		).toEqual([]);
	});

	it('an unlimited amount is said once: never "now and later" beside it (round 8)', () => {
		expect(
			rules(
				'permit2-signature',
				'en',
				"You sign an allowance, not a transaction: Uniswap's Universal Router v2 may take all of your FIONA, now and later, but only inside a trade you send yourself."
			)
		).toEqual(['plain_padded']);
		expect(
			rules(
				'permit2-signature',
				'zh',
				'你签的是一张授权，不上链：Uniswap 的 Universal Router v2 可以转走你现在和以后持有的全部 FIONA，但只在你自己发起的交易里。'
			)
		).toEqual(['plain_padded']);
		expect(
			rules(
				'permit2-signature',
				'en',
				"You sign an allowance, not a transaction: Uniswap's Universal Router v2 may spend your FIONA with no limit, but only inside a trade you send yourself, and only what that trade asks for."
			)
		).toEqual([]);
		// Round 11 (blind test): the unlimited amount alone, beside the card's "only inside a trade
		// you send": the router's own bound goes with it.
		expect(
			rules(
				'permit2-signature',
				'en',
				"You sign an allowance, not a transaction: Uniswap's Universal Router v2 may take your FIONA with no limit."
			)
		).toEqual(['plain_point']);
	});

	it('Bybit’s cause: a second sentence naming again the code the first names is kept (not "the same address twice")', async () => {
		const view = snap('bybit-2025');
		// (Addresses as the card shortens them, four and four: round 11.)
		const first =
			'You sign for the Safe 0x1Db9…FCF4 to replace its implementation with the code at 0xbDd0…9516, once the Safe executes it.';
		const second =
			'Per its source, the code at 0xbDd0…9516 can move the Safe’s ETH and tokens out.';
		const reading = [
			{
				text: 'The code at 0xbDd077f651EBe7f7b3cE16fe5F2b025BE2969516 can move the Safe’s ETH and tokens out; only one address fixed in the code may call it.',
				cites: ['S1'],
				line: 0,
				source: 'the code at 0xbDd077…969516'
			}
		];
		const { provider } = scripted([second], () => ({
			...supported(),
			second: [{ claim: 'the code can move the Safe’s ETH and tokens', by: 'R1', restates: '' }]
		}));
		const r = await plainParagraph(view, 'en', provider, o, reading, first);
		expect(r.reason ?? '').toBe('');
		expect(r.plain?.text).toBe(`${first} ${second}`);
	});

	it('the page’s language only: an English sentence with Chinese in it is sent back; the second sentence’s rules are in its language', async () => {
		expect(
			rules('send-eth', 'en', 'You send ≈0.0670312 ETH to 0xEdb32E…1Da7B5. 按源码，它会转走。')
		).toContain('plain_unsupported');
		expect(rules('send-eth', 'zh', '你把 ≈0.0670312 ETH 转给 0xEdb32E…1Da7B5。')).toEqual([]);
		// The writer of an English second sentence sees no Chinese example (the cause of round 6's mix).
		const first = 'You send ≈0.0670312 ETH to 0xEdb32E…1Da7B5.';
		const { provider, asked } = scripted([''], supported);
		await plainParagraph(
			snap('send-eth'),
			'en',
			provider,
			o,
			[{ text: 'x', cites: ['S1'], line: 0, source: 's' }],
			first
		);
		const system = String(asked[0].messages[0].content);
		expect(system.slice(system.indexOf('The second sentence'))).not.toMatch(/[\u3400-\u9fff]/);
	});

	it('Bybit en (round 6): the reading’s point after the first is kept; a restatement is still dropped by its claims', async () => {
		const first =
			'You sign for the Safe 0x1Db9…FCF4 to replace its implementation with the code at 0xbDd0…9516, once the Safe executes it.';
		const second = "Per its source, that code can move the Safe's ETH and tokens out.";
		const reading = [
			{
				text: 'The code at 0xbDd077f651EBe7f7b3cE16fe5F2b025BE2969516 runs as the Safe, so its functions move the Safe’s ETH and tokens out.',
				cites: ['S1'],
				line: 0,
				source: 'code'
			}
		];
		const kept = scripted([second], () => ({
			...supported(),
			second: [
				{ claim: 'its functions can move the Safe’s ETH and tokens', by: 'R1', restates: '' }
			]
		}));
		const k = await plainParagraph(snap('bybit-2025'), 'en', kept.provider, o, reading, first);
		expect(k.reason ?? '').toBe('');
		expect(k.plain?.text).toBe(`${first} ${second}`);
		const said = scripted([second], () => ({
			...supported(),
			second: [
				{
					claim: 'the code runs as the Safe',
					by: 'R1',
					restates: 'replace its implementation with the code'
				}
			]
		}));
		expect(
			(await plainParagraph(snap('bybit-2025'), 'en', said.provider, o, reading, first)).reason
		).toBe('second_restates');
	});
});

/**
 * Round 7: no prompt given to a writer or checker for one language carries an example in another.
 * The rules' own instructions are English for both (the meta-language); what is checked is every
 * example and quoted wording: none in a Chinese script for English, no English prose for Chinese,
 * the facts' own quoted labels (input data, in English for both) aside.
 */
describe('every prompt is in its own language (the round 6 leak)', () => {
	const FACT_LABELS = ['you give / you get / X sends … to Y'];
	const CJK = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
	const fixture = (f: string) =>
		JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url), 'utf8'));
	const SHAPES: [string, () => unknown][] = [
		['send', () => ({ result: SEND_ETH })],
		['batch_pull', () => fixture('batch-disperse-typed')],
		[
			'safe_code',
			() => ({
				result: JSON.parse(
					readFileSync(
						new URL('../../ui/showcase/snapshots/bybit-2025.json', import.meta.url),
						'utf8'
					)
				).report
			})
		]
	];
	const READING = [
		{ text: 'It moves the caller’s tokens.', cites: ['S1'], line: 0, source: 'code' }
	];
	// Every language with tables, shown or not yet (registry `aiTables`).
	for (const tag of AI_TABLE_KEYS)
		for (const [shape, view] of SHAPES)
			it(`${tag}, ${shape}: the writer’s, the second sentence’s and the checker’s prompts`, async () => {
				const systems: string[] = [];
				for (const after of [null, 'A first sentence.']) {
					const { provider, asked } = scripted(['x'], () => ({
						...supported(),
						second: [{ claim: 'x', by: 'R1', restates: '' }]
					}));
					await plainParagraph(view(), tag, provider, o, READING, after);
					systems.push(...asked.map((r) => String(r.messages[0].content)));
				}
				expect(systems.length).toBeGreaterThanOrEqual(2);
				const all = systems.join('\n');
				if (tag === 'en')
					expect(all.match(new RegExp(`.{0,40}${CJK.source}+`, 'g')) ?? []).toEqual([]);
				else {
					const english = [...all.matchAll(/"([^"\n]*)"|“([^”\n]*)”/g)]
						.map((m) => m[1] ?? m[2])
						.filter((q) => !CJK.test(q) && (q.match(/[A-Za-z]+/g) ?? []).length >= 3)
						.filter((q) => !FACT_LABELS.includes(q));
					expect([...new Set(english)]).toEqual([]);
					// Every example sentence the writer sees is in the page's language.
					for (const line of all.split('\n').filter((l) => l.startsWith('→ ')))
						expect(line, line).toMatch(CJK);
				}
			});
	it('a check’s message fed back to the writer keeps only its own language’s example', () => {
		const m =
			'It takes effect only once the account executes it: say so ("Safe 执行后才生效", "once the Safe executes it").';
		expect(inLanguage(m, 'en')).not.toMatch(CJK);
		expect(inLanguage(m, 'en')).toContain('once the Safe executes it');
		expect(inLanguage(m, 'zh')).toContain('Safe 执行后才生效');
		expect(inLanguage(m, 'zh')).not.toContain('once the Safe executes it');
	});
});

describe('round 8b: a basic request never ends with nothing for want of a cut', () => {
	const snap = (id: string) => ({
		result: JSON.parse(
			readFileSync(new URL(`../../ui/showcase/snapshots/${id}.json`, import.meta.url), 'utf8')
		).report
	});
	const SUCCESS = [
		{
			rule: 'plain_padded',
			message: '"it succeeds": success adds nothing; say what it moved, or nothing.'
		}
	];
	const SO = [
		{
			rule: 'plain_padded',
			message: '", so no result is determined": a consequence the facts already say; cut it.'
		}
	];
	it('cuts a clause saying the run succeeds, or ", so …", and nothing else', () => {
		expect(
			mendPadding(
				'The sender sent a transaction to ERC-4337 EntryPoint v0.7; in the simulation ≈443.196 USDC moves from 0x2Cd1…aCCec2 to 0x1da3…6398a9, and the simulation succeeds.',
				SUCCESS,
				'en'
			)
		).toBe(
			'The sender sent a transaction to ERC-4337 EntryPoint v0.7; in the simulation ≈443.196 USDC moves from 0x2Cd1…aCCec2 to 0x1da3…6398a9.'
		);
		expect(
			mendPadding(
				'The sender sent a transaction to ERC-4337 EntryPoint v0.7; it was not simulated, so no result is determined.',
				SO,
				'en'
			)
		).toBe('The sender sent a transaction to ERC-4337 EntryPoint v0.7; it was not simulated.');
		expect(
			mendPadding('你用 5,000 USDC 换 USDT，至少收到 5,009.01 USDT；模拟会成功。', SUCCESS, 'zh')
		).toBe('你用 5,000 USDC 换 USDT，至少收到 5,009.01 USDT。');
		// Any other problem: nothing is cut (the writer rewrites, the checks decide).
		expect(
			mendPadding(
				'You swap 5,000 USDC; the simulation succeeds.',
				[...SUCCESS, { rule: 'plain_direction', message: 'x' }],
				'en'
			)
		).toBeNull();
	});
	it('a swap: its pool is not shown to the writer (neither its hops nor as a destination)', () => {
		const input = plainInputOf(snap('uniswap-swap'), 'en')!;
		expect(input.text).not.toMatch(/0x3416cF…3527C6 (?:receives|sends out)/);
		expect(input.sheet.relations.map((r) => r.kind)).not.toContain('destination');
		expect(input.text).toMatch(/you get ≈5,009\.01 USDT/);
		// Nor "In this simulation, it succeeds": nothing to copy it from.
		expect(input.card.join('\n')).not.toMatch(/it succeeds/);
		// Its expected amount and its minimum show the same figure: said once, as the minimum.
		expect(sameFigureRule(input.text, 'en')).toMatch(/say it once, as the minimum/);
		expect(sameFigureRule(plainInputOf(snap('send-usdc'), 'en')!.text, 'en')).toBe('');
	});
	it('an off-chain signature is said once in the facts, and saying it is not padding to the check', () => {
		const input = plainInputOf(snap('siwe'), 'en')!;
		expect(input.text.match(/an off-chain signature/g)).toHaveLength(2); // the fact and the card
		expect(input.text).not.toMatch(/^P\d+: the run \(simulation\): signing is an off-chain/m);
		expect(plainCheckSystem('en')).toMatch(/that signing sends nothing to the chain is the point/);
	});
	it('a second sentence partly the first again is found claim by claim', () => {
		expect(
			restatingClaims({
				second: [
					{ claim: 'the ETH goes to the pool buffer', by: 'R1', restates: '' },
					{ claim: 'stETH is minted to you as shares', by: 'R1', restates: 'you get stETH' }
				]
			})
		).toEqual([{ claim: 'stETH is minted to you as shares', restates: 'you get stETH' }]);
		// "R1, R2" is a basis too.
		expect(novelClaims({ second: [{ claim: 'x', by: 'R1, R2', restates: '' }] })).toEqual(['x']);
	});
	it('Chinese: no programmer word for a failed run; the unlimited amount said once', () => {
		const rulesOf = (id: string, text: string) =>
			shapeProblems(text, plainInputOf(snap(id), 'zh')!, 'zh').map((p) => p.rule);
		expect(
			rulesOf(
				'okx-swap-fails',
				'你调用 DexRouter 的 uniswapV3SwapTo，但模拟失败（Min return not reached），整笔回滚。'
			)
		).toContain('plain_tone');
		expect(
			rulesOf(
				'curve-dns-approve-2022',
				'你一次授权 0x9Eb5F8…4e8881 动用你的 USDC，数额不限；此后它可以转走你全部的 USDC，直到你撤销。'
			)
		).toContain('plain_padded');
		expect(
			rulesOf('curve-dns-approve-2022', '你授权 0x9Eb5F8…4e8881 动用你全部的 USDC，直到你撤销。')
		).toEqual([]);
	});
	it('control handed over is said with its subject and object (radiant: never "the account" for a contract)', () => {
		const text = plainInputOf(snap('radiant-2024-arbitrum'), 'en')!.text;
		expect(text).toMatch(/afterwards 0x57ba…Fbf5 may control LendingPoolAddressesProvider/);
		expect(text).not.toMatch(/the party may control the account/);
	});
});

describe('round 8b: padding the support check quotes is cut by code, then checked again', () => {
	it('a point said twice keeps its first clause; one clause is cut whole; a quote not in the draft cuts nothing', () => {
		expect(
			cutQuoted(
				'你登录 app.example.com；签名本身不上链，不会向链上发送任何东西。',
				'签名本身不上链，不会向链上发送任何东西 says the same point twice'
			)
		).toBe('你登录 app.example.com；签名本身不上链。');
		expect(
			cutQuoted(
				'发送方签名的是对 ERC-4337 EntryPoint v0.7 的一笔无法识别的调用，没有做模拟，结果无法确定。',
				'没有做模拟，结果无法确定'
			)
		).toBe('发送方签名的是对 ERC-4337 EntryPoint v0.7 的一笔无法识别的调用，没有做模拟。');
		expect(
			cutQuoted(
				'You sign in to app.example.com; it is an off-chain signature and signing sends nothing to the chain by itself.',
				'it is an off-chain signature and signing sends nothing to the chain by itself'
			)
		).toBe('You sign in to app.example.com.');
		expect(cutQuoted('You send 1 ETH to 0xEdb3…a7B5.', 'nothing like it')).toBeNull();
	});
});

describe('round 8b: the code cuts what it can say exactly', () => {
	it('a figure at more digits than the card: the card’s own; the limit said twice: once', () => {
		expect(
			mendPadding(
				'You sign for the Safe 0xC67a…50AA to send 0.00019968188729137 ETH in all to 3 addresses, once the Safe executes it.',
				[
					{
						rule: 'plain_raw',
						message: '0.00019968188729137: say it as the card shows it (≈0.0001996818).'
					}
				],
				'en'
			)
		).toBe(
			'You sign for the Safe 0xC67a…50AA to send ≈0.0001996818 ETH in all to 3 addresses, once the Safe executes it.'
		);
		expect(
			mendPadding(
				'你一次授权 0x00008C…e90000 动用你的 10 种代币，数额不限；签完后它可以动用你全部的这些代币，直到你收回。',
				[
					{
						rule: 'plain_padded',
						message:
							'"数额不限；签完后它可以动用你全部" says the amount has no limit twice: say it once.'
					}
				],
				'zh'
			)
		).toBe(
			'你一次授权 0x00008C…e90000 动用你的 10 种代币，数额不限；签完后它可以动用你的这些代币，直到你收回。'
		);
		expect(
			cutQuoted(
				'你签的是一张不上链的授权：0xD8AE…67BC 可以动用你的 PEPE。',
				'你签的是一张不上链的授权'
			)
		).toBe('0xD8AE…67BC 可以动用你的 PEPE。');
	});
});

describe('round 8b: the limit said once keeps the Chinese possessive', () => {
	it('"你全部的 USDC" becomes "你的 USDC"', () => {
		expect(
			mendPadding(
				'你授权 0x9Eb5F8…4e8881 无上限地动用你的 USDC，此后它可以转走你全部的 USDC，直到你撤销。',
				[
					{
						rule: 'plain_padded',
						message: '"无上限…全部" says the amount has no limit twice: say it once.'
					}
				],
				'zh'
			)
		).toBe('你授权 0x9Eb5F8…4e8881 无上限地动用你的 USDC，此后它可以转走你的 USDC，直到你撤销。');
	});
});

describe('round 8b: a direction word and an approximation the code can mend', () => {
	it('"you get X back": the "back" goes (English); a figure shown with "≈": the "≈" put back', () => {
		expect(
			mendPadding(
				'You stake 1 ETH with Lido and get ≈0.999999 stETH back.',
				[
					{
						rule: 'plain_direction',
						message:
							'"get ≈0.999999 stETH back": nothing comes back; say what you get, as the facts say ("you get …").'
					}
				],
				'en'
			)
		).toBe('You stake 1 ETH with Lido and get ≈0.999999 stETH.');
		expect(
			mendPadding(
				'You sign for the Safe 0xC67a…50AA to send 0.0001996818 ETH in all to 3 accounts.',
				[
					{
						rule: 'plain_unsupported',
						message: '0.0001996818: the card shows it as "≈0.0001996818"; keep the "≈".'
					}
				],
				'en'
			)
		).toBe('You sign for the Safe 0xC67a…50AA to send ≈0.0001996818 ETH in all to 3 accounts.');
	});
});

describe('round 10: English says the limit once too', () => {
	const m = [
		{ rule: 'plain_padded', message: '"x" says the amount has no limit twice: say it once.' }
	];
	it('"all your USDT with no limit" and "no limit … any amount of your USDC" are cut to one', () => {
		expect(mendPadding('You approve Permit2 to spend all your USDT with no limit.', m, 'en')).toBe(
			'You approve Permit2 to spend your USDT with no limit.'
		);
		expect(
			mendPadding(
				'You approve 0x9Eb5F8…4e8881 to spend your USDC with no limit; it may take any amount of your USDC until you revoke the allowance.',
				m,
				'en'
			)
		).toBe(
			'You approve 0x9Eb5F8…4e8881 to spend your USDC with no limit; it may take your USDC until you revoke the allowance.'
		);
	});
	it('the check finds both in English', () => {
		const snap = (id: string) => ({
			result: JSON.parse(
				readFileSync(new URL(`../../ui/showcase/snapshots/${id}.json`, import.meta.url), 'utf8')
			).report
		});
		const rules = (text: string) =>
			shapeProblems(text, plainInputOf(snap('curve-dns-approve-2022'), 'en')!, 'en').map(
				(p) => p.rule
			);
		expect(rules('You approve 0x9Eb5F8…4e8881 to spend all your USDC with no limit.')).toContain(
			'plain_padded'
		);
		expect(
			rules(
				'You approve 0x9Eb5F8…4e8881 to spend your USDC with no limit; it may take any amount of it.'
			)
		).toContain('plain_padded');
		expect(rules('You approve 0x9Eb5F8…4e8881 to spend your USDC with no limit.')).toEqual([]);
	});
});
