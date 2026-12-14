/**
 * Every static title and section heading the core can emit (its generated
 * CORE_TITLES) has an entry in every served locale's table; dynamic patterns
 * that have one fill in the core's values untouched.
 */
import { describe, expect, it } from 'vitest';
import { CORE_TITLES } from '#lib/core/generated/titles/core-titles.ts';
import { coreTitle, TITLE_TABLES } from './index.ts';
import { CORE_LANGUAGE, LANG_KEYS } from '#lib/locale/registry.ts';
import { msgText } from '#lib/ui/msg/render.ts';
import type { Msg } from '#lib/ui/msg/types.ts';

describe('core titles', () => {
	const needed = CORE_TITLES.filter((t) => t.kind !== 'label' && !t.dynamic).map((t) => t.text);

	it('reads the core’s list', () => {
		expect(needed.length).toBeGreaterThan(100);
	});

	for (const key of LANG_KEYS.filter((k) => k !== CORE_LANGUAGE)) {
		const table = TITLE_TABLES[key];
		it(`${key}: has a title for every static title and section`, () => {
			expect(needed.filter((t) => !table[t])).toEqual([]);
		});
		// Drift: the steps show every statement's label through these tables, so every title,
		// label and section the core can emit — static or a pattern — has an entry.
		it(`${key}: has an entry for every title, label and section the core can emit`, () => {
			expect(CORE_TITLES.filter((t) => !table[t.text]).map((t) => `${t.kind}: ${t.text}`)).toEqual(
				[]
			);
		});
	}

	it('says a label in Chinese, and a contract section by its heading', () => {
		expect(coreTitle('Bytecode', 'zh', 'zh-CN')).toEqual({
			text: '字节码',
			original: false,
			lang: 'zh-CN'
		});
		expect(coreTitle('Call 2 value', 'zh', 'zh-CN').text).toBe('调用 2 的金额');
		expect(coreTitle('Called contract: 0xAbC on chain 1', 'zh', 'zh-CN').text).toBe(
			'被调用的合约：0xAbC（链 1）'
		);
		// A heading that is not a title of its own: the core's title, marked.
		expect(coreTitle('Something new: 0xAbC', 'zh', 'zh-CN').original).toBe(true);
	});

	it('every locale translates only patterns the core has, with matching placeholders', () => {
		const dynamic = new Set(CORE_TITLES.filter((t) => t.dynamic).map((t) => t.text));
		// A placeholder a locale leaves out on purpose, by pattern (none now: the raw-unit amount
		// is a message with a plural, core round 29).
		const dropped: Record<string, number[]> = {};
		for (const [key, value] of LANG_KEYS.filter((k) => k !== CORE_LANGUAGE).flatMap((k) =>
			Object.entries(TITLE_TABLES[k])
		)) {
			if (!key.includes('{}')) continue;
			expect(dynamic.has(key), key).toBe(true);
			const n = key.split('{}').length - 1;
			const used = new Set([...value.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1])));
			const want = [...Array(n).keys()].filter((i) => !dropped[key]?.includes(i));
			expect([...used].sort(), key).toEqual(want);
		}
	});

	it('fills a dynamic title with the core’s own values', () => {
		expect(coreTitle('DELEGATECALL to 0xAbC', 'zh', 'zh-CN').text).toBe('DELEGATECALL 到 0xAbC');
	});

	it('shows a title it does not know as the core’s English, marked', () => {
		expect(coreTitle('A title added tomorrow', 'zh', 'zh-CN')).toEqual({
			text: 'A title added tomorrow',
			original: true,
			lang: 'en'
		});
		expect(coreTitle('Upgradeable proxy', 'en', 'en').text).toBe('Upgradeable proxy');
	});

	it('a title whose leading value the core left empty reads in Chinese (send-eth)', () => {
		expect(coreTitle('plain transfer, by shape', 'zh', 'zh-CN')).toEqual({
			text: '普通转账（按形式判断）',
			original: false,
			lang: 'zh-CN'
		});
		// A batch call's kind is a title with its values (stage 2, part 6): its message, not a
		// pattern matched against the English.
		const kind = {
			id: { kind: 'TitleCallNIs' },
			slots: [
				{ name: 'n', value: { kind: 'Count', n: 2 } },
				{
					name: 'kind',
					value: { kind: 'Nested', msg: { id: { kind: 'TitleKindPlainTransfer' }, slots: [] } }
				}
			]
		} as unknown as Msg;
		expect(msgText(kind, 'zh', 'zh-CN')).toBe('调用 2：普通转账（按形式判断）');
		expect(msgText(kind, 'en', 'en')).toBe('Call 2: plain transfer, by shape');
	});
});
