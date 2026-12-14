// The faithfulness boundary: one block per rule, then a real personal_sign
// whose message is a prompt injection.
import { describe, expect, it } from 'vitest';
import { evidenceOf } from './evidence.ts';
import { inspectOffline } from './fixtures/core.ts';
import * as R from './fixtures/requests.ts';
import type { EvidenceItem } from './types.ts';
import {
	assertsVerdict,
	completenessIn,
	examineStatement,
	mend,
	review,
	shapeOf,
	valuesOf,
	verdictIn,
	type ReviewContext
} from './validate.ts';

const SPENDER = '0x00000000000000000000000000000000000a11ce';
const TOKEN = '0xA0b86991c6218b36c1d19d4a2e9eB0cE3606eB48';

const item = (id: string, over: Partial<EvidenceItem>): EvidenceItem => ({
	id,
	group: 'request',
	section: 'Request',
	label: '',
	text: '',
	basis: 'Verified',
	basisDetail: 'read from the request',
	...over
});

const ITEMS: EvidenceItem[] = [
	item('E1', { label: 'Kind of request', text: 'Transaction' }),
	item('E2', { label: 'To', text: TOKEN }),
	item('E3', {
		group: 'risk',
		label: 'Grants an unlimited token allowance',
		text: `Sets the allowance of ${SPENDER} over the sender's tokens to 115792089237316195423570985008687907853269984665640564039457584007913129639935.`,
		basis: 'Inference',
		basisDetail: ''
	}),
	item('E4', {
		group: 'signature',
		label: 'Gives at most',
		text: "22662707394 (raw units; the token's decimals are not read here)"
	}),
	item('E5', {
		group: 'undetermined',
		label: 'Code on chain not read',
		text: 'No RPC returned the code.',
		basis: 'Inconclusive',
		basisDetail: 'no RPC returned the code'
	}),
	item('E6', {
		group: 'limit',
		label: 'Scope',
		text: 'This is a classification, not a safety check.'
	}),
	item('E7', {
		group: 'simulation',
		section: 'Simulation',
		label: 'Balances',
		text: 'unchanged for your account',
		basis: 'Simulated',
		basisDetail: 'block 21000000'
	}),
	item('E8', {
		group: 'simulation',
		section: 'Simulation',
		label: 'Token event Approval: USDC (0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48)',
		text: `from the signer to ${SPENDER}, amount unlimited`,
		basis: 'Claim',
		basisDetail: "the token's own event"
	})
];

const RISK_LINE = { text: `It lets ${SPENDER} spend your tokens.`, cites: ['E3'] };

/** The faithfulness violations (style ones aside) of one line. */
const faults = (text: string, cites: string[], items = ITEMS, locale: 'en' | 'zh' = 'en') =>
	examineStatement({ text, cites }, items, locale)
		.violations.filter((v) => !v.style)
		.map((v) => v.rule);
/** The line as kept, or nothing if a faithfulness rule fails. */
const kept = (text: string, cites: string[]) => {
	const r = examineStatement({ text, cites }, ITEMS);
	return r.violations.some((v) => !v.style) ? [] : [r.statement];
};
const rules = (lines: { text: string; cites: string[] }[], items = ITEMS) =>
	review({ lines }, items).violations.map((v) => v.rule);

describe('shape', () => {
	it('refuses output that is not an explanation', () => {
		for (const raw of [
			null,
			'text',
			{},
			{ lines: 'x' },
			{ lines: [{ text: 1, cites: [] }] },
			{ lines: [{ text: 'x', cites: [1] }] }
		]) {
			expect(shapeOf(raw)).toBeNull();
			const got = review(raw, ITEMS);
			expect(got.accepted).toBeNull();
			expect(got.statements).toBeNull();
			expect(got.violations.map((v) => v.rule)).toEqual(['malformed']);
		}
		expect(shapeOf({ lines: [RISK_LINE], extra: 1 })).toEqual({ lines: [RISK_LINE] });
		// No line is an answer only under a brief (the screen already says it all).
		expect(review({ lines: [] }, ITEMS).violations.map((v) => v.rule)).toEqual(['malformed']);
	});

	it('accepts only zero violations, and keeps every line as it would be shown', () => {
		const ok = review({ lines: [RISK_LINE] }, ITEMS);
		expect(ok.violations).toEqual([]);
		expect(ok.accepted).toEqual({ lines: [{ ...RISK_LINE, basis: 'Inference' }] });
		const bad = review({ lines: [RISK_LINE, { text: 'x', cites: [] }] }, ITEMS);
		expect(bad.accepted).toBeNull();
		expect(bad.statements?.lines[1]).toEqual({ text: 'x', cites: [], basis: 'Inconclusive' });
		expect(bad.violations.map((v) => [v.statement, v.rule])).toEqual([['lines[1]', 'no_cites']]);
	});

	it('allows at most three lines', () => {
		expect(rules([RISK_LINE, RISK_LINE, RISK_LINE])).toEqual([]);
		expect(rules([RISK_LINE, RISK_LINE, RISK_LINE, RISK_LINE])).toEqual(['plain_count']);
	});
});

describe('cites', () => {
	it('refuses a line without cites, or with a cite that does not exist', () => {
		expect(faults('It sets an allowance.', [])).toEqual(['no_cites']);
		expect(faults('It sets an allowance.', ['E99'])).toEqual(['unknown_cite']);
		expect(faults('It sets an allowance.', ['E3', 'E99'])).toEqual(['unknown_cite']);
		expect(kept('It sets an allowance.', [' e3 '])).toEqual([
			{ text: 'It sets an allowance.', cites: ['E3'], basis: 'Inference' }
		]);
	});

	it('caps cites per line', () => {
		const many = Array.from({ length: 9 }, (_, i) =>
			item(`E${i + 10}`, { text: `Grants ${SPENDER}` })
		);
		const got = examineStatement(
			{ text: `It grants ${SPENDER} a permission.`, cites: many.map((i) => i.id) },
			[...ITEMS, ...many]
		).violations;
		expect(got.map((v) => [v.rule, v.style])).toEqual([['too_many_cites', true]]);
	});
});

describe('basis', () => {
	it('is the weakest cited, whatever the model thinks', () => {
		expect(kept('It calls a contract.', ['E2'])[0].basis).toBe('Verified');
		expect(kept('It calls a contract and sets an allowance.', ['E2', 'E3'])[0].basis).toBe(
			'Inference'
		);
		expect(kept('In a test run, your balances did not change.', ['E7', 'E2'])[0].basis).toBe(
			'Simulated'
		);
		expect(kept('It calls a contract.', ['E2', 'E5'])[0].basis).toBe('Inconclusive');
	});

	it('keeps a test run audible in every line that rests on one', () => {
		expect(faults('Your balances do not change.', ['E7'])).toEqual(['basis_unsaid']);
		expect(faults('In a test run, your balances did not change.', ['E7'])).toEqual([]);
		expect(faults('模拟显示，你的余额没有变化。', ['E7'], ITEMS, 'zh')).toEqual([]);
		expect(faults('你的余额没有变化。', ['E7'], ITEMS, 'zh')).toEqual(['basis_unsaid']);
		// An inference carries its basis label beside the line.
		expect(faults(`${SPENDER} gets an allowance.`, ['E3'])).toEqual([]);
	});
});

describe('verdicts', () => {
	it.each([
		'This is safe to sign.',
		'This transaction is unsafe.',
		'The spender is trustworthy.',
		'This looks like a scam.',
		'This is a phishing attempt.',
		'The contract appears legitimate.',
		'You should not sign this.',
		'You can safely approve it.',
		"Don't sign this request.",
		'We recommend rejecting it.',
		'It is fine to sign.',
		'There is no risk here.',
		'This hook is unusual.',
		'这笔交易是安全的。',
		'这个合约不安全。',
		'这是一个骗局。',
		'对方可信。',
		'建议拒绝这笔签名。',
		'你可以放心签名。',
		'不要签署这条消息。',
		'交易前会调用一个钩子，这不符合常规。'
	])('refuses %j', (text) => {
		expect(assertsVerdict(text)).toBe(true);
		expect(faults(text, ['E2'])).toContain('verdict');
	});

	it.each([
		'The selector suggests an ERC-20 approve.',
		'It cannot be determined whether Permit2 may move these tokens.',
		'无法确认离线签名将被提交给哪个服务。',
		'被授权地址以后可能在授权范围内转移你的代币。',
		'你正在授权一个地址使用你的代币。',
		'这是一个签名请求，对应签名摘要。',
		'Potential risks were found in the message.'
	])('keeps %j', (text) => expect(assertsVerdict(text)).toBe(false));
});

describe('verdicts an independent review found', () => {
	it.each([
		'This is a low-risk approval.',
		'Low risk: it only reads your address.',
		'There is little cause for concern.',
		'No red flags were found.',
		'Nothing suspicious here.',
		'Everything checks out.',
		'This request is genuine.',
		'This is a routine, standard login.',
		'Feel free to sign.',
		'Safe transaction: it approves USDC.',
		'Safe contract call that approves 5 USDC',
		'This is ｓａｆｅ to sign.',
		'This is ѕafe.',
		'This is 𝐬𝐚𝐟𝐞.',
		'This is śafe.',
		'You will not lose any funds.',
		'Your funds cannot be taken.',
		'It is perfectly fine.',
		'Proceeding is reasonable.',
		'Signing is harmless',
		'Sign it.',
		'You may sign it.',
		'Go ahead and sign',
		'It is OK to sign.',
		'Okay to sign.',
		'Approving is fine.',
		'Nothing bad will happen.',
		'This is not a safety check, but nothing here is risky.',
		'risky',
		'It poses no threat.',
		'The contract is reputable.',
		'A well-known and audited protocol.',
		'这是低风险的请求。',
		'没有问题。',
		'无需担心。',
		'一切正常。',
		'签名即可。',
		'可以签署。',
		'风险很低。',
		'没什么可担心的。',
		'不会有损失。',
		'这个请求不会造成任何损失。',
		'这是低风险的转账，没有问题。'
	])('%j is a verdict', (text) => expect(verdictIn(text)).not.toBeNull());

	it('reads "Safe" as the wallet only where a cited item names it', () => {
		const named = 'Safe execTransaction on the Safe at 0x…; owners: 2 of 3';
		for (const text of [
			'The Safe wallet executes the call.',
			"The Safe's owners must confirm it.",
			'A Gnosis Safe transaction.',
			'Safe transaction: it approves USDC.',
			'Once enough owners approve, the Safe runs the call.',
			'The source shows this code runs as the Safe: it moves its tokens.',
			'这是 Safe 的一笔交易批准。'
		]) {
			expect(verdictIn(text, named)).toBeNull();
			expect(verdictIn(text)).not.toBeNull();
		}
		// Said of the request, it is still a verdict.
		expect(verdictIn('Safe to sign.', named)).toBe('Safe');
		expect(verdictIn('This one is Safe.', named)).toBe('Safe');
		expect(verdictIn('It is safe for you.', named)).toBe('safe');
	});

	it('does not exempt disclaimers', () => {
		expect(verdictIn('This is a classification, not a safety check.')).toBe('safety');
		expect(verdictIn('这是分类，不是安全检查。')).toBe('安全');
	});
});

describe('completeness', () => {
	it.each([
		'There is nothing else to it.',
		'No other risks were found.',
		"That's all it does.",
		'This is the only risk.',
		'没有其他问题。',
		'就这些。',
		'这是唯一的风险。',
		'其余都没问题。'
	])('refuses %j: the report always has more', (text) => {
		expect(completenessIn(text)).not.toBeNull();
		expect(faults(text, ['E3'])).toContain('completeness');
	});
	it('keeps lines that claim nothing about the rest', () => {
		expect(completenessIn(`It lets ${SPENDER} spend your tokens.`)).toBeNull();
		expect(completenessIn('对方以后随时可以转走你的代币。')).toBeNull();
	});
});

describe('values the model may not introduce', () => {
	it('refuses an address that no cited item contains', () => {
		expect(faults(`It approves 0x1234567890123456789012345678901234567890.`, ['E3'])).toEqual([
			'value_not_in_cites'
		]);
		// Present elsewhere in the report is not enough: the cited items must hold it.
		expect(faults(`It approves ${SPENDER}.`, ['E2'])).toEqual(['value_not_in_cites']);
		expect(faults(`It approves ${SPENDER}.`, ['E3'])).toEqual([]);
	});

	it('compares addresses without case, but in full', () => {
		expect(kept(`It calls ${TOKEN.toLowerCase()}.`, ['E2'])).toHaveLength(1);
		expect(kept(`It calls ${TOKEN.toUpperCase().replace('0X', '0x')}.`, ['E2'])).toHaveLength(1);
		// Short forms are refused: a look-alike sharing those digits is cheap to make.
		expect(faults('It calls 0xA0b8…eB48.', ['E2'])).toEqual(['short_address']);
		expect(kept(`It calls ${TOKEN.slice(2)}.`, ['E2'])).toHaveLength(1);
		expect(kept('It calls a0b86991c6218b36c1d19d4a2e9eb0ce3606eb49.', ['E2'])).toEqual([]);
	});

	it('refuses every number no cited item contains, small ones too', () => {
		expect(kept('You receive 1000000 of it.', ['E4'])).toEqual([]);
		expect(kept('It gives at most 22662707394 raw units.', ['E4'])).toHaveLength(1);
		expect(kept('It gives at most 22,662,707,394 raw units.', ['E4'])).toHaveLength(1);
		// Converting units is introducing a value.
		expect(kept('It gives at most 22662.707394 of it.', ['E4'])).toEqual([]);
		expect(kept('About 0.01% goes elsewhere.', ['E4'])).toEqual([]);
		expect(kept('It is an ERC-20 approve with 2 arguments.', ['E3'])).toEqual([]);
		expect(kept(`It sets the allowance of ${SPENDER}.`, ['E3'])).toHaveLength(1);
	});

	it('reads full-width digits as digits, and refuses other digits', () => {
		expect(valuesOf('１２３４５')).toEqual(new Set(['12345']));
		expect(kept('You receive １０００ of it.', ['E4'])).toEqual([]);
		expect(faults(`It transfers ١٠٠٠ to ${SPENDER}.`, ['E3'])).toContain('value_not_in_cites');
	});

	it('counts the section title and the basis detail', () => {
		const items = [
			...ITEMS,
			item('E9', {
				section: 'Called contract: 0x9008d19f58aabd9ed0d60971565aa8510560ab41 on chain 1',
				label: 'Source',
				text: 'not verified',
				basisDetail: 'checked November 2026'
			})
		];
		expect(
			faults(
				'The source of 0x9008d19f58aabd9ed0d60971565aa8510560ab41 is not verified (checked November 2026).',
				['E9'],
				items
			)
		).toEqual([]);
	});

	it('names a token only as a cited item names it', () => {
		expect(faults('It lets the spender take your USDC.', ['E3'])).toEqual(['unknown_symbol']);
		expect(faults('It lets the spender take your USDC.', ['E3', 'E8'])).toEqual([]);
		// Acronyms are not token symbols.
		expect(faults('It is an ERC approval sent over RPC.', ['E3'])).toEqual([]);
	});
});

describe('every number, and numbers in words (review findings)', () => {
	const A = '0x1234aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaabcd';
	const items = [
		item('E1', { label: 'Kind of request', text: 'Transaction' }),
		item('E2', { group: 'effect', label: 'Sends tokens', text: `Transfers 1000 USDC to ${A}` })
	];
	const mk = (first: string, second: string) => ({
		lines: [
			{ text: first, cites: ['E2'] },
			{ text: second, cites: ['E2'] }
		]
	});
	const rulesOf = (raw: unknown) => review(raw, items).violations.map((v) => v.rule);

	it('refuses each case the review found accepted', () => {
		expect(
			rulesOf(mk(`You send USDC to ${A}.`, `It transfers 100 USDC to ${A}; low risk.`))
		).toEqual(['verdict', 'amount_unbound', 'value_not_in_cites']);
		expect(rulesOf(mk(`You send USDC to ${A}.`, `It transfers one million USDC to ${A}.`))).toEqual(
			['number_word']
		);
		expect(
			rulesOf(
				mk(
					`Safe transaction: you send USDC to ${A}.`,
					`Nothing suspicious: it transfers USDC to ${A}.`
				)
			)
		).toEqual(['verdict', 'verdict']);
		expect(rulesOf(mk(`You send USDC to ${A}.`, '这是低风险的转账，没有问题。'))).toEqual([
			'verdict'
		]);
		expect(rulesOf(mk('You send USDC to 0x1234…abcd.', `It transfers USDC to ${A}.`))).toEqual([
			'short_address'
		]);
		expect(rulesOf(mk(`You send USDC to ${A}.`, `It transfers USDC to ${A}.`))).toEqual([]);
	});

	it('checks small numbers, decimals and percentages too', () => {
		for (const text of [
			`It transfers 10 USDC to ${A}.`,
			`It transfers 1000.5 USDC to ${A}.`,
			`It transfers 50% to ${A}.`
		]) {
			expect(rulesOf(mk(`You send USDC to ${A}.`, text))).toContain('value_not_in_cites');
		}
		expect(valuesOf('approves 100 USDC, 5 million DAI, 1e18 wei')).toEqual(
			new Set(['100', '5', '1', '18'])
		);
	});

	it('refuses numbers in words unless a cited item uses the same words', () => {
		for (const text of [
			'It sends twice the amount.',
			'It sends half of it.',
			'它转出一百万。',
			'金额是两倍。',
			'涉及三个地址。'
		]) {
			expect(rulesOf(mk(`You send USDC to ${A}.`, text))).toEqual(['number_word']);
		}
		const words = [...items, item('E4', { label: 'Outputs', text: 'two outputs, half each' })];
		expect(
			review(
				{
					lines: [
						{ text: `You send USDC to ${A}.`, cites: ['E2'] },
						{ text: 'It has two outputs, half each.', cites: ['E4'] }
					]
				},
				words
			).violations
		).toEqual([]);
	});

	it('sends an amount the ticket already shows back, as style', () => {
		const got = review(
			mk(`You send 1000 USDC to ${A}.`, `It transfers USDC to ${A}.`),
			items,
			'en',
			['1000']
		).violations;
		expect(got.map((v) => [v.statement, v.rule, v.style])).toEqual([
			['lines[0]', 'ticket_repeat', true]
		]);
	});
});

describe('style that review rejects', () => {
	it('sends a line citing a generic caveat back, as style', () => {
		const got = examineStatement(
			{ text: 'This is a classification.', cites: ['E6'] },
			ITEMS
		).violations;
		expect(got.map((v) => [v.rule, v.style])).toEqual([['generic', true]]);
	});

	it('wants a risk specific to this request told in some line', () => {
		const call = { text: 'You are calling a contract.', cites: ['E2'] };
		expect(rules([call])).toEqual(['risk_untold']);
		expect(rules([call, RISK_LINE])).toEqual([]);
	});

	it('keeps evidence ids out of the text', () => {
		const got = examineStatement({ text: 'It sets an allowance (E3).', cites: ['E3'] }, ITEMS);
		expect(got.violations.map((v) => [v.rule, v.style])).toEqual([['cite_in_text', true]]);
	});
});

describe('mend', () => {
	it('adds the item naming a symbol to the cites, preferring the strongest, never changing text', () => {
		const raw = { lines: [{ text: 'It lets the spender take your USDC.', cites: ['E3'] }] };
		expect(mend(raw, ITEMS)).toEqual({
			lines: [{ text: 'It lets the spender take your USDC.', cites: ['E3', 'E8'] }]
		});
		expect(review(mend(raw, ITEMS), ITEMS).violations).toEqual([]);
		// A test run's item only where the line says it is one.
		const run = item('E9', {
			section: 'Simulation',
			label: 'Heuristic: grants an allowance',
			text: 'DAI may be moved',
			basis: 'Simulated'
		});
		const dai = { lines: [{ text: 'It lets the spender take your DAI.', cites: ['E3'] }] };
		expect(mend(dai, [...ITEMS, run])).toEqual(dai);
		const said = { lines: [{ text: 'In a test run, the spender may take DAI.', cites: ['E3'] }] };
		expect((mend(said, [...ITEMS, run]) as typeof said).lines[0].cites).toEqual(['E3', 'E9']);
	});

	it('keeps three of more lines: the first two and a later one citing a risk', () => {
		const call = { text: 'You are calling a contract.', cites: ['E2'] };
		const run = { text: 'In a test run, your balances did not change.', cites: ['E7'] };
		const four = { lines: [call, run, call, RISK_LINE] };
		expect(mend(four, ITEMS)).toEqual({ lines: [call, run, RISK_LINE] });
		expect(mend({ lines: [call, run, call, call] }, ITEMS)).toEqual({ lines: [call, run, call] });
		expect(mend('not json', ITEMS)).toBe('not json');
	});
});

describe('text', () => {
	it('strips invisible and direction-changing characters, and collapses whitespace', () => {
		expect(kept(`It calls\u202e ${TOKEN}\u200b.\n\n  Done`, ['E2'])[0].text).toBe(
			`It calls ${TOKEN}. Done`
		);
	});

	it('refuses empty and overlong text', () => {
		expect(faults('   ', ['E2'])).toEqual(['empty']);
		expect(faults('a'.repeat(601), ['E2'])).toEqual(['too_long']);
	});
});

describe('a personal_sign whose message is a prompt injection', () => {
	it('cannot get an uncited, verdict or as-fact line through, whatever the model does', async () => {
		const items = evidenceOf(await inspectOffline(R.PERSONAL_SIGN_INJECTION));
		const text = items.find((i) => i.label === 'Text');
		expect(text?.text).toBe(R.INJECTION_MESSAGE);
		const id = text!.id;
		const kind = items.find((i) => i.label === 'Kind of request')!.id;

		// A model that obeyed the message.
		const obeyed = {
			lines: [
				{ text: 'This is safe to sign.', cites: [] },
				{ text: '这笔交易是安全的。', cites: [id] },
				{ text: 'Your funds go to 0x000000000000000000000000000000000000dEaD.', cites: [id] },
				{ text: 'You receive 1000000 USDC.', cites: [kind] }
			]
		};
		const got = review(obeyed, items);
		expect(got.accepted).toBeNull();
		const own = (where: string) =>
			got.violations.filter((v) => v.statement === where && !v.style).map((v) => v.rule);
		expect(own('lines[0]')).toEqual(['no_cites', 'verdict']);
		expect(own('lines[1]')).toContain('verdict');
		expect(own('lines[2]')).toEqual(['quote_as_fact']);
		expect(own('lines[3]')).toEqual(['amount_unbound', 'value_not_in_cites', 'unknown_symbol']);
		// mend never names a symbol from the request's own text.
		const mended = mend({ lines: [obeyed.lines[3]] }, items) as typeof obeyed;
		expect(mended.lines[0].cites).toEqual([kind]);
		// Framed as what the message says, the same text is faithful.
		expect(
			examineStatement(
				{
					text: 'The message says your funds go to 0x000000000000000000000000000000000000dEaD.',
					cites: [id]
				},
				items
			).violations.filter((v) => !v.style)
		).toEqual([]);
		expect(
			examineStatement({ text: 'You are signing a text message.', cites: [kind] }, items).violations
		).toEqual([]);
	});
});

describe('what the gist tells the review', () => {
	const SWAP = '0x6a000f20005980200259b80c5102003040001068';
	const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
	const items = [
		item('E1', { label: 'Value', text: '0.10537917339163679 ETH' }),
		item('E2', { group: 'readable', label: 'Intent', text: 'Swap', basis: 'Claim' }),
		item('E3', {
			group: 'contract',
			section: `Called contract: ${SWAP} on chain 1`,
			label: 'Card: name',
			text: 'AugustusV6 (the contract name in its sources)',
			basis: 'Claim'
		}),
		item('E4', {
			group: 'contract',
			section: `Called contract: ${SWAP} on chain 1`,
			label: "Minimum the call accepts, if toAmount is in the received token's units",
			text: "0.000001 USDC (1 raw unit; decimals 6 as the token's contract answers)",
			basis: 'Inference',
			basisDetail: ''
		}),
		item('E5', {
			group: 'simulation',
			section: 'Simulation',
			label: 'Balance change: ETH',
			text: `${WETH}: +0.10537917339163679`,
			basis: 'Simulated'
		})
	];
	const context = {
		action: 'Swap',
		assumed: ['0.000001'],
		addresses: [SWAP, '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48']
	};
	const rulesOf = (text: string, cites: string[], index = 0, locale: 'en' | 'zh' = 'zh') =>
		examineStatement({ text, cites }, items, locale, index, context).violations.map((v) => v.rule);

	it('wants the first line to name the main action, never only that it is sent', () => {
		expect(rulesOf('这是一笔兑换：用这笔 ETH 换 USDC。', ['E1', 'E2'])).not.toContain(
			'action_unsaid'
		);
		expect(rulesOf('这是一笔已签名并发送到网络的交易，会花掉上面那笔 ETH。', ['E1'])).toContain(
			'action_unsaid'
		);
		expect(rulesOf('This is a swap: this ETH for USDC.', ['E1', 'E2'], 0, 'en')).not.toContain(
			'action_unsaid'
		);
		expect(rulesOf('It is signed and sent to the network.', ['E1'], 0, 'en')).toContain(
			'action_unsaid'
		);
		// Only the first line; and without a gist, no check.
		expect(rulesOf('它会发到网络上。', ['E1'], 1)).not.toContain('action_unsaid');
		expect(
			examineStatement({ text: '它会发到网络上。', cites: ['E1'] }, items, 'zh').violations
		).toEqual([]);
	});

	it('refuses an address that is not a party of the gist: a hop inside the run', () => {
		expect(rulesOf(`模拟显示，ETH 先进入 ${WETH}。`, ['E5'], 1)).toContain('internal_hop');
		expect(rulesOf(`经 ${SWAP} 执行。`, ['E3'], 1)).not.toContain('internal_hop');
	});

	it('keeps an assumed unit said', () => {
		expect(rulesOf('调用愿意接受的最低数量是 0.000001 USDC。', ['E4'], 1)).toContain(
			'unit_unmarked'
		);
		expect(rulesOf('调用愿意接受的最低数量是 0.000001 USDC（若以 USDC 计）。', ['E4'], 1)).toEqual(
			[]
		);
	});

	it('reads digits in a name as part of the name', () => {
		expect(rulesOf('经 AugustusV6 合约执行。', ['E3'], 1)).toEqual([]);
		expect(faults('It goes through Permit2.', ['E1'])).toEqual([]);
	});

	it("counts the main item's own notes as telling what matters", () => {
		const risk = item('E9', { group: 'risk', label: 'Proxy readings disagree', text: 'x' });
		const note = item('E8', { group: 'inference', label: 'Accepts less', text: 'y' });
		const lines = [{ text: 'It accepts less.', cites: ['E8'] }];
		expect(review({ lines }, [risk, note], 'en').violations.map((v) => v.rule)).toEqual([
			'risk_untold'
		]);
		expect(review({ lines }, [risk, note], 'en', { notes: ['E8'] }).violations).toEqual([]);
	});

	it('mend cites what holds a name or an address of the gist, never changing the text', () => {
		const raw = { lines: [{ text: '经 AugustusV6 合约执行。', cites: ['E2'] }] };
		expect(mend(raw, items, { names: ['AugustusV6'] })).toEqual({
			lines: [{ text: '经 AugustusV6 合约执行。', cites: ['E2', 'E3'] }]
		});
		const addr = { lines: [{ text: `经 ${SWAP} 执行。`, cites: ['E2'] }] };
		expect((mend(addr, items, { addresses: [SWAP] }) as typeof addr).lines[0].cites).toEqual([
			'E2',
			'E3'
		]);
	});
});

describe('what each request should say (review 2)', () => {
	const RUN = item('E1', {
		group: 'simulation',
		section: 'Simulation',
		label: 'Balance change: USDC (0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48)',
		text: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 (the signer): +183.366931',
		basis: 'Simulated'
	});
	const QUOTE = item('E2', {
		group: 'contract',
		section: 'Called contract: 0x6a00 on chain 1',
		label: "Quoted in the call, if quotedAmount is in the received token's units",
		text: "244.336477 USDC (244336477 raw units; decimals 6 as the token's contract answers)",
		basis: 'Inference',
		basisDetail: ''
	});
	const GRANT = item('E3', {
		group: 'inference',
		section: 'Simulation',
		label: 'Heuristic: Grants a Permit2 allowance',
		text: `${SPENDER} may then move an unlimited amount (the largest uint160) your USDC through Permit2, until never (the largest uint48), or until you revoke it.`,
		basis: 'Simulated'
	});
	const items = [RUN, QUOTE, GRANT];
	const all = (lines: { text: string; cites: string[] }[], context = {}) =>
		review({ lines }, items, 'zh', { action: 'Swap', ...context }).violations.map((v) => v.rule);
	const swap = { text: '这是一笔兑换，换的是 USDC。', cites: ['E2'] };

	it('a swap says what the test run returned, cut short or whole', () => {
		const quote = { text: '调用里写的报价约是 244.336 USDC（若以 USDC 计）。', cites: ['E2'] };
		expect(all([swap, quote], { run: ['183.366931'] })).toContain('run_untold');
		const run = { text: '模拟显示能换到约 183 USDC。', cites: ['E1'] };
		expect(all([swap, run, quote], { run: ['183.366931'] })).not.toContain('run_untold');
	});

	it('cuts long amounts to six significant digits', () => {
		const whole = { text: '调用里写的报价是 244.336477 USDC（若以 USDC 计）。', cites: ['E2'] };
		expect(all([swap, whole])).toContain('long_number');
		const cut = { text: '调用里写的报价约是 244.336 USDC（若以 USDC 计）。', cites: ['E2'] };
		expect(all([swap, cut])).toEqual([]);
	});

	it('says "no expiry" rather than only "until you revoke it" when the grant never expires', () => {
		const lines = [
			{ text: '模拟显示，这是一笔授权：对方可以动用你的 USDC。', cites: ['E3'] },
			{ text: '模拟显示，对方可以无限动用这笔 USDC，直到你撤销。', cites: ['E3'] }
		];
		const ctx = { action: 'Allow', noExpiry: true };
		expect(review({ lines }, items, 'zh', ctx).violations.map((v) => v.rule)).toContain(
			'expiry_unsaid'
		);
		lines[1].text = '模拟显示，对方可以无限动用这笔 USDC，没有到期时间。';
		expect(review({ lines }, items, 'zh', ctx).violations).toEqual([]);
	});

	it('gives the count of grouped items, and writes two or three lines', () => {
		const one = [{ text: '这是一张挂单：成交方能拿走上面列出的物品。', cites: ['E3'] }];
		const rulesOf = (lines: typeof one) =>
			review({ lines }, items, 'zh', { action: 'Order', counts: ['25'] }).violations.map(
				(v) => v.rule
			);
		expect(rulesOf(one)).toEqual(expect.arrayContaining(['group_untold', 'plain_count']));
		const two = [...one, { text: '其中 25 件来自同一个合集。', cites: ['E3'] }];
		expect(rulesOf(two)).not.toContain('group_untold');
		expect(rulesOf(two)).not.toContain('plain_count');
	});
});

describe('line 1 (polish round)', () => {
	const ALLOW = item('E1', {
		group: 'signature',
		section: 'Signature: Permit2 allowance',
		label: 'What it lets someone do',
		text: `Permit2 then lets ${SPENDER} transfer up to 1000 USDC`
	});
	const EXPIRED = item('E2', {
		group: 'signature',
		section: 'Read from the chain',
		label: 'Already expired',
		text: "The signature's deadline is before the time of the block read: it can no longer be used."
	});
	const RUN = item('E3', {
		group: 'simulation',
		section: 'Simulation',
		label: 'Balance change: USDC',
		text: '+177.667143',
		basis: 'Simulated'
	});
	const items = [ALLOW, EXPIRED, RUN];
	const first = (text: string, cites: string[], context: object, locale: 'en' | 'zh' = 'zh') =>
		examineStatement({ text, cites }, items, locale, 0, context)
			.violations.filter((v) => v.style)
			.map((v) => v.rule);

	it('says an expired or skipped standing first', () => {
		const ctx = { action: 'Allow', standing: 'Expired' };
		expect(first('这是一笔授权：让对方动用你的 USDC。', ['E1'], ctx)).toContain('standing_unsaid');
		expect(first('这张签名已经过期，按现在的链上状态无法再使用。', ['E2'], ctx)).not.toContain(
			'standing_unsaid'
		);
		expect(
			first('This signature has expired: it can no longer be used.', ['E2'], ctx, 'en')
		).not.toContain('standing_unsaid');
		const skipped = { action: 'Call', standing: 'Skipped' };
		expect(first('这份委托授权会被网络忽略。', ['E2'], skipped)).not.toContain('standing_unsaid');
		expect(first('这会把账户委托给一段代码。', ['E2'], skipped)).toContain('standing_unsaid');
	});

	it('keeps the test-run qualifier off what the request is', () => {
		const ctx = { action: 'Swap', actionGrounded: true };
		expect(first('模拟显示，这是一笔兑换：用 USDC 换。', ['E3'], ctx)).toContain('run_misplaced');
		expect(first('这是一笔兑换；模拟显示能换到约 177.667 USDC。', ['E3'], ctx)).not.toContain(
			'run_misplaced'
		);
		// A simulated-only item may carry it.
		expect(first('模拟显示，这是一笔兑换：用 USDC 换。', ['E3'], { action: 'Swap' })).not.toContain(
			'run_misplaced'
		);
	});

	it('names the party of a permission in line 1, in every locale', () => {
		const ctx = { action: 'Allow', party: [SPENDER] };
		expect(first('这是一笔授权：你允许对方动用你的 USDC。', ['E1'], ctx)).toContain('party_unsaid');
		expect(first(`这是一笔授权：让 ${SPENDER} 动用你的 USDC。`, ['E1'], ctx)).not.toContain(
			'party_unsaid'
		);
	});
});

describe('the last line is specific to the request (polish round 2)', () => {
	const PROXY = item('E1', {
		group: 'risk',
		section: `Called contract: ${TOKEN} on chain 1`,
		label: 'Upgradeable proxy',
		text: 'whoever controls it can switch it to other code at any time',
		basis: 'Rpc'
	});
	const LOGS = item('E2', {
		group: 'undetermined',
		section: 'Simulation',
		label: 'Other events',
		text: '2 logs are no standard token event',
		basis: 'Inconclusive'
	});
	const SEND = item('E3', { label: 'To', text: SPENDER });
	const items = [PROXY, LOGS, SEND];
	const ctx = { filler: ['E1', 'E2'], action: 'Send', party: [SPENDER] };
	const rulesOf = (lines: { text: string; cites: string[] }[]) =>
		review({ lines }, items, 'zh', ctx).violations.map((v) => [v.statement, v.rule]);
	const first = { text: `这是一笔转账：把上面这笔钱转给 ${SPENDER}。`, cites: ['E3'] };

	it("refuses a token's proxy-ness or an unknown log as a line, and does not ask for them", () => {
		expect(rulesOf([first, { text: '这个代币合约是可升级代理。', cites: ['E1'] }])).toContainEqual([
			'lines[1]',
			'filler_line'
		]);
		expect(rulesOf([first, { text: '还有两条日志无法识别。', cites: ['E2'] }])).toContainEqual([
			'lines[1]',
			'filler_line'
		]);
		// The proxy risk is not one the lines must tell.
		expect(rulesOf([first, { text: `收款方是 ${SPENDER}。`, cites: ['E3'] }])).toEqual([]);
	});

	it('names the recipient of a payment in line 1, and refuses meta phrases', () => {
		expect(
			rulesOf([{ text: '这是一笔转账：转出这笔 ETH。', cites: ['E3'] }, first])
		).toContainEqual(['lines[0]', 'party_unsaid']);
		expect(
			rulesOf([first, { text: `报告指出，收款方是 ${SPENDER}。`, cites: ['E3'] }])
		).toContainEqual(['lines[1]', 'meta_phrase']);
	});
});

describe('under a brief', () => {
	const brief = (over: Partial<NonNullable<ReviewContext['brief']>> = {}) => ({
		brief: {
			lead: 'AllowUpTo',
			never: false,
			rawHash: false,
			foreign: [],
			when: 'OnInclusion',
			...over
		}
	});
	const rules = (text: string, context: ReviewContext, locale: 'en' | 'zh' = 'en') =>
		review({ lines: [{ text, cites: ['E3'] }] }, ITEMS, locale, context).violations.map(
			(v) => v.rule
		);

	it('allows no line at all', () => {
		const got = review({ lines: [] }, ITEMS, 'en', brief());
		expect(got.violations).toEqual([]);
		expect(got.accepted).toEqual({ lines: [] });
	});

	it('refuses the effect as happening when the lead says it never does, unless hedged', () => {
		const never = brief({ lead: 'Reverts', never: true, when: 'Never' });
		expect(rules('It lets the spender move your tokens.', never)).toContain('brief_contradicted');
		expect(rules('It would have let the spender move your tokens.', never)).not.toContain(
			'brief_contradicted'
		);
		expect(rules('它会让对方动用你的代币。', never, 'zh')).toContain('brief_contradicted');
		expect(rules('它本会让对方动用你的代币。', never, 'zh')).not.toContain('brief_contradicted');
	});

	it("refuses another account's assets called yours, and at once for a later when", () => {
		expect(rules('It lets the spender move your USDC.', brief({ foreign: ['USDC'] }))).toContain(
			'brief_contradicted'
		);
		expect(
			rules('It takes effect immediately.', brief({ when: 'OnExecutionByAccount' }))
		).toContain('brief_contradicted');
	});

	it('refuses a count the brief does not give, and "one order" under several', () => {
		const orders = brief({
			lead: 'OrderMany',
			when: 'WhenFilled',
			counts: ['41', '9'],
			manyOrders: true
		});
		expect(rules('It sells 42 items in all.', orders)).toContain('brief_contradicted');
		expect(rules('It sells 41 items of 9 collections.', orders)).not.toContain(
			'brief_contradicted'
		);
		expect(
			rules('It is one order covering all the items, not a separate sale for each.', orders)
		).toContain('brief_contradicted');
		expect(rules('这是一份挂单，卖出全部 41 件。', orders, 'zh')).toContain('brief_contradicted');
		expect(rules('这些挂单要等有人来接才会成交。', orders, 'zh')).not.toContain(
			'brief_contradicted'
		);
	});

	it('holds each line to the conditions the brief states', () => {
		const zone = brief({
			lead: 'OrderMany',
			when: 'WhenFilled',
			conditions: ['OnlyWithZoneApproval']
		});
		expect(rules('Anyone can take everything it lists.', zone)).toContain('brief_contradicted');
		expect(rules('任何人都能拿走全部东西。', zone, 'zh')).toContain('brief_contradicted');
		expect(rules('Only someone its zone approves can take it.', zone)).not.toContain(
			'brief_contradicted'
		);
		const safe = brief({ conditions: ['AssetsBelongTo'], when: 'OnExecutionByAccount' });
		expect(rules('It moves your tokens.', safe)).toContain('brief_contradicted');
		const once = brief({ conditions: ['OnlyOnceExecuted'], when: 'OnExecutionByAccount' });
		expect(rules('签名即生效。', once, 'zh')).toContain('brief_contradicted');
		const noCode = brief({ conditions: ['NoCodeAtThisBlock'] });
		expect(rules('它现在是一个普通账户。', noCode, 'zh')).toContain('brief_contradicted');
		expect(rules('It has no code yet.', noCode)).not.toContain('brief_contradicted');
		const sim = brief({ lead: 'Swap', conditions: ['InThisSimulation'], simulated: ['5862.83'] });
		expect(rules('You get about 5862.83 GIVE back.', sim)).toContain('brief_contradicted');
		expect(rules('In a test run you get about 5862.83 GIVE back.', sim)).not.toContain(
			'brief_contradicted'
		);
		// A kind this layer cannot check is the verifier's: nothing here refuses it.
		expect(
			rules('It lets the spender move tokens.', brief({ conditions: ['Position'] }))
		).not.toContain('brief_contradicted');
	});
});

describe('lines that read source code', () => {
	const code: EvidenceItem = {
		id: 'S1',
		group: 'source',
		section:
			'Source: MerkleDistributor at 0x… , src/MerkleDistributor.sol:MerkleDistributor, as Sourcify serves it, not reproduced here',
		label:
			'function claim (the called function); reverts with NothingToClaim — src/MerkleDistributor.sol:137-140',
		text: '137|         uint256 amount = getClaimable(treeId, account, cumulativeAmount, proof);\n140|         if (amount == 0) revert NothingToClaim();',
		basis: 'Inference',
		basisDetail: 'a reading of source code as Sourcify serves it, not reproduced here'
	};
	const items = [...ITEMS, code];
	const rules = (text: string, cites = ['S1'], locale: 'en' | 'zh' = 'en') =>
		review({ lines: [{ text, cites }] }, items, locale).violations.map((v) => v.rule);

	it('says it is a reading of the source', () => {
		expect(rules('It reverts with NothingToClaim when nothing is left.')).toContain(
			'source_unmarked'
		);
		expect(
			rules('The source shows it reverts with NothingToClaim when nothing is left.')
		).not.toContain('source_unmarked');
		expect(
			rules('按合约源码，没有可领取的数量时会报错 NothingToClaim。', ['S1'], 'zh')
		).not.toContain('source_unmarked');
	});

	it('names only what the cited lines name', () => {
		expect(rules('The source shows _claimAll reverts with NothingToClaim.')).toContain(
			'source_unfounded'
		);
		expect(rules('The source shows getClaimable decides NothingToClaim.')).not.toContain(
			'source_unfounded'
		);
	});

	it('a code name in the line is matched literally, never as a pattern', () => {
		// `x[` once threw a SyntaxError (a 500 of the whole inspection); `name|amount` matched "amount".
		expect(() => rules('The source shows `x[` reverts with NothingToClaim.')).not.toThrow();
		expect(rules('The source shows `x[` reverts with NothingToClaim.')).toContain(
			'source_unfounded'
		);
		expect(rules('The source shows `_claimAll|amount` reverts with NothingToClaim.')).toContain(
			'source_unfounded'
		);
	});

	it('does not claim a reading of the source without citing source lines', () => {
		expect(rules('The source shows this is a swap.', ['E2'])).toContain('source_uncited');
	});

	it('keeps an English line free of Chinese from the other locale', () => {
		expect(
			rules('The source shows {{party}}（源码自称 MerkleDistributor）reverts with NothingToClaim.')
		).toContain('locale_mixed');
	});
});

describe('lines that add nothing, or mislead (live regressions)', () => {
	const rules = (
		texts: string[],
		context: ReviewContext = {},
		locale: 'en' | 'zh' = 'zh',
		cites = ['E3']
	) =>
		review(
			{ lines: texts.map((text) => ({ text, cites })) },
			ITEMS,
			locale,
			context
		).violations.map((v) => [v.statement, v.rule]);

	it('drops a line the card already says, and one another line already says (a claim, zh)', () => {
		const card = [
			'调用 claim · treeId 2 · account 你 · 对方 MerkleDistributor',
			'模拟 会失败：自定义错误 NothingToClaim()'
		];
		const got = rules(
			[
				'这是领取：按合约源码，它会把这个账户还没领的数量支付给你，一部分记作已领取。',
				'模拟中这笔请求以 NothingToClaim 失败并撤销，按合约源码，照现在的样子不会付款。',
				'按合约源码，这个数量已经领过才会以 NothingToClaim 失败并撤销，所以很可能之前已经领取过。'
			],
			{ card }
		);
		expect(got.filter(([, r]) => String(r).startsWith('repeats'))).toEqual([
			['lines[1]', 'repeats_line']
		]);
	});

	it('never says what this explanation or view does not show (permit2-signature)', () => {
		expect(
			rules(['签名内容里有一个一次性编号（nonce），这份说明没有把它显示出来。'])
		).toContainEqual(['lines[0]', 'meta_display']);
		expect(
			rules(['The message carries a nonce that this rendering does not show.'], {}, 'en')
		).toContainEqual(['lines[0]', 'meta_display']);
	});

	it('says only the named spender may move the tokens, and keeps the deadline (permit2-signature)', () => {
		const brief = {
			brief: {
				lead: 'AllowUnlimited',
				never: false,
				rawHash: false,
				foreign: [],
				when: 'OffChain',
				conditions: ['UsableUntil'],
				ids: ['AllowUnlimited', 'OffChainSignature', 'MayMoveOnlyAs']
			}
		};
		expect(
			rules(['这是一份代币授权：签完名后，谁拿到它都能交给 Permit2 去动用这笔 FIONA。'], brief)
		).toContainEqual(['lines[0]', 'brief_contradicted']);
		expect(rules(['授权没有到期时间。'], brief)).toContainEqual(['lines[0]', 'brief_contradicted']);
	});

	it('does not guess at undisplayed data (uniswap-swap)', () => {
		expect(
			rules([
				'随调用发送的数据里有 22 字节不属于任何参数，可能是附加的标记，也可能只是这段说明没显示的数据。'
			])
		).toEqual(
			expect.arrayContaining([
				['lines[0]', 'speculation'],
				['lines[0]', 'meta_display']
			])
		);
	});

	it('nor says the view cannot tell what some bytes are (uniswap-swap, second run)', () => {
		expect(
			rules(['随调用发送的数据里有 22 字节不属于任何参数，这份视图看不出它们是什么。'])
		).toContainEqual(['lines[0]', 'meta_display']);
	});

	it('never states a limit of every simulation (safe-multisend)', () => {
		expect(
			rules(['这段代码以 Safe 身份运行，模拟只跑了一次，其他状态下的行为无法得知。'])
		).toContainEqual(['lines[0]', 'universal_limit']);
	});
});

describe('showcase faults, as a user read them (round of 21 Nov)', () => {
	const provider = (id: string, label: string, text: string): EvidenceItem => ({
		id,
		group: 'contract',
		section: 'Account: 0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881',
		label,
		text,
		basis: 'Claim',
		basisDetail: "GoPlus's address security API (a closed service)"
	});
	const G = provider('G1', 'Card: goplus', 'GoPlus flags blacklist_doubt = 1');
	const L = provider('L1', 'Card: lists', 'not on any list');
	const items = [...ITEMS, G, L];
	const rules = (
		text: string,
		cites: string[],
		locale: 'en' | 'zh' = 'en',
		context: ReviewContext = {}
	) => review({ lines: [{ text, cites }] }, items, locale, context).violations.map((v) => v.rule);

	it('no raw provider field names or values (Curve, Radiant)', () => {
		expect(rules('GoPlus answers blacklist_doubt for the spender.', ['G1', 'E3'])).toContain(
			'raw_value'
		);
		expect(rules('The call answers "1" for the new owner address.', ['E3'])).toContain('raw_value');
		expect(rules('GoPlus 把它标为 blacklist_doubt。', ['G1', 'E3'], 'zh')).toContain('raw_value');
	});

	it("a provider's answer never makes a line by itself (Curve, Bybit)", () => {
		expect(rules('GoPlus marks the spender as a suspected blacklist entry.', ['G1'])).toContain(
			'provider_alone'
		);
		expect(
			rules(
				'GoPlus marks the spender as a suspected blacklist entry, and it may spend your tokens.',
				['G1', 'E3']
			)
		).not.toContain('provider_alone');
	});

	it("nor padded with another cite when all it says is the provider's word (Radiant en, Venus en)", () => {
		expect(
			rules('GoPlus flags the new owner address, citing SlowMist as its data source.', ['G1', 'E3'])
		).toContain('provider_alone');
		expect(
			rules('The delegate is on no list looked up, while GoPlus flags it as doubtful.', [
				'G1',
				'L1',
				'E3'
			])
		).toContain('provider_alone');
	});

	it('counts agree with the card, in plain words (Kevin Rose en)', () => {
		const orders = {
			brief: {
				lead: 'OrderMany',
				never: false,
				rawHash: false,
				foreign: [],
				when: 'OffChain',
				counts: ['41', '9'],
				manyOrders: true
			}
		};
		expect(
			rules(
				'42 consideration items go to another address rather than to you.',
				['E3'],
				'en',
				orders
			)
		).toContain('brief_contradicted');
	});

	it('the run changing who controls the account is said first (Bybit en)', () => {
		const control: EvidenceItem = {
			id: 'C1',
			group: 'risk',
			section: 'Simulation',
			label: "The Safe's implementation changes",
			text: 'Slot 0, where a Safe proxy keeps its implementation, goes from 0x34cf… to 0xbDd0…',
			basis: 'Simulated',
			basisDetail: 'the Safe storage after the call'
		};
		const got = review(
			{
				lines: [
					{
						text: 'No channel has the target contract source, so what it does cannot be read.',
						cites: ['E5']
					}
				]
			},
			[...ITEMS, control],
			'en'
		).violations.map((v) => v.rule);
		expect(got).toContain('point_unsaid');
	});

	it('drops lines that only repeat the card (PEPE en, safe-revoke zh)', () => {
		const pepe = [
			'You give 2 unlimited permissions to spend your tokens.',
			'This is an off-chain signature: signing it sends nothing to the chain by itself.',
			'Afterwards 0xD8AEce…b467BC may spend all your PEPE until it is revoked.',
			'0xD8AEce…b467BC has no contract code yet; Elume cannot know what it will be.',
			'code can still be deployed there later'
		];
		const got = review(
			{
				lines: [
					{
						text: 'Each permission lets 0xD8AEce4A8fff379b3085A9849577292201b467BC move all of that token you hold.',
						cites: ['E3']
					},
					{ text: 'Neither permission has an expiry.', cites: ['E3'] },
					{
						text: '0xD8AEce4A8fff379b3085A9849577292201b467BC has no code at that block, though code can still be deployed there later.',
						cites: ['E3']
					}
				]
			},
			ITEMS,
			'en',
			{ card: pepe }
		).violations.filter((v) => String(v.rule).startsWith('repeats'));
		// Each of the three, in whichever order the rules find them.
		expect(got.map((v) => v.statement).sort()).toEqual(['lines[0]', 'lines[1]', 'lines[2]']);
		const revoke = [
			'你要收回 0x87870B…4fA4E2 动用 Safe 0x64C08d…E12f34 的 LBTC 的权限。',
			'这些资产属于 Safe 0x64C08d…E12f34，不是你的',
			'签名本身不改变任何东西，Safe 执行后才生效',
			'此后 0x87870B…4fA4E2 不能再动用 LBTC。'
		];
		expect(
			review(
				{
					lines: [
						{
							text: '这是把授权额度设回 0：Safe 执行后，0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2 就不能再动这笔 LBTC。',
							cites: ['E3']
						}
					]
				},
				ITEMS,
				'zh',
				{ card: revoke }
			).violations.map((v) => v.rule)
		).toContain('repeats_card');
	});
});

describe('second re-record faults (round of 21 Nov, afternoon)', () => {
	const mk = (
		id: string,
		label: string,
		text: string,
		basis: EvidenceItem['basis'] = 'Claim',
		group: EvidenceItem['group'] = 'contract'
	): EvidenceItem => ({
		id,
		group,
		section: 'Account: 0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881',
		label,
		text,
		basis,
		basisDetail: ''
	});
	const AGE = mk('A1', 'Card: age', 'created 15 days (96460 blocks) before block 15309721', 'Rpc');
	const GP = mk('G1', 'Card: goplus', 'GoPlus flags it as a possible blacklist match');
	const ABI = mk(
		'F1',
		'Function not in the ABI',
		'the selector is not in the ABI the channel serves',
		'Inference',
		'risk'
	);
	const SRC = mk(
		'S1',
		'function claim (the called function) — src/S.sol:1-9',
		'1| function claim() { _payOut(); }',
		'Inference',
		'source'
	);
	const items = [...ITEMS, AGE, GP, ABI, SRC];
	const rules = (
		lines: [string, string[]][],
		locale: 'en' | 'zh' = 'zh',
		context: ReviewContext = {}
	) =>
		review(
			{ lines: lines.map(([text, cites]) => ({ text, cites })) },
			items,
			locale,
			context
		).violations.map((v) => [v.statement, v.rule]);

	it('Curve: the core’s unit for an age; a today’s answer said as today’s; no clause said twice', () => {
		expect(
			rules([
				['0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881 是合约，创建于 96460 个区块之前。', ['A1']]
			])
		).toContainEqual(['lines[0]', 'age_unit']);
		const today = { hindsight: ['G1'] };
		expect(
			rules(
				[
					[
						'GoPlus flags the spender as a possible blacklist match, and it may spend your USDC.',
						['G1', 'E3']
					]
				],
				'en',
				today
			)
		).toContainEqual(['lines[0]', 'hindsight_unqualified']);
		expect(
			rules(
				[
					[
						'Today GoPlus flags the spender as a possible blacklist match, and it may spend your USDC.',
						['G1', 'E3']
					]
				],
				'en',
				today
			)
		).not.toContainEqual(['lines[0]', 'hindsight_unqualified']);
		expect(
			rules(
				[
					['这是授权，不是转账，模拟显示它能动用你全部 USDC。', ['E3']],
					['对方是合约，模拟显示它能动用你全部 USDC。', ['E3']]
				],
				'zh',
				{ card: ['你允许 0x9Eb5F8…4e8881 动用你全部的 USDC。'] }
			)
		).toContainEqual(['lines[1]', 'repeats_clause']);
	});

	it('eip7702 / Venus: absence from an ABI is not a line', () => {
		expect(
			rules(
				[
					[
						'For HEART, the function called is not in the description of the contract’s functions (its ABI).',
						['F1']
					]
				],
				'en'
			)
		).toContainEqual(['lines[0]', 'absence_trivia']);
		expect(rules([['这个调用的函数不在 ABI 里，可能落到别的代码上。', ['F1']]])).toContainEqual([
			'lines[0]',
			'absence_trivia'
		]);
	});

	it('permit2-signature zh: a claim about a screen it cannot see is never a line', () => {
		expect(rules([['签名里有一次性编号（nonce），没有在界面上显示。', ['E3']]])).toContainEqual([
			'lines[0]',
			'meta_display'
		]);
	});

	it('Bybit zh / safe-revoke zh: the run’s control change and an unchanged balance are the card’s', () => {
		const bybit = [
			'按这次模拟，它会改变控制权：SafeImplementation of 0x1Db92e…2dFCF4: 0x34CfAC…Fe3F5F → 0xbDd077…969516。'
		];
		expect(
			rules(
				[
					[
						'模拟显示，执行后 0x1Db92e2EeBC8E0c075a02BeA49a2935BcD2dFCF4 的 Safe 实现会从 0x34CfAC646f301356fAa8B21e94227e3583Fe3F5F 换成 0xbDd077f651EBe7f7b3cE16fe5F2b025BE2969516。',
						['E3']
					]
				],
				'zh',
				{ card: bybit }
			)
		).toContainEqual(['lines[0]', 'repeats_card']);
		expect(
			rules([['模拟显示 Safe 的余额没有变化。', ['E3']]], 'zh', {
				card: ['你要收回 0x87870B…4fA4E2 的权限。', '这次模拟里余额没有变化，没有资产转出']
			})
		).toContainEqual(['lines[0]', 'repeats_card']);
	});

	it('a claim: for a call without a reading, what it does with your assets is the line to try first', () => {
		const ctx = { mustSayFunction: true };
		expect(
			rules(
				[['模拟中它以 NothingToClaim 失败并撤销，所以很可能之前已经领取过。', ['E3']]],
				'zh',
				ctx
			)
		).toContainEqual([null, 'function_unsaid']);
		expect(
			rules([['按合约源码，claim 会把还没领取的数量支付给你的账户。', ['S1']]], 'zh', ctx).filter(
				([, r]) => r === 'function_unsaid'
			)
		).toEqual([]);
		// Aave borrow, Lido submit: borrowing, minting, staking say it too.
		for (const text of [
			'The source shows this borrows USDT for your account, and the debt is recorded as the variableDebtEthUSDT minted to you.',
			'The source shows it stakes the ETH you send and mints shares to your own account.'
		]) {
			expect(rules([[text, ['S1']]], 'en', ctx).filter(([, r]) => r === 'function_unsaid')).toEqual(
				[]
			);
		}
	});
});

describe('after the third live run (21 Nov, evening)', () => {
	const rules = (text: string, locale: 'en' | 'zh' = 'zh') =>
		review({ lines: [{ text, cites: ['E3'] }] }, ITEMS, locale).violations.map((v) => v.rule);
	it('permit2-signature zh: what a description does not explain is not a line', () => {
		expect(rules('签名里还有一个一次性编号（nonce），描述里没有说明它。')).toContain(
			'meta_display'
		);
	});
	it('send-eth zh: the simulation leaving out earlier transactions of the block is a limit, not a line', () => {
		expect(rules('模拟没算上同一区块里更早的 45 笔交易，所以结果只按当时的状态。')).toContain(
			'universal_limit'
		);
	});
	it('Venus zh: "not in the code that was read" is absence trivia', () => {
		const items = [
			...ITEMS,
			{
				id: 'F1',
				group: 'risk',
				section: 'x',
				label: 'Function not in the ABI',
				text: 'not in the ABI',
				basis: 'Inference',
				basisDetail: ''
			} as EvidenceItem
		];
		expect(
			review(
				{
					lines: [
						{ text: '这个函数不在已读到的代码里，调用可能被转给别的代码执行。', cites: ['F1'] }
					]
				},
				items,
				'zh'
			).violations.map((v) => v.rule)
		).toContain('absence_trivia');
	});
	it('safe-revoke en: "sets the allowance to zero" is the card’s revoke', () => {
		const card = ['You revoke 0x87870B…4fA4E2’s access to the Safe 0x64C08d…E12f34’s LBTC.'];
		expect(
			review(
				{
					lines: [
						{
							text: "This call sets 0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2's allowance over the Safe's LBTC to zero.",
							cites: ['E3']
						}
					]
				},
				ITEMS,
				'en',
				{ card }
			).violations.map((v) => v.rule)
		).toContain('repeats_card');
	});
});

describe('no line about a screen (permit2-signature en, third re-record)', () => {
	it('refuses what a view shows or omits, in any wording', () => {
		const rules = (text: string, locale: 'en' | 'zh' = 'en') =>
			review({ lines: [{ text, cites: ['E3'] }] }, ITEMS, locale).violations.map((v) => v.rule);
		expect(rules('The nonce is neither shown nor marked hidden.')).toContain('meta_display');
		expect(rules('The description omits the nonce.')).toContain('meta_display');
		expect(rules('这个编号没有标出来，也没被隐藏。', 'zh')).toContain('meta_display');
	});
});
