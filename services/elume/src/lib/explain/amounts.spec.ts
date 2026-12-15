// Amounts in a line against the amounts its cited items state.
import { describe, expect, it } from 'vitest';
import {
	amountProblems,
	amountsIn,
	approxProblems,
	comparisonProblems,
	isTruncation,
	marksAssumedUnit
} from './amounts.ts';
import type { EvidenceItem } from './types.ts';

const item = (id: string, over: Partial<EvidenceItem>): EvidenceItem => ({
	id,
	group: 'inference',
	section: 'Simulation',
	label: '',
	text: '',
	basis: 'Inference',
	basisDetail: '',
	...over
});
const LEAST = item('E1', {
	label: 'Heuristic: Accepts less than this run returned',
	text: "The call's toAmount accepts as little as 0.000001 USDC, if it is in the received token's units; this run returned 183.366931 USDC."
});
const RUN = item('E2', {
	label: 'Balance change: USDC (0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48)',
	text: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 (the signer): +183.366931',
	basis: 'Simulated'
});
const QUOTE = item('E3', {
	section: 'Called contract: 0x6a00 on chain 1',
	label: "Quoted in the call, if quotedAmount is in the received token's units",
	text: "244.336477 USDC (244336477 raw units; decimals 6 as the token's contract answers)"
});

describe('amountsIn', () => {
	it('reads numbers with the symbol after them, never inside addresses or names', () => {
		expect(
			amountsIn('0.000001 USDC to 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2 via AugustusV6').map(
				(a) => [a.value, a.unit]
			)
		).toEqual([['0.000001', 'USDC']]);
	});
});

describe('approximations', () => {
	it('allow a cut of a cited value, at least three significant digits, never rounded up', () => {
		expect(isTruncation('183', '183.366931')).toBe(true);
		expect(isTruncation('183.36', '183.366931')).toBe(true);
		expect(isTruncation('183.37', '183.366931')).toBe(false);
		expect(isTruncation('18', '183.366931')).toBe(false);
		expect(isTruncation('244.34', '244.336477')).toBe(false);
		expect(isTruncation('0.000001', '0.0000012')).toBe(false); // one significant digit
		expect(approxProblems('能换到约 183 USDC', [RUN]).problems).toEqual([]);
		expect(approxProblems('about 183.36 USDC', [LEAST]).problems).toEqual([]);
		expect(approxProblems('报价约 244.34 USDC', [QUOTE]).problems.map((p) => p.rule)).toEqual([
			'approx_unfounded'
		]);
	});

	it('allow "about" before an amount a test run gave, not before an exact bound', () => {
		expect(approxProblems('about 183.366931 USDC', [RUN]).problems).toEqual([]);
		expect(approxProblems('183.366931 USDC 左右', [RUN]).problems).toEqual([]);
		expect(approxProblems('about 183.366931 USDC', [LEAST], ['183.366931']).problems).toEqual([]);
		expect(approxProblems('约 0.000001 USDC', [LEAST]).problems.map((p) => p.rule)).toEqual([
			'approx_unfounded'
		]);
	});
});

describe('comparisons', () => {
	it('hold in the direction said, between cited amounts in the same unit', () => {
		expect(comparisonProblems('最低数量是 0.000001 USDC，低于模拟所得。', [LEAST])).toEqual([]);
		expect(
			comparisonProblems('最低数量是 0.000001 USDC，高于模拟所得。', [LEAST]).map((p) => p.rule)
		).toEqual(['comparison_wrong']);
		expect(
			comparisonProblems('In a test run it returned about 183 USDC, less than the quote.', [
				RUN,
				QUOTE
			])
		).toEqual([]);
		expect(
			comparisonProblems('The quote, 244.336477 USDC, is lower than the 183.366931 USDC run.', [
				RUN,
				QUOTE
			]).map((p) => p.rule)
		).toEqual(['comparison_wrong']);
	});

	it('say "far" / "远" only at ten times or more', () => {
		expect(comparisonProblems('最低数量是 0.000001 USDC，远低于模拟所得。', [LEAST])).toEqual([]);
		expect(
			comparisonProblems('About 183 USDC, far below the quote.', [RUN, QUOTE]).map((p) => p.rule)
		).toEqual(['comparison_wrong']);
		expect(comparisonProblems('About 183 USDC, below the quote.', [RUN, QUOTE])).toEqual([]);
	});

	it('refuse a comparison that cannot be checked', () => {
		expect(comparisonProblems('最低接受数量远低于模拟所得。', [LEAST]).map((p) => p.rule)).toEqual([
			'comparison_unchecked'
		]);
		// The other amount is not cited: nothing to compare with.
		expect(
			comparisonProblems('It returned about 183 USDC, less than the quote.', [RUN]).map(
				(p) => p.rule
			)
		).toEqual(['comparison_unchecked']);
		// "看不到" is not a comparison.
		expect(comparisonProblems('从请求里看不到它签的是什么。', [LEAST])).toEqual([]);
	});

	it('take a comparison with an identifier in the cited source as the contract condition', () => {
		const SRC = item('S1', {
			group: 'source',
			label: 'Source: uniswapV3SwapTo',
			text: 'require(returnAmount >= minReturn, "Min return not reached");'
		});
		const line =
			'The source raises "Min return not reached" when the amount received is below minReturn.';
		expect(comparisonProblems(line, [SRC])).toEqual([]);
		expect(comparisonProblems('源码在收到的数量低于 `minReturn` 时报错。', [SRC])).toEqual([]);
		expect(
			comparisonProblems(
				'The source raises "Min return not reached" when you would get less than the minimum you set (`minReturn`).',
				[SRC]
			)
		).toEqual([]);
		// The identifier must be in a cited source item.
		expect(comparisonProblems(line, [LEAST]).map((p) => p.rule)).toEqual(['comparison_unchecked']);
		// A plain word is not an identifier.
		expect(
			comparisonProblems('The amount received is below the minimum.', [SRC]).map((p) => p.rule)
		).toEqual(['comparison_unchecked']);
	});
});

describe('assumed units', () => {
	it.each([
		'0.000001 USDC (if in USDC units)',
		"0.000001 USDC, if it is in the received token's units",
		'0.000001 USDC（若以 USDC 计）',
		'如果以 USDC 计，最低是 0.000001'
	])('%j says the unit is assumed', (text) => expect(marksAssumedUnit(text)).toBe(true));
	it('a plain amount does not', () => expect(marksAssumedUnit('最低是 0.000001 USDC')).toBe(false));
});

describe('every amount bound to a cited amount of that token, in that unit (review 2)', () => {
	const ALLOWANCE = item('E1', {
		group: 'signature',
		section: 'Signed message',
		label: 'Allowance',
		text: "100 USDC (100000000 raw units; decimals 6 as the token's contract answers), at most",
		basis: 'Claim'
	});
	const OUT = item('E2', { label: 'Balance change: WETH', text: '-5', basis: 'Simulated' });
	const IN = item('E3', { label: 'Balance change: USDC', text: '+1000', basis: 'Simulated' });
	const rules = (text: string, cited = [ALLOWANCE]) =>
		amountProblems(text, cited).map((p) => p.rule);

	it.each([
		'This gives the spender permission over up to 100k USDC.',
		'This gives the spender permission over up to 5k USDC.',
		'This gives the spender permission over up to 1M USDC.',
		'This gives the spender permission over up to 1bn USDC.',
		'This gives the spender permission over up to 3 million USDC.',
		'这会授权对方最多动用 100万 USDC。',
		'这会授权对方最多动用 1亿 USDC。'
	])('refuses a magnitude word or suffix: %j', (text) =>
		expect(rules(text)).toContain('magnitude')
	);

	it('refuses the raw number with the symbol, and a raw number not said to be raw', () => {
		expect(rules('It allows up to 100000000 USDC.')).toContain('amount_unbound');
		expect(rules('这会授权对方最多动用 100000000 USDC。')).toContain('amount_unbound');
		expect(rules('It allows up to 100000000 of it.')).toContain('raw_unmarked');
		expect(rules('It allows up to 100000000 raw units.')).toEqual([]);
		expect(rules('It allows up to 100 USDC.')).toEqual([]);
	});

	it('refuses swapping which token leaves and which comes back', () => {
		expect(rules('In a test run you send 1000 WETH and receive 5 USDC.', [OUT, IN])).toEqual([
			'amount_unbound',
			'amount_unbound'
		]);
		expect(rules('In a test run you send 5 WETH and receive 1000 USDC.', [OUT, IN])).toEqual([]);
		const SAME_OUT = item('E4', {
			label: 'Balance change: USDC',
			text: '-1000',
			basis: 'Simulated'
		});
		expect(rules('In a test run you receive 1000 USDC.', [SAME_OUT])).toEqual(['amount_direction']);
		expect(rules('模拟显示你收到 1000 USDC。', [SAME_OUT])).toEqual(['amount_direction']);
	});

	it('keeps bounds and refuses what the items do not say', () => {
		expect(rules('It allows 100 USDC.')).toEqual(['bound_dropped']);
		expect(rules('它允许对方动用 100 USDC。')).toEqual(['bound_dropped']);
		expect(rules('它允许对方最多动用 100 USDC。')).toEqual([]);
		expect(rules('It allows up to 100 USDC, forever.')).toContain('forever');
		expect(rules('它可以最多动用 100 USDC，永久有效。')).toContain('forever');
		expect(rules('It allows up to 100 USDC until never.')).toContain('forever');
		expect(rules('It allows an unlimited amount of USDC.')).toEqual(['unlimited_unfounded']);
		expect(rules('It allows up to 100 USDC, with no expiry.')).toEqual(['expiry_unfounded']);
		expect(rules('It lets the spender take all your USDC.')).toEqual(['all_unfounded']);
		const UNLIMITED = item('E5', {
			label: 'Grants an allowance',
			text: 'may then move an unlimited amount (the largest uint160), until never (the largest uint48)'
		});
		expect(rules('It allows an unlimited amount, with no expiry.', [UNLIMITED])).toEqual([]);
	});
});
