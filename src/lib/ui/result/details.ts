/**
 * A statement's detail in the reader's language (core round 21): where the core types it
 * (`StatementRef.typed`, `Fact.typed`, `Finding.typed`: a `StatementDetail`), from its values;
 * where its detail is fixed text, by its title (`FIXED_DETAILS`, matched on the core's exact
 * English, so a changed sentence shows as the core's again, never a stale translation).
 */
import type { StatementDetail } from '#lib/core/generated/inspect/inspect.ts';
import { unhandled, wordOf } from '#lib/brief/never.ts';
import { readable } from '#lib/format/amount.ts';
import { shortAddress } from '#lib/format/address.ts';
import { localTime } from '#lib/format/time.ts';

export type { StatementDetail };

const addr = (a: string) => (/^0x[0-9a-fA-F]{40}$/.test(a) ? shortAddress(a) : a);
const num = (n: unknown, intl: string) => readable(String(n), intl).full;
const time = (unix: unknown, intl: string) => {
	const n = Number(unix);
	return Number.isFinite(n) ? localTime(n, intl) : String(unix);
};

type RefusalKind = Extract<StatementDetail, { kind: 'EarlierInBlock' }>['refusals'][number]['kind'];
const refusalWord = (k: RefusalKind, zh: boolean) =>
	wordOf<RefusalKind['kind'], string>(k.kind, {
		UsageLimit: zh ? '已达用量上限' : 'usage limit reached',
		MethodNotOffered: zh ? '不提供这个方法' : 'does not offer the method',
		StatePruned: zh ? '状态已被裁剪' : 'state pruned',
		AnswerTooLarge: zh ? '应答过大' : 'answer too large',
		Timeout: zh ? '超时' : 'timed out',
		Other: zh ? '拒绝了请求' : 'refused'
	}) ?? k.kind;

/**
 * What a typed detail shows only on asking: the providers' own messages, each attributed to its
 * endpoint and quoted — third parties' text, never Elume's sentence.
 */
export function detailMore(d: StatementDetail, code: string): string[] {
	if (d.kind !== 'EarlierInBlock') return [];
	return (d.refusals ?? []).map((r) =>
		code === 'zh'
			? `${r.endpoint} 返回（原文）：“${r.message}”`
			: `${r.endpoint} answered (verbatim): “${r.message}”`
	);
}

/** A typed detail, worded: every variant in every locale (a new one is a type error). */
export function detailText(d: StatementDetail, code: string, intl: string): string {
	const zh = code === 'zh';
	const list = (xs: readonly string[]) => xs.map(addr).join(zh ? '、' : ', ');
	switch (d.kind) {
		case 'SignInUriHost':
			return zh
				? `消息写的网站是 ${d.domain}，它的 URI ${d.uri} 却在 ${d.uri_host} 上：签进去的会话属于 ${d.uri_host}，不是 ${d.domain}。`
				: `The message names ${d.domain} as the site, and its URI ${d.uri} is on ${d.uri_host}: the session it signs into is ${d.uri_host}’s, not ${d.domain}’s.`;
		case 'SignInResourceHosts':
			return zh
				? `除了它的域名 ${d.domain}，消息还授予 ${list(d.hosts)} 上的资源。`
				: `Besides its domain ${d.domain}, the message grants resources on ${list(d.hosts)}.`;
		case 'SignInNoExpiry':
			return zh
				? '消息没有写过期时间（Expiration Time）：签进去的会话没有写明何时结束。'
				: 'The message states no Expiration Time: the session it signs into has no end it states.';
		case 'SignInLongExpiry': {
			const a = d.issued_unix != null ? time(d.issued_unix, intl) : d.issued_at;
			const b = d.expires_unix != null ? time(d.expires_unix, intl) : d.expires_at;
			return zh
				? `签发于 ${a}，到期于 ${b}：签进去的会话持续一年或更久。`
				: `Issued at ${a}, it expires at ${b}: the session it signs into lasts a year or more.`;
		}
		case 'TypedDataOtherChain':
			return zh
				? `请求随结构化数据给出的是链 ${d.request_chain}，它的域写的是链 ${d.domain_chain}：签名在链 ${d.domain_chain} 上核对，与钱包在哪条链无关。`
				: `The request states chain ${d.request_chain} beside the typed data; its domain names chain ${d.domain_chain}. The signature is checked on chain ${d.domain_chain}, whatever chain the wallet is on.`;
		case 'PastDeadline':
			return zh
				? `${d.token ? `代币 ${addr(d.token)} 的` : ''}到期时间 ${time(d.deadline_unix, intl)} 早于区块 ${num(d.block, intl)} 的时间（${time(d.block_unix, intl)}）。`
				: `${d.token ? `For the token ${addr(d.token)}, the` : 'The'} time ${time(d.deadline_unix, intl)} is before block ${num(d.block, intl)}’s (${time(d.block_unix, intl)}).`;
		case 'DelegatecallTargets':
			return zh
				? `批量以 DELEGATECALL 调用 ${list(d.targets)}：那段代码以 Safe 自身的身份运行，能动它的存储和资产。`
				: `The batch DELEGATECALLs ${list(d.targets)}: that code runs as the Safe itself, with control of its storage and assets.`;
		case 'InitCode':
			return zh
				? `创建合约的初始化代码，共 ${num(d.bytes, intl)} 字节。`
				: `The contract creation’s init code, ${num(d.bytes, intl)} bytes.`;
		case 'NoDatabaseNameFits':
			return zh
				? `签名库里有 ${num(d.candidates, intl)} 个 ${d.selector} 的名字，但没有一个的参数与调用数据的长度对得上：函数没有被识别。`
				: `The signature database has ${num(d.candidates, intl)} ${d.candidates === 1 ? 'name' : 'names'} for ${d.selector}, but none whose arguments fit the calldata’s length: the function is not identified.`;
		case 'ZoneWithoutCode':
			return zh
				? `订单的 zone ${addr(d.zone)} 在区块 ${num(d.block, intl)} 上没有代码。`
				: `The order’s zone ${addr(d.zone)} has no code at block ${num(d.block, intl)}.`;
		case 'AllowanceAtBlock':
			return zh
				? `区块 ${num(d.block, intl)} 时，${addr(d.spender)} 对代币 ${addr(d.token)} 的额度是原始单位 ${num(d.amount_raw, intl)}${d.expiration_unix != null ? `，${time(d.expiration_unix, intl)} 到期` : ''}。`
				: `At block ${num(d.block, intl)}, ${addr(d.spender)}’s allowance of the token ${addr(d.token)} is ${num(d.amount_raw, intl)} raw units${d.expiration_unix != null ? `, expiring ${time(d.expiration_unix, intl)}` : ''}.`;
		case 'ProxyReadingsDisagree': {
			const when =
				wordOf(d.when.kind, {
					ChannelTodayElumeAtPinnedBlock: zh
						? '渠道的回答是今天的，Elume 读的是所选的区块。'
						: 'The channel answered today; Elume read the block asked for.',
					BothNow: zh ? '两者都是现在的读数。' : 'Both are readings of now.',
					Unknown: ''
				}) ?? '';
			const own = d.elume_implementation ? addr(d.elume_implementation) : zh ? '没有' : 'none';
			const at =
				d.elume_block != null
					? zh
						? `（区块 ${num(d.elume_block, intl)}）`
						: ` (block ${num(d.elume_block, intl)})`
					: '';
			return zh
				? `${d.channel} 说它是 ${d.channel_kind}，实现合约 ${list(d.channel_implementations)}；Elume 读到的实现合约是 ${own}${at}。${when}`
				: `${d.channel} says it is a ${d.channel_kind} with implementation ${list(d.channel_implementations)}; Elume read ${own}${at}. ${when}`.trim();
		}
		case 'EarlierInBlock': {
			// Typed refusals (core round 21d): each endpoint and what it refused, in this locale's
			// words; the provider's own message only on asking (`detailMore`).
			const refused = (d.refusals ?? [])
				.map((r) => `${r.endpoint}${zh ? '：' : ': '}${refusalWord(r.kind, zh)}`)
				.join(zh ? '；' : '; ');
			const n = num(d.transactions, intl);
			const b = num(d.block, intl);
			const what =
				d.accounts != null || d.storage_slots != null
					? zh
						? `（${num(d.accounts ?? 0, intl)} 个账户、${num(d.storage_slots ?? 0, intl)} 个存储槽）`
						: ` (${num(d.accounts ?? 0, intl)} accounts, ${num(d.storage_slots ?? 0, intl)} storage slots)`
					: '';
			return d.applied
				? zh
					? `已应用区块 ${b} 中排在它前面的 ${n} 笔交易${what}。`
					: `The ${n} transactions before it in block ${b} are applied${what}.`
				: zh
					? `没有应用区块 ${b} 中排在它前面的 ${n} 笔交易。${refused || (d.why_not ? `节点返回（原文）：“${d.why_not}”` : '')}`
					: `The ${n} transactions before it in block ${b} are not applied.${refused ? ` ${refused}` : d.why_not ? ` The nodes answered (verbatim): “${d.why_not}”` : ''}`;
		}
		// Core round 21b: a bare EIP-7702 authorization, assumed delegations, other logs, the registry.
		case 'AuthorizationAllChains':
			return zh
				? `这份授权的 chainId 是 0：它在每条链上都有效，在任何一条链上都能把账户委托给 ${addr(d.delegate)} 的代码。`
				: `This authorization’s chainId is 0: it is valid on every chain, and on any of them delegates the account to ${addr(d.delegate)}’s code.`;
		case 'AuthorizationNonce': {
			const at =
				d.block != null
					? zh
						? `（区块 ${num(d.block, intl)}）`
						: ` (block ${num(d.block, intl)})`
					: '';
			const cur = d.current != null ? num(d.current, intl) : null;
			const signed = num(d.signed, intl);
			const said =
				wordOf<typeof d.standing.kind, string>(d.standing.kind, {
					AlreadyUsed: zh
						? `这份授权签的序号是 ${signed}，账户当前的序号${at}是 ${cur}：已经用过，它不会再生效。`
						: `It is signed for nonce ${signed}; the account’s nonce${at} is ${cur}: already used, it will not take effect.`,
					UsableNow: zh
						? `这份授权签的序号是 ${signed}，与账户当前的序号${at}一致：现在由别人发送即可生效。`
						: `It is signed for nonce ${signed}, the account’s nonce${at}: it can take effect now when someone else sends it.`,
					UsableInOwnTransaction: zh
						? `这份授权签的序号是 ${signed}，比账户当前的序号${at} ${cur} 大一：在账户自己发的交易里可以生效。`
						: `It is signed for nonce ${signed}, one above the account’s nonce${at} ${cur}: it can take effect in a transaction the account sends itself.`,
					LaterNonce: zh
						? `这份授权签的序号是 ${signed}，比账户当前的序号${at} ${cur} 更靠后：要等账户用掉之前的序号才可能生效。`
						: `It is signed for nonce ${signed}, later than the account’s nonce${at} ${cur}: it can take effect only once the nonces before it are used.`,
					NotDetermined: zh
						? `这份授权签的序号是 ${signed}；账户当前的序号没能确定，所以不知道它能否生效。`
						: `It is signed for nonce ${signed}; the account’s nonce is not determined, so whether it can take effect is not known.`
				}) ?? signed;
			return said;
		}
		case 'DelegationAssumed':
			return zh
				? `按账户已委托给 ${addr(d.delegate)} 的代码来读这次请求（这是假设，不是读到的）。`
				: `The request is read as if the account ran ${addr(d.delegate)}’s code (assumed, not read).`;
		case 'OtherEvents':
			return zh
				? `有 ${num(d.logs, intl)} 条日志不是标准的代币事件；它们可能记录的内容这里没有显示。`
				: `${num(d.logs, intl)} ${d.logs === 1 ? 'log is' : 'logs are'} no standard token event; what ${d.logs === 1 ? 'it' : 'they'} may report is not shown.`;
		case 'RegistryUnread':
			return zh
				? `没能读到 ERC-7730 注册表（${d.reason}）：这里没有任何内容按描述来展示。`
				: `The ERC-7730 registry could not be read (${d.reason}): nothing here is rendered as a descriptor describes it.`;
		// Core round 21c: what the run does not model (fees, nonce, block), and a delegate probed.
		case 'RunEnvironment': {
			const header = d.own_header
				? zh
					? '区块的时间、coinbase 和随机数用的是这个区块自己的区块头'
					: 'the block’s time, coinbase and randomness are its own header’s'
				: zh
					? `区块的时间（+${num(d.time_shift_seconds ?? 0, intl)} 秒）、coinbase 和随机数取自读取状态的那个区块`
					: `the block’s time (+${num(d.time_shift_seconds ?? 0, intl)} s), coinbase and randomness are taken from the block the state was read at`;
			const rules = d.rules.charAt(0).toUpperCase() + d.rules.slice(1).toLowerCase();
			const other = d.rules_are_ethereums
				? zh
					? `（以太坊的规则；链 ${d.chain} 自己的规则可能不同）`
					: ` (Ethereum’s; chain ${d.chain}’s own may differ)`
				: '';
			return zh
				? `不收 gas 费（GASPRICE 和 BASEFEE 读作 0），真实请求还要付 gas；不检查发送方账户的序号；${header}。规则：${rules}${other}。`
				: `No gas fee is charged (GASPRICE and BASEFEE read 0), so the real request also pays for gas; the sender’s account nonce is not checked; ${header}. Rules: ${rules}${other}.`;
		}
		case 'OrdersRefused': {
			const tried = d.tried.join(zh ? '、' : ', ');
			const named =
				d.named_controllers > 0 && !d.named_controllers_tried
					? zh
						? `；委托代码里写到的 ${num(d.named_controllers, intl)} 个地址也一样`
						: `; nor for the ${num(d.named_controllers, intl)} ${d.named_controllers === 1 ? 'address' : 'addresses'} its delegate’s code names`
					: '';
			return zh
				? `被拒绝：由一个不是账户本身的地址，通过 ${tried} 要求账户转出 1 wei，账户没有照做${named}（这是探测；其他函数和调用方没有试）。`
				: `Refused: asked by an address that is not the account to send it 1 wei, through ${tried}, the account does not${named} (probed; other functions and callers are not tried).`;
		}
		case 'NoCodeAt':
			return zh
				? `地址 ${addr(d.address)} 在区块 ${num(d.block, intl)} 上没有代码（${d.role}）。`
				: `The ${d.role} ${addr(d.address)} has no code at block ${num(d.block, intl)}.`;
		default:
			return unhandled(d, '');
	}
}

/**
 * Statements whose detail is fixed text (no values of the request): in Chinese by title, only
 * when the core's English is exactly this (else the core's own sentence, marked as such).
 */
export const FIXED_DETAILS: Record<string, { en: string; zh: string }> = {
	'No verified sources': {
		en: 'No channel that answered has sources for this code, so what it does cannot be read.',
		zh: '答复的渠道都没有这段代码的源码，所以读不出它做什么。'
	},
	'What a simulation cannot promise': {
		en: 'The chain can change before the request is included (balances, prices, allowances, other transactions first), so the outcome can differ even where every number above is exact for the state it was run on.',
		zh: '请求上链之前链上状态可能变化（余额、价格、额度，或别的交易先执行），所以即使上面每个数字对运行时的状态都准确，结果仍可能不同。'
	},
	"Events are the tokens' own account": {
		en: 'Token events are what the token contracts chose to emit, and balanceOf, symbol() and decimals() are their own code too: a contract can emit or answer anything. Native-coin changes come from the simulated state itself.',
		zh: '代币事件是代币合约自己选择发出的，balanceOf、symbol() 和 decimals() 也是它们自己的代码：合约可以发出或回答任何内容。原生币的变化来自模拟出的状态本身。'
	},
	'Upgradeable proxy': {
		en: 'The code that runs is stored in the proxy, so whoever controls it can switch it to other code at any time. What follows describes it as it is now.',
		zh: '实际运行的代码记录在代理合约里，控制它的人随时可以换成别的代码。下面说的是它现在的样子。'
	},
	'Delegates the account (EIP-7702)': {
		en: 'The transaction carries EIP-7702 authorizations: each one the protocol applies sets its signer’s account code to the listed contract, which then controls everything that account holds. Whether each applies is stated with it.',
		zh: '这笔交易带有 EIP-7702 委托授权：协议应用的每一份，都会把签名人账户的代码设为所列的合约，之后由那个合约掌控这个账户的一切。每一份是否生效，在它旁边写明。'
	}
};

FIXED_DETAILS['What the signed authorization does'] = {
	en: "Signed, this tuple is a permission anyone holding it can include in an EIP-7702 transaction (type 4), sent by any account: the protocol then sets the signer's account code to the delegate's, and that code controls everything the account holds, until another authorization replaces it.",
	zh: '签了之后，这份授权就是一份许可：任何拿到它的人都可以把它放进一笔 EIP-7702 交易（类型 4），由任何账户发送；协议随后把签名人账户的代码设为委托合约的代码，那段代码掌控这个账户的一切，直到另一份授权替换它。'
};
// The same finding about a proxy's implementation ("Implementation: No verified sources").
FIXED_DETAILS['Implementation: No verified sources'] = FIXED_DETAILS['No verified sources'];

/** A statement's detail in this locale: typed, else a fixed one by title, else null (the core's). */
export function detailOf(
	title: string,
	value: string | null,
	typed: StatementDetail | null | undefined,
	code: string,
	intl: string
): string | null {
	if (typed) return detailText(typed, code, intl);
	if (code === 'en') return null;
	const fixed = FIXED_DETAILS[title];
	// The core writes "'" or "’" in its sentences: compared without that difference.
	const same = (a: string, b: string) => a.replace(/[’']/g, "'") === b.replace(/[’']/g, "'");
	return fixed && value && same(fixed.en, value) ? fixed.zh : null;
}
