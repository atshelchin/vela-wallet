/**
 * 身份名称（`name.ts`）的中文：列表里协议的名字按中文的自然说法（“Uniswap 的 Universal Router v2”），
 * 链名，以及“与某链上的某协议地址相同”。只由简体中文的作者编辑。
 */
import type { NameWords } from './name.ts';

export const NAMES_ZH = {
	chains: { '1': '以太坊', '56': 'BNB 链' },
	chain: '链 {id}',
	sameAddress: '与{chain}上的 {what} 地址相同（未确认是同一合约）',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'Safe 的批量工具（{a}）'],
		[/^(.+)'s settlement$/, '{a} 的结算合约'],
		[/^(.+?)'s (.+)$/, '{a} 的 {b}']
	]
} satisfies NameWords;
