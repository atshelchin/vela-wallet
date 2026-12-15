/**
 * The core's address-list titles (`lists/mod.rs`, English) as a Chinese reader calls them: the
 * same names /privacy uses. A list with no name here is named by its title and its kind:
 * "ScamSniffer 黑名单".
 */
const ZH: Record<string, string> = {
	'OFAC sanctions': 'OFAC 制裁名单',
	'Safe deployments': 'Safe 部署列表',
	'Uniswap deployments': 'Uniswap 部署列表'
};

export type ListKind = 'block' | 'allow' | 'token' | null;

/** A list's name in Chinese; `kind` adds 黑名单 / 白名单 / 代币列表 to a title with no name here. */
export function listNameZh(title: string, kind: ListKind = null): string {
	const named = ZH[title];
	if (named) return named;
	const word =
		kind === 'block' ? '黑名单' : kind === 'allow' ? '白名单' : kind === 'token' ? '代币列表' : '';
	return word ? `${title} ${word}` : title;
}
