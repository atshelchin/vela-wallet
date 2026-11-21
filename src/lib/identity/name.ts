/**
 * An identity's name for display. A listed protocol's address on a chain
 * its listing does not cover is the core's claim "same address as X on
 * chain N": said as such, never as X itself. In Chinese, a listed
 * protocol's name reads the natural way where one exists ("Uniswap 的
 * Universal Router v2", "Safe 的批量工具（MultiSendCallOnly 1.4.1）");
 * any other name is the core's, unchanged.
 */
//
// Shared (the explain layer uses it too): no Svelte, no i18n runtime, no
// import from `src/lib/ui`. Plain functions taking a locale code.

/** Names for the chains people meet most; any other is shown by its ID. */
export const CHAIN_NAMES: Record<string, string> = {
	'1': 'Ethereum',
	'10': 'OP Mainnet',
	'56': 'BNB Chain',
	'100': 'Gnosis',
	'137': 'Polygon',
	'324': 'zkSync Era',
	'1116': 'Core',
	'8453': 'Base',
	'42161': 'Arbitrum One',
	'43114': 'Avalanche C-Chain',
	'59144': 'Linea',
	'11155111': 'Sepolia'
};

const OFF_LIST = /^same address as (.+) on chain (\d+)$/;
const ZH_CHAIN: Record<string, string> = { '1': '以太坊主网' };

/** A listed protocol's name in Chinese, where it has a natural form. */
export function zhProtocol(name: string): string {
	let m = /^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/.exec(name);
	if (m) return `Safe 的批量工具（${m[1]}）`;
	m = /^(.+)'s settlement$/.exec(name);
	if (m) return `${m[1]} 的结算合约`;
	m = /^(.+?)'s (.+)$/.exec(name);
	if (m) return `${m[1]} 的 ${m[2]}`;
	return name;
}

/**
 * `name` (the core's) for display in locale `code` ("en", "zh"); `kind` is the
 * identity's kind (a listed protocol's name reads the natural way in Chinese).
 */
export function displayName(name: string, code: string, kind?: string | null): string {
	const m = OFF_LIST.exec(name);
	if (m) {
		const [, what, id] = m;
		const shown = code === 'zh' ? zhProtocol(what) : what;
		if (code === 'zh') {
			const chain = ZH_CHAIN[id] ?? CHAIN_NAMES[id] ?? `链 ${id}`;
			return `与${chain}上的 ${shown} 地址相同（未确认是同一合约）`;
		}
		const chain = CHAIN_NAMES[id] ?? `chain ${id}`;
		return `same address as ${shown} on ${chain} (not confirmed to be the same contract)`;
	}
	return code === 'zh' && kind === 'KnownProtocol' ? zhProtocol(name) : name;
}
