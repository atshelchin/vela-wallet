/**
 * 身份名稱（`name.ts`）的繁體中文（香港）：已收錄協議的名稱按中文的自然說法（「Uniswap 的 Universal Router v2」），
 * 鏈名，以及「與某條鏈上的某協議地址相同」。只由香港繁體中文的作者編輯。
 */
import type { NameWords } from './name.ts';

export const NAMES_ZH_HK = {
	chains: { '1': '以太坊', '56': 'BNB 鏈' },
	chain: '鏈{id}',
	sameAddress: '與{chain}上的{what}地址相同（未確認是同一個合約）',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'Safe 的批量調用工具（{a}）'],
		[/^(.+)'s settlement$/, '{a}的結算合約'],
		[/^(.+?)'s (.+)$/, '{a}的{b}']
	]
} satisfies NameWords;
