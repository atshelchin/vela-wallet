/**
 * Từ tiếng Việt cho tên định danh (`name.ts`). Tên mạng và tên giao thức giữ nguyên, không dịch,
 * không phiên âm; sở hữu cách tiếng Anh “X's Y” thành “Y của X” (“Universal Router v2 của Uniswap”).
 */
import type { NameWords } from './name.ts';

export const NAMES_VI = {
	chains: {},
	chain: 'mạng có chain ID {id}',
	// “{chain}” là tên mạng hoặc “mạng có chain ID 5”, nên đứng trong ngoặc.
	sameAddress:
		'cùng địa chỉ với {what} trên một mạng khác ({chain}), nhưng chưa xác nhận là cùng một hợp đồng',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'hợp đồng gộp lệnh gọi của Safe ({a})'],
		[/^(.+)'s settlement$/, 'hợp đồng thanh toán của {a}'],
		[/^(.+?)'s (.+)$/, '{b} của {a}']
	]
} satisfies NameWords;
