/**
 * Every block position Elume states, from the core's one `StatePosition`,
 * in one vocabulary: "按区块 21,895,238 中第 117 笔交易（索引 116）之前的状态；
 * 父区块 21,895,237 · 0x1a0e…" or "按区块 26,458,586 之后的状态 · 0x0f89…".
 */
import type { Position } from '../details/model.ts';
import { groupInteger } from '#lib/format/amount.ts';
import type { SimpleMessages } from '../i18n/simple/types.ts';

const num = (n: string, intl: string) => {
	try {
		return groupInteger(BigInt(n), intl);
	} catch {
		return n;
	}
};
const shortHash = (h: string) => (h.length > 18 ? `${h.slice(0, 6)}…${h.slice(-4)}` : h);

export function positionText(p: Position, sm: SimpleMessages, intl: string): string {
	const where =
		p.index !== null
			? sm.blockBefore(num(p.block, intl), p.index, num(p.parent, intl))
			: sm.block(num(p.parent, intl));
	return p.hash ? `${where} · ${shortHash(p.hash)}` : where;
}
