/**
 * Every reason the core can give for a missing profile datum (`GapReason`) is worded, in every
 * locale: a new reason fails here (and in the type check) instead of reaching the page raw.
 */
import { describe, expect, it } from 'vitest';
import { localDay } from '#lib/format/time.ts';
import { GAP_REASONS, GAP_REASON_WORDS, PARTY_WORDS } from './party-words.ts';

describe('gap reasons', () => {
	for (const [code, words] of Object.entries(GAP_REASON_WORDS)) {
		it(`${code}: one plain word for each reason the core sends`, () => {
			expect(Object.keys(words).sort()).toEqual([...GAP_REASONS].sort());
			for (const r of GAP_REASONS) {
				expect(words[r], r).toBeTruthy();
				expect(PARTY_WORDS[code as keyof typeof PARTY_WORDS].gapReason(r)).toContain(words[r]);
			}
		});
	}
});

describe('a pinned past block and a recording', () => {
	const age = { kind: 'DeployedDaysBefore', days: 2n, block: 100n } as const;
	it('an age on a pinned block is said before that block, not “ago” (tag and profile line)', () => {
		expect(PARTY_WORDS.zh.tag(age, { pinned: true })).toBe('该区块之前 2 天部署');
		expect(PARTY_WORDS.en.tag(age, { pinned: true })).toBe('deployed 2 days before this block');
		expect(PARTY_WORDS.zh.tag(age)).toBe('2 天前部署');
		expect(PARTY_WORDS.zh.days('2', true)).toBe('该区块之前 2 天');
		expect(PARTY_WORDS.en.days('2', true)).toBe('2 days before this block');
	});
	it('a recording’s answer is never “today”: “when recorded”, with its day where known', () => {
		const now = Math.floor(Date.now() / 1000);
		const day = localDay(now, 'en');
		expect(PARTY_WORDS.en.answered({ at: now, after: '5' }, 'en', true)).toBe(
			`answered when recorded (${day}), not at block 5`
		);
		expect(PARTY_WORDS.en.answered({ at: null, after: '5' }, 'en', true)).toBe(
			'answered when recorded, not at block 5'
		);
		expect(PARTY_WORDS.zh.answered({ at: now, after: '5' }, 'zh-CN', true)).toMatch(
			/^这是存档时（\d{4}年\d{1,2}月\d{1,2}日）查到的结果，不是区块 5 当时的状态$/
		);
		const flag = {
			kind: 'ProviderFlag',
			provider: 'GoPlus',
			flag: { kind: 'Mixer' },
			answered_at: BigInt(now),
			answered_after_block: 5n
		} as const;
		expect(PARTY_WORDS.zh.tag(flag, { recorded: true })).toMatch(
			/^GoPlus（\d{4}年\d{1,2}月\d{1,2}日存档时查到的结果）：/
		);
		expect(PARTY_WORDS.en.tag(flag, { recorded: true })).not.toContain('today');
		expect(PARTY_WORDS.en.tag(flag)).toContain('today');
	});
	it('a recorded day is the recording’s own, in the page’s zone, never the reader’s clock', () => {
		// 2026-11-21 20:25 UTC: the day in the reader's zone (UTC here, as a first server render,
		// whatever the page's language; the day before Beijing's).
		const at = Date.UTC(2026, 10, 21, 20, 25) / 1000;
		expect(PARTY_WORDS.en.answered({ at, after: '7' }, 'en', true)).toBe(
			'answered when recorded (Nov 21, 2026), not at block 7'
		);
		expect(PARTY_WORDS.zh.answered({ at, after: '7' }, 'zh-CN', true)).toBe(
			'这是存档时（2026年11月21日）查到的结果，不是区块 7 当时的状态'
		);
		// Not a recording, a past day: its date, in the zone; never "today".
		expect(PARTY_WORDS.en.answered({ at, after: '7' }, 'en', false)).toBe(
			'answered on Nov 21, 2026, not at block 7'
		);
	});
	it('the creation’s two sources: said as defining it differently', () => {
		expect(PARTY_WORDS.zh.label.differences).toBe('两个来源的定义不同');
		expect(PARTY_WORDS.en.label.differences).toBe('The two sources define it differently');
	});
});
