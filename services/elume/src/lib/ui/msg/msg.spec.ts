/**
 * Core round 24: every message id the core emits has the shell's en and zh templates, each naming
 * exactly the slots of the core's English template (`MSG_TABLE`, generated from the core), and
 * every word of its closed sets has both locales' words.
 */
import { describe, expect, it } from 'vitest';
import { MSG_TABLE, MSG_WORDS } from '#lib/core/generated/titles/msg-table.ts';
import { EN } from './en.ts';
import { ZH } from './zh.ts';
import { WORDS } from './words.ts';
import { maxOf, msgText, pieces, slotNames, scaled } from './render.ts';
import type { Msg } from './types.ts';

const sorted = (xs: readonly string[]) => [...xs].sort();

describe('the shell’s templates and the core’s', () => {
	it('cover the same ids', () => {
		expect(sorted(Object.keys(EN))).toEqual(sorted(Object.keys(MSG_TABLE)));
		expect(sorted(Object.keys(ZH))).toEqual(sorted(Object.keys(MSG_TABLE)));
	});
	for (const [id, entry] of Object.entries(MSG_TABLE))
		it(`${id}: en and zh name the core template's slots`, () => {
			const core = sorted(entry.slots);
			expect(sorted(slotNames(EN[id as keyof typeof EN])), 'en').toEqual(core);
			expect(sorted(slotNames(ZH[id as keyof typeof ZH])), 'zh').toEqual(core);
			// The core's template parses the same way here (its slots as it lists them).
			expect(sorted(slotNames(entry.template))).toEqual(core);
		});
	it('every word has both locales', () => {
		for (const code of ['en', 'zh'] as const)
			expect(sorted(Object.keys(WORDS[code])), code).toEqual(sorted(Object.keys(MSG_WORDS)));
	});
	it('a Chinese template has no own English sentence and an English one no Chinese', () => {
		for (const [id, t] of Object.entries(ZH)) {
			const own = pieces(t)
				.map((p) => ('text' in p ? p.text : ' '))
				.join('')
				.replace(/`[^`]*`/g, ' ');
			expect(/(?:\b[A-Za-z][a-z'’-]*\b[ ,;:]+){3,}\b[A-Za-z][a-z'’-]*\b/.test(own), id).toBe(false);
		}
		for (const [id, t] of Object.entries(EN))
			expect(/[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/.test(t), id).toBe(false);
	});
});

describe('rendering', () => {
	it('braces and slots', () => {
		expect(pieces('a {x} {{b}}')).toEqual([{ text: 'a ' }, { slot: 'x' }, { text: ' {b}' }]);
		expect(scaled('5009013824', 6)).toBe('5009.013824');
		expect(scaled('50000000', 6)).toBe('50');
		expect(scaled('1', 18)).toBe('0.000000000000000001');
	});
	it('a word slot meets the template with the CJK–Latin space, and none between Chinese', () => {
		const word = (kind: string): Msg =>
			({
				id: { kind: 'RunStoppedInNamedBuiltin' },
				slots: [
					{
						name: 'address',
						value: { kind: 'Address', address: '0x1800000000000000000000000000000000000001' }
					},
					{ name: 'builtin', value: { kind: 'Word', word: { kind } } }
				]
			}) as Msg;
		expect(msgText(word('BuiltinArcNativeCoin'), 'zh', 'zh-CN')).toContain(
			'它在这个网络上是 Arc 的一个'
		);
		expect(msgText(word('BuiltinB20Token'), 'zh', 'zh-CN')).toContain(
			'它在这个网络上是一个 B20 代币'
		);
	});
	it('a message with no slots', () => {
		const m: Msg = { id: { kind: 'MethodNotStated' }, slots: [] };
		expect(msgText(m, 'zh', 'zh-CN')).toBe(ZH.MethodNotStated);
		expect(msgText(m, 'en', 'en')).toBe(EN.MethodNotStated);
	});
	it('slots by type, in Chinese with its spacing, a quote isolated in its marks', () => {
		const m: Msg = {
			id: { kind: 'ListNotLoaded' },
			slots: [
				{
					name: 'title',
					value: { kind: 'Quote', text: 'Uniswap Labs Default', by: { kind: 'List' } }
				},
				{
					name: 'why',
					value: {
						kind: 'Nested',
						msg: {
							id: { kind: 'ListFileHttp' },
							slots: [
								{ name: 'file', value: { kind: 'Ident', ident: 'tokens.uniswap.org/x' } },
								{ name: 'status', value: { kind: 'Count', n: '404' } }
							]
						}
					}
				}
			]
		};
		expect(msgText(m, 'zh', 'zh-CN')).toBe(
			'没有核对：“Uniswap Labs Default”没能加载（tokens.uniswap.org/x：HTTP 404）'
		);
		expect(msgText(m, 'en', 'en')).toBe(
			'not checked: “Uniswap Labs Default” could not be loaded (tokens.uniswap.org/x: HTTP 404)'
		);
		const a: Msg = {
			id: { kind: 'SetsAllowance' },
			slots: [
				{
					name: 'spender',
					value: { kind: 'Address', address: '0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881' }
				},
				{
					name: 'contract',
					value: { kind: 'Address', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' }
				},
				{
					name: 'amount',
					value: {
						kind: 'Nested',
						msg: {
							id: { kind: 'RawUnitsUnlimitedInEffect' },
							slots: [{ name: 'n', value: { kind: 'Big', digits: (2n ** 256n - 1n).toString() } }]
						}
					}
				}
			]
		};
		expect(msgText(a, 'zh', 'zh-CN')).toBe(
			'把 0x9Eb5F8…4e8881 对发送方在 0xA0b869…06eB48 上的代币的授权额度设为 2^256 − 1，实际上无上限（2^128 个原始单位或更多）：此后它可以随时转走这些代币，直到额度用完或被收回。'
		);
		expect(maxOf('340282366920938463463374607431768211455')).toBe('2^128 − 1');
		expect(maxOf('340282366920938463463374607431768211454')).toBeNull();
	});
});
