/**
 * 简体中文：助词不随前一个词变化，槽位后面什么都可以接。
 */
import type { LocaleRules } from './types.ts';

export const RULES_ZH_CN: LocaleRules = {
	suffixAfterSlot: null,
	prefixBeforeSlot: null,
	verdicts: [/是安全的|很安全|可以放心|放心签|没有风险|无风险|是骗局|是诈骗|不要签|千万别|务必/],
	disclaimers: [/(?:并)?不(?:表示|等于|代表|意味着)[^。]*/g]
};
