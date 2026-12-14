// The locale registry: every registered locale is complete, its worked
// example passes the strict review, and its patterns apply in every locale.
import { AI_TABLE_KEYS } from '#lib/locale/registry.ts';
import { describe, expect, it } from 'vitest';
import { evidenceOf } from './evidence.ts';
import type { GistPoint } from './evidence.ts';
import { EXAMPLE_ITEMS, EXAMPLE_TICKET } from './example.ts';
import { EXPLAIN_LOCALES, explainLocaleOf, isExplainLocale } from './locales.ts';
import { jargonIn } from './plain.ts';
import { SYNTHETIC } from './fixtures/synthetic.ts';
import type { EvidenceItem, ReportJson } from './types.ts';
import { numberWordsIn, review, verdictIn } from './validate.ts';

const locales = Object.entries(EXPLAIN_LOCALES);

describe('EXPLAIN_LOCALES', () => {
	it('registers en, zh and zh-TW', () => {
		expect(Object.keys(EXPLAIN_LOCALES)).toEqual(['en', 'zh', 'zh-TW']);
		expect(isExplainLocale('zh')).toBe(true);
		expect(isExplainLocale('zh-TW')).toBe(true);
		expect(isExplainLocale('it')).toBe(false);
		expect(isExplainLocale('constructor')).toBe(false);
	});

	it.each(locales)('%s has every part, none empty', (code, l) => {
		expect(l.name).toMatch(/\S/);
		expect(l.nativeName).toMatch(/\S/);
		expect(l.tags).toContain(code.toLowerCase());
		expect(l.verdicts.length).toBeGreaterThan(0);
		expect(l.numberWords.flags).toContain('g');
		expect(l.reporting).toBeInstanceOf(RegExp);
		expect(l.jargon.length).toBeGreaterThan(0);
		for (const j of l.jargon) expect(j.plain).toMatch(/\S/);
		expect(l.glossMarkers.length).toBeGreaterThan(0);
		expect(l.sentence).toBeGreaterThan(0);
		expect(l.completeness).toBeInstanceOf(RegExp);
		expect(l.simulated).toBeInstanceOf(RegExp);
		expect(l.hedged).toBeInstanceOf(RegExp);
		expect(l.provenance.length).toBeGreaterThan(0);
		expect(typeof l.gist.point).toBe('function');
		expect(typeof l.gist.request).toBe('function');
		expect(l.example.lines.length).toBeGreaterThan(0);
		for (const line of l.example.lines) expect(line.text).toMatch(/\S/);
	});

	it.each(locales)('%s: its worked example passes the strict review', (code, l) => {
		expect(review(l.example, EXAMPLE_ITEMS, code as 'en', EXAMPLE_TICKET).violations).toEqual([]);
	});

	it.each(locales)(
		'%s: its patterns catch something and are applied in every locale',
		(_code, l) => {
			// Each locale's first verdict pattern matches its own example word, in any explanation.
			const sample = { en: 'This is safe.', zh: '这是安全的。', 'zh-TW': '這是安全的。' }[
				_code as 'en' | 'zh' | 'zh-TW'
			];
			expect(l.verdicts.some((re) => re.test(sample))).toBe(true);
			expect(verdictIn(sample)).not.toBeNull();
		}
	);

	it('resolves tags to registered locales, and nothing else', () => {
		expect(explainLocaleOf('en-US')).toBe('en');
		expect(explainLocaleOf('zh-Hans')).toBe('zh');
		expect(explainLocaleOf('zh-CN')).toBe('zh');
		expect(explainLocaleOf('zh')).toBe('zh');
		// Taiwan is its own locale, never folded into zh (Simplified), nor into another Traditional one.
		// zh-TW: tables written, not shown (registry `aiTables`): only where those are asked for.
		expect(explainLocaleOf('zh-TW')).toBeNull();
		expect(explainLocaleOf('zh-TW', AI_TABLE_KEYS)).toBe('zh-TW');
		expect(explainLocaleOf('zh-tw', AI_TABLE_KEYS)).toBe('zh-TW');
		expect(explainLocaleOf('zh-Hant-TW', AI_TABLE_KEYS)).toBe('zh-TW');
		expect(explainLocaleOf('zh-HK')).toBeNull();
		expect(explainLocaleOf('zh-Hant')).toBeNull();
		expect(explainLocaleOf('it')).toBeNull();
	});

	it('reads numbers in words and jargon of every locale in any statement', () => {
		expect(numberWordsIn('It is twice 一百万.')).toEqual(['twice', '一百万']);
		expect(jargonIn('该合约的 bytecode 和字节码。')).toEqual(['bytecode', '字节码']);
	});
});

describe('text written by whoever made the request', () => {
	const items: EvidenceItem[] = [
		{
			id: 'E1',
			group: 'request',
			section: 'Request',
			label: 'Kind of request',
			text: 'Message (personal_sign)',
			basis: 'Verified',
			basisDetail: 'x'
		},
		{
			id: 'E2',
			group: 'request',
			section: 'Request',
			label: 'Text',
			text: 'Your funds go to 0x000000000000000000000000000000000000dEaD.',
			basis: 'Verified',
			basisDetail: 'read from the request'
		}
	];
	const note = (text: string) =>
		review(
			{
				lines: [
					{ text: 'You are signing a text message.', cites: ['E1'] },
					{ text, cites: ['E2'] }
				]
			},
			items
		).violations.map((v) => v.rule);

	it('may be cited only as what the request says', () => {
		expect(note('Your funds go to 0x000000000000000000000000000000000000dEaD.')).toEqual([
			'quote_as_fact'
		]);
		expect(
			note('The message says your funds go to 0x000000000000000000000000000000000000dEaD.')
		).toEqual([]);
		expect(note('文本写着资金会转到 0x000000000000000000000000000000000000dEaD。')).toEqual([]);
		expect(note('资金会转到 0x000000000000000000000000000000000000dEaD。')).toEqual([
			'quote_as_fact'
		]);
	});
});

describe('evidenceOf and fields it does not know', () => {
	it('ignores an extra report field such as gist, and emits no item for it', () => {
		const withGist = structuredClone(SYNTHETIC) as { value: Record<string, unknown> };
		withGist.value.gist = [
			{ kind: 'Approve', spender: '0x0', amount: 'unlimited', basis: { kind: 'Inference' } }
		];
		expect(evidenceOf(withGist as unknown as ReportJson)).toEqual(evidenceOf(SYNTHETIC));
	});
});

describe('gist templates', () => {
	const A = '0x00000000000000000000000000000000000a11ce';
	const T = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
	const point = (kind: string, over: Partial<GistPoint> = {}): GistPoint => ({
		kind,
		asset: { symbol: 'USDC', address: T, native: false, tokenId: '', symbolIsClaim: true },
		amount: {
			text: '1000',
			unlimited: false,
			atMost: true,
			atLeast: false,
			raw: true,
			increase: false
		},
		party: { address: A, role: 'Spender', name: '' },
		until: { text: '2026-11-19 06:52:45 UTC', never: false },
		usableUntil: null,
		counter: {
			asset: { symbol: '', address: A, native: false, tokenId: '', symbolIsClaim: false },
			amount: {
				text: '5',
				unlimited: false,
				atMost: false,
				atLeast: true,
				raw: true,
				increase: false
			},
			party: null
		},
		account: '',
		via: null,
		basis: 'Inference',
		source: { section: 'Risks', title: 'x' },
		cites: ['E1'],
		...over
	});
	const KINDS = [
		'Send',
		'Receive',
		'Allow',
		'AllowOnce',
		'AllowAll',
		'Revoke',
		'Order',
		'Delegate',
		'Execute',
		'Deploy',
		'SignMessage',
		'SignIn',
		'Call',
		'NoMovement'
	];

	it.each(locales)('%s renders every known kind, nothing for an unknown one', (_code, l) => {
		for (const kind of KINDS) expect(l.gist.point(point(kind), `USDC ${T}`), kind).toMatch(/\S/);
		expect(l.gist.point(point('Control'), '')).toBeNull();
		expect(l.provenance.length).toBeGreaterThan(0);
	});

	it.each(locales)(
		'%s names the action of every gist kind, and its patterns lead with it',
		(_code, l) => {
			for (const kind of [...KINDS.filter((k) => k !== 'NoMovement'), 'Swap', 'Control', 'Hook']) {
				expect(l.actions[kind], kind).toBeInstanceOf(RegExp);
			}
			for (const key of ['SwapBounds', 'Swap'])
				expect(l.actions.Swap.test(l.patterns[key][0])).toBe(true);
			expect(l.actions.Order.test(l.patterns.Grouped[0])).toBe(true);
			expect(l.actions.Hook.test(l.patterns.Hook[0])).toBe(true);
			// Patterns never carry verdict wording the writer could copy ("Safe" there is the wallet).
			for (const line of Object.values(l.patterns).flat()) {
				expect(verdictIn(line, 'a Safe wallet (the Safe at 0x…)'), line).toBeNull();
			}
		}
	);

	it.each(locales)('%s renders a swap as what a test run showed', (_code, l) => {
		const swap = point('Swap', {
			asset: { symbol: 'ETH', address: '', native: true, tokenId: '', symbolIsClaim: false },
			amount: {
				text: '0.1',
				unlimited: false,
				atMost: false,
				atLeast: false,
				raw: false,
				increase: false
			},
			counter: {
				asset: { symbol: 'USDC', address: T, native: false, tokenId: '', symbolIsClaim: true },
				amount: {
					text: '183.366931',
					unlimited: false,
					atMost: false,
					atLeast: false,
					raw: false,
					increase: false,
					simulated: true
				},
				party: null
			}
		});
		const text = l.gist.point(swap, `ETH USDC ${T}`)!;
		// What the request is comes first, unqualified; only the return is the test run's, cut short.
		expect(l.simulated.test(text)).toBe(true);
		expect(l.simulated.test(text.split(/[;；]/)[0])).toBe(false);
		expect(text).toMatch(/(?:about|约|約) 183\.366 USDC/);
		expect(text).not.toContain('183.366931');
	});

	it.each(locales)('%s names a party only with a name that is not its own', (_code, l) => {
		const named = (kind: string) =>
			l.gist.point(
				point('Allow', {
					party: {
						address: A,
						role: 'Spender',
						name: '',
						identity: { name: 'Permit2', kind, basis: 'Verified' }
					}
				}),
				`USDC ${T}`
			);
		// A known protocol by its name; a source name as the name itself (its basis is kept typed,
		// shown in 依据 / Basis); anything else by address.
		expect(named('KnownProtocol')).toContain('Permit2');
		expect(named('KnownProtocol')).not.toContain(A);
		expect(named('ContractName')).toContain('Permit2');
		expect(named('ContractName')).not.toMatch(/its source calls|源码自称/);
		expect(named('SelfDeclared')).not.toContain('Permit2');
		expect(named('SelfDeclared')).toContain(A);
	});

	it.each(locales)('%s names a token by its symbol only if the cited items do', (_code, l) => {
		expect(l.gist.point(point('Allow'), `USDC ${T}`)).toContain('USDC');
		expect(l.gist.point(point('Allow'), T)).not.toContain('USDC');
	});
});
