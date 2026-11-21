// Plain-language rules (style) and the faithfulness rules that came with them:
// short addresses and token symbols.
import { describe, expect, it } from 'vitest';
import { EXPLAIN_LOCALES } from './locales.ts';
import { PLAIN, addressCount, jargonIn, sentenceLength, sentences, styleOf } from './plain.ts';
import type { EvidenceItem } from './types.ts';
import { examineStatement, review } from './validate.ts';

const A = '0x00000000000000000000000000000000000a11ce';
const TOKEN = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const OTHER = '0xa0b8000000000000000000000000000000004444';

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
const ITEMS = [
	item('E1', {
		group: 'risk',
		label: 'Grants an unlimited Permit2 allowance',
		text: `Lets ${A} move USDC (${TOKEN}) without limit.`,
		basis: 'Inference',
		basisDetail: ''
	}),
	item('E2', { label: 'Spender', text: A }),
	item('E3', { label: 'Tokens', text: `${TOKEN} and ${OTHER}` })
];
/** The rules a second line breaks, after a first line that breaks none. */
const rules = (text: string, cites = ['E1']) =>
	review(
		{
			lines: [
				{ text: `You allow ${A} to move a token.`, cites: ['E1'] },
				{ text, cites }
			]
		},
		ITEMS
	).violations.map((v) => v.rule);

describe('sentence length', () => {
	it('counts words in English, CJK characters plus other words in Chinese', () => {
		expect(sentenceLength('You give the spender a permission.', 'en')).toBe(6);
		expect(sentenceLength(`你在给 ${A} 无限动用你 USDC 的权限。`, 'zh')).toBe(13);
	});

	it('wants one short sentence per line: about the locale length, a little over allowed', () => {
		const over = (n: number) => Math.ceil(n * PLAIN.slack) + 1;
		expect(styleOf('word '.repeat(over(EXPLAIN_LOCALES.en.sentence)), false, 'en')[0].rule).toBe(
			'plain_length'
		);
		expect(styleOf('字'.repeat(over(EXPLAIN_LOCALES.zh.sentence)), false, 'zh')[0].rule).toBe(
			'plain_length'
		);
		expect(styleOf('word '.repeat(EXPLAIN_LOCALES.en.sentence + 1), false, 'en')).toEqual([]);
		expect(styleOf('字'.repeat(EXPLAIN_LOCALES.zh.sentence + 2), false, 'zh')).toEqual([]);
		expect(sentences('It sets a permission. It also moves funds.')).toBe(2);
		expect(sentences('你在授权；对方以后可以转走。')).toBe(1);
		expect(sentences('现在不会转走钱。对方以后可以转。')).toBe(2);
		expect(styleOf('It sets a permission. It also moves funds.', false)[0].rule).toBe(
			'plain_length'
		);
	});
});

describe('style rules', () => {
	it('keeps mechanics out of the first line, and too many addresses and raw numbers out of any', () => {
		expect(
			styleOf(`You are giving ${A} permission to move your USDC, with no limit.`, true)
		).toEqual([]);
		expect(
			styleOf(`You call approve(address,address,uint160,uint48) for ${A}.`, true)[0].rule
		).toBe('plain_headline');
		expect(styleOf('It calls approve(address,uint256).', false)[0].rule).toBe('plain_jargon');
		expect(styleOf('You call function 0x87517c45.', true)[0].rule).toBe('plain_headline');
		expect(styleOf(`${A}, ${TOKEN} and ${OTHER}.`, false)[0].rule).toBe('plain_addresses');
		const raw = styleOf(
			'It allows 1461501637330902918203684832716283019655932542975 units.',
			false
		);
		expect(raw[0].rule).toBe('plain_number');
		expect(raw[0].message).toContain('unlimited');
		expect(styleOf('It sells 383145916814860117 units.', false)).toEqual([]); // 18 digits
	});

	it('flags jargon unless it is explained', () => {
		expect(jargonIn('The calldata is 132 bytes and the selector is 0x87517c45.')).toEqual([
			'calldata',
			'selector'
		]);
		expect(jargonIn('The nonce (a one-time number) may already be used.')).toEqual([]);
		expect(jargonIn('Whether this one-time number (nonce) is used is unknown.')).toEqual([]);
		expect(jargonIn('授权额度为 uint256 最大值，通常被称为无限授权。')).toEqual([]);
		expect(jargonIn('该合约的字节码未被读取。')).toEqual(['字节码']);
		expect(jargonIn('Your abilities are unchanged.')).toEqual([]);
	});

	it('counts addresses full and short, once each', () => {
		expect(addressCount(`${A} and ${A.toUpperCase().replace('0X', '0x')} and ${TOKEN}`)).toBe(2);
	});

	it('is style: the strict review rejects it, and says so', () => {
		const got = review(
			{
				lines: [
					{ text: `You give ${A} a permission over ${TOKEN}.`, cites: ['E1'] },
					{ text: 'The calldata grants a permission.', cites: ['E1'] }
				]
			},
			ITEMS
		);
		expect(got.accepted).toBeNull();
		expect(got.violations.map((v) => [v.rule, v.style])).toEqual([['plain_jargon', true]]);
	});

	it('keeps evidence ids out of the text', () => {
		expect(rules('It lets the spender move your USDC (E1).')).toEqual(['cite_in_text']);
	});
});

describe('short addresses (faithfulness)', () => {
	it('refuses every short form, and names the full address where one fits', () => {
		for (const short of ['0x0000…11cE', '0x000000…11ce', '0x0000...11ce', '0x0000…0a11ce']) {
			const got = examineStatement(
				{ text: `It lets ${short} move your tokens.`, cites: ['E2'] },
				ITEMS
			).violations;
			expect(got.map((v) => v.rule)).toEqual(['short_address']);
			expect(got[0].message).toContain(A);
		}
		expect(rules('It lets 0x9999…9999 move your tokens.', ['E2'])).toEqual(['short_address']);
	});
});

describe('token symbols (faithfulness)', () => {
	it('allows a symbol the cited items contain, refuses one they do not', () => {
		expect(rules('It lets the spender move your USDC.', ['E1'])).toEqual([]);
		expect(rules('It lets the spender move your USDC.', ['E2'])).toContain('unknown_symbol');
		expect(rules('It lets the spender move your WETH.', ['E1'])).toContain('unknown_symbol');
		expect(rules('It uses an approve of an EOA (an ordinary account) for USDC.', ['E1'])).toEqual(
			[]
		);
	});
});

describe('technical provenance (style)', () => {
	const prov = (text: string, citesRisk = false) =>
		styleOf(text, false, 'en', { citesRisk }).map((p) => p.rule);
	it('keeps compiler versions, files, decoding, byte counts, gas and ABI sources out', () => {
		for (const text of [
			'Sourcify says it was built with compiler 0.8.17+commit.8df45f5f.',
			'Its source is src/Permit2.sol.',
			'The arguments are decoded with the source channel description.',
			'The call carries 132 bytes.',
			'The test run used 47614 gas.',
			'Sourcify 称其编译器为 0.8.17。',
			'按渠道的说明解码。',
			'这个函数是按来源渠道的合约函数说明认出来的。'
		]) {
			expect(prov(text)).toContain('plain_provenance');
		}
		expect(prov('It lets the spender move your tokens.')).toEqual([]);
	});

	it('allows it where a cited risk or unknown makes it the point', () => {
		expect(prov('The call carries 29 bytes of extra data after the arguments.', true)).toEqual([]);
	});
});

describe('three parties in one sentence', () => {
	const B = '0x2222222222222222222222222222222222222222';
	const C = '0x3333333333333333333333333333333333333333';
	it('allows 3 addresses only when one cited item names all three', () => {
		const items = [
			...ITEMS,
			item('E4', {
				group: 'app-data',
				label: 'Hook before the trades: Grants a permit',
				text: `${A} permits ${B} to move tokens of ${C}`
			}),
			item('E5', { label: 'Others', text: `${B} and ${C}` })
		];
		const one = (cites: string[]) =>
			examineStatement(
				{ text: `A hook lets ${A} have ${B} move the tokens of ${C}.`, cites },
				items
			).violations.map((v) => v.rule);
		expect(one(['E4'])).toEqual([]);
		expect(one(['E2', 'E5'])).toEqual(['plain_addresses']);
	});
});
