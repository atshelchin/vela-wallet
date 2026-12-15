/**
 * Fixed sentences for gist points (the loop's fallback, never a model's words).
 * Each renders every flag of its point: whose assets (`account`), a hook's
 * condition (`via`), an increase, raw units, a bound (up to / at least), a
 * test run (`simulated`, a Simulated basis), a group (`count`,
 * `counterForAll`), an unnamed party, a delegate call. A point carrying
 * something a template cannot say is refused (null): never a weaker sentence.
 */
import { displayName } from '#lib/identity/name.ts';
import type { GistAmountPoint, GistAssetPoint, GistPoint } from './evidence.ts';
import { byLang, CANONICAL, type ExplainKey } from '#lib/explain/lang.ts';

const has = (names: string, symbol: string) =>
	symbol !== '' &&
	new RegExp(`(?<![A-Za-z0-9])${symbol.replace(/[^A-Za-z0-9]/g, '\\$&')}(?![A-Za-z0-9])`).test(
		names
	);

/**
 * A party's display: a known protocol's (or ENS) name as is; a contract's own
 * source name attributed to its source; otherwise its full address.
 */
export const shownParty = (
	party: GistPoint['party'],
	/** A name the contract's verified source gives: said as the name (its basis is in 依据 / Basis). */
	sourceCalls: (name: string) => string,
	unnamed: string,
	code: ExplainKey = CANONICAL
): string => {
	if (!party || (!party.address && !party.name)) return unnamed;
	const id = party.identity;
	if (id && id.basis !== 'Inconclusive' && (id.kind === 'KnownProtocol' || id.kind === 'Ens')) {
		return displayName(id.name, code, id.kind);
	}
	if (id && id.kind === 'ContractName' && id.basis !== 'Inconclusive') return sourceCalls(id.name);
	return party.address || party.name;
};

/** A decimal cut to `n` significant digits, never rounded: "177.667143" → "177.667". */
export function cut(value: string, n = 6): string {
	if (!/^\d+(?:\.\d+)?$/.test(value)) return value;
	// Whole digits are never cut (that would change the magnitude): only decimals go.
	const whole = value.split('.')[0];
	if (whole.replace(/^0+/, '').length >= n) return whole;
	let seen = 0;
	let out = '';
	let started = false;
	for (const ch of value) {
		if (ch === '.') {
			if (seen >= n) break;
			out += ch;
			continue;
		}
		if (ch !== '0') started = true;
		if (started) seen++;
		if (seen > n) {
			if (!out.includes('.')) out += '0';
			else break;
			continue;
		}
		out += ch;
	}
	return out.replace(/\.$/, '');
}
/** A date as said: the unix number in brackets is for the report. */
const when = (text: string) => text.replace(/\s*\(\d+\)\s*$/, '');
const long = (value: string) => value.replace('.', '').replace(/^0+/, '').length > 6;

/** How an amount reads: as written when short; cut and "about" when a test run gave it; else null. */
const figure = (m: GistAmountPoint, simulated: boolean, about: string): string | null => {
	const v = m.value || m.text;
	if (!/^\d+(?:\.\d+)?$/.test(v) || !long(v)) return m.text;
	return simulated ? `${about}${cut(v)}` : null;
};

/** What the template can say: an unknown operation or control kind is refused. */
const renderable = (p: GistPoint) =>
	(!p.operation || p.operation === 'Call' || p.operation === 'DelegateCall') &&
	(!p.controlKind || p.controlKind in CONTROL_EN) &&
	(!p.accountKind || p.accountKind === 'Safe') &&
	!(p.amount?.unlimited && p.amount.increase);

/** What changes hands, per ControlKind. */
const CONTROL_EN: Record<string, string> = {
	Implementation: 'its implementation (the code it runs)',
	Owner: 'its owner',
	Owners: 'its owners',
	Threshold: 'how many owners must approve',
	Module: 'a module',
	Guard: 'its guard',
	FallbackHandler: 'its fallback handler',
	Delegate: 'its delegate',
	Admin: 'its admin',
	Role: 'a role',
	Assets: 'its assets',
	Settings: 'its settings'
};
const CONTROL_ZH: Record<string, string> = {
	Implementation: '实现（运行的代码）',
	Owner: '所有者',
	Owners: '所有者名单',
	Threshold: '批准门槛',
	Module: '模块',
	Guard: '守卫',
	FallbackHandler: '回退处理器',
	Delegate: '委托对象',
	Admin: '管理员',
	Role: '角色',
	Assets: '资产',
	Settings: '设置'
};
const CONTROL_ZH_TW: Record<string, string> = {
	Implementation: '實作合約（執行的程式碼）',
	Owner: '擁有者',
	Owners: '擁有者名單',
	Threshold: '確認門檻',
	Module: '模組',
	Guard: '守衛合約',
	FallbackHandler: '後備處理器',
	Delegate: '被委託方',
	Admin: '管理員',
	Role: '角色',
	Assets: '資產',
	Settings: '設定'
};

const ranOnly = (p: GistPoint) =>
	!p.requestStated &&
	(p.basis === 'Simulated' || !!p.amount?.simulated || !!p.counter?.amount?.simulated);

export function templateEn(p: GistPoint, names: string): string | null {
	if (!renderable(p)) return null;
	const sym = (a: GistAssetPoint | null) => (a && has(names, a.symbol) ? a.symbol : '');
	const many = (p.count ?? 1) > 1;
	const token = (a: GistAssetPoint) => {
		const s = sym(a);
		if (a.native) return s || 'the native coin';
		const nft = many ? `${p.count} items of ` : a.tokenId ? `item #${a.tokenId} of ` : '';
		if (!a.address) return s ? `${nft}${s} (the name is the token's own)` : '';
		if (!s) return `${nft}the tokens at ${a.address}`;
		return a.symbolIsClaim
			? `${nft}${s} (${a.address}; the name is the token's own)`
			: `${nft}${s} (${a.address})`;
	};
	const bound = (m: GistAmountPoint) =>
		`${m.atMost ? 'up to ' : ''}${m.atLeast ? 'at least ' : ''}`;
	const qty = (m: GistAmountPoint | null, a: GistAssetPoint | null): string => {
		if (!a) return '';
		if (!m) return token(a);
		if (m.unlimited) return `an unlimited amount of ${token(a)}`;
		const more = m.increase ? ' more' : '';
		const s = sym(a);
		if (m.raw || !s) {
			return `${bound(m)}${m.text}${m.raw ? " in the token's smallest units" : ''}${more} of ${token(a)}`;
		}
		// A long amount the ticket shows is "this ETH"; one a test run gave is cut, "about".
		const f = figure(m, !!m.simulated, 'about ');
		return f === null ? `this ${s}${more}` : `${bound(m)}${f} ${s}${more}`;
	};
	const party = shownParty(p.party, (n) => n, 'an address the report does not name');
	const through = p.through?.name ? `, through ${p.through.name}` : '';
	const holder = p.accountKind === 'Safe' ? 'the Safe' : 'the account';
	const whose = p.account ? `${holder} ${p.account}'s` : 'your';
	const until = p.until
		? p.until.never
			? ', with no expiry'
			: `, until ${when(p.until.text)}`
		: '';
	const usable =
		p.usableUntil && !p.usableUntil.never ? `, usable until ${when(p.usableUntil.text)}` : '';
	// A group of amounts (alike but for the amount) is said by its total, or refused.
	if (many && p.amount && !p.asset?.tokenId && !p.total) return null;
	const a = p.asset;
	const m = many && p.total && !p.asset?.tokenId ? p.total : p.amount;
	const lead = (s: string) =>
		p.via
			? `If the order is filled, a hook ${p.via.phase === 'post' ? 'after' : 'before'} the trade ${s}`
			: s;
	let out: string | null;
	switch (p.kind) {
		case 'Allow': {
			if (!a || !m) return null;
			if (p.requestStated && m.unlimited && !p.via && !p.account) {
				out = `You are giving ${party} permission to spend your ${token(a)}; in a test run, it has no limit${p.until?.never ? ' and no expiry' : ''}.`;
				return withStanding(p, out, 'en');
			}
			const what = m.unlimited
				? `${whose} ${token(a)} with no limit`
				: `${qty(m, a)} of ${p.account ? `${holder} ${p.account}` : 'yours'}`;
			const ends = m.unlimited && p.until?.never ? ' and no expiry' : until;
			out = p.via
				? lead(`gives ${party} permission to spend ${what}${ends}.`)
				: `You are giving ${party} permission to spend ${what}${ends}.`;
			break;
		}
		case 'AllowOnce': {
			if (!a || !m) return null;
			const take = `take ${qty(m, a)} of ${p.account ? `${holder} ${p.account}` : 'yours'}, once${usable}.`;
			out = p.via ? lead(`lets ${party} ${take}`) : `You are allowing ${party} to ${take}`;
			break;
		}
		case 'AllowAll':
			if (!a) return null;
			out = `You are giving ${party} permission to move all ${whose} ${token(a)}${until}.`;
			break;
		case 'Revoke':
			if (!a) return null;
			out = `You are withdrawing the permission ${party} has over ${whose} ${token(a)}.`;
			break;
		case 'Send':
			if (!a) return null;
			out = `${p.account ? `${holder.replace('the', 'The')} ${p.account} sends` : 'You are sending'} ${qty(m, a)} to ${party}${through}.`;
			break;
		case 'Receive':
			if (!a) return null;
			out = `${p.account ? `${holder.replace('the', 'The')} ${p.account} receives` : 'You receive'} ${qty(m, a)} from ${party}.`;
			break;
		case 'Swap': {
			const c = p.counter;
			if (!a || !m || !c?.asset || !c.amount || !sym(c.asset)) return null;
			// What the request is, then what the test run returned.
			const gets = qty({ ...c.amount, simulated: true }, c.asset);
			const who = p.account
				? `${holder.replace('the', 'The')} ${p.account} is swapping`
				: 'You are swapping';
			out = `${who} ${qty({ ...m, simulated: false }, a)} for ${sym(c.asset)}${p.party ? ` through ${party}` : ''}${p.withoutRun ? '' : `; in a test run, ${p.account ? 'it gets' : 'you get'} ${gets}`}.`;
			return withStanding(p, out, 'en');
		}
		case 'Order': {
			if (!a) return null;
			const c = p.counter;
			const back =
				c?.asset && c.amount
					? ` in exchange for ${qty(c.amount, c.asset)}${p.counterForAll && many ? ' for all of them together' : ''}`
					: '';
			// An item or a group reads "your item …"; an amount reads "… of yours".
			const item = !m || many || !!a.tokenId;
			const gives = item
				? `${p.account ? `${holder} ${p.account}'s` : 'your'} ${qty(m, a)}`
				: `${qty(m, a)} of ${p.account ? `${holder} ${p.account}` : 'yours'}`;
			out = `You are signing an order that gives ${gives}${back}${until}.`;
			break;
		}
		case 'Hook':
			out = p.party ? `The order also runs a call to the contract at ${party}.` : null;
			break;
		case 'Delegate':
			out = p.party
				? `You are letting ${p.account ? `${holder} ${p.account}` : 'your account'} run the code at ${party}.`
				: null;
			break;
		case 'Execute':
			if (!p.party) return null;
			out =
				p.operation === 'DelegateCall'
					? `You are approving a call that runs the code at ${party} as ${p.account ? `${holder} ${p.account}` : 'your account'} itself.`
					: `You are approving a call from ${p.account ? `${holder} ${p.account}` : 'your account'} to ${party}${through}.`;
			break;
		case 'Control': {
			// A delegate named for the signer's own account at a contract (Venus's updateDelegate).
			if (p.controlKind === 'Delegate' && p.at && p.party) {
				const where = p.scope ? shownParty(p.scope, (n) => n, p.at) : `the contract ${p.at}`;
				const at = /^the contract/.test(where) ? where : `the contract ${where}`;
				out = `You are letting ${party} act for ${p.account ? `${holder} ${p.account}` : 'your account'} at ${at}.`;
				break;
			}
			if (!p.party || !p.account) return null;
			const what = p.controlKind ? CONTROL_EN[p.controlKind] : '';
			out = what
				? `For ${holder} ${p.account}, ${what} changes to ${party}.`
				: `Control of ${holder} ${p.account} goes to ${party}.`;
			break;
		}
		case 'Deploy':
			out = `You are creating a contract${p.party ? ` at ${party}` : ''}.`;
			break;
		case 'SignMessage':
			out = 'You are signing a message.';
			break;
		case 'SignIn':
			out = p.party ? `The message says it signs you in to ${party}.` : null;
			break;
		case 'Call':
			out = p.party ? `You are calling the contract at ${party}.` : null;
			break;
		case 'NoMovement':
			return 'In a test run of this request, none of your balances changed.';
		default:
			return null;
	}
	if (!out) return null;
	return withStanding(
		p,
		ranOnly(p) && !/^in a test run/i.test(out)
			? `In a test run, ${out.charAt(0).toLowerCase()}${out.slice(1)}`
			: out,
		'en'
	);
}

/** A signature that can no longer (or not yet) be used says so first. */
/** The fixed phrase for why something cannot take effect yet, per NotYetReason. */
const NOT_YET: Record<string, Record<ExplainKey, string>> = {
	NoApprovalToPermit2: {
		en: 'This cannot take effect yet: Permit2 has not been approved for this token.',
		zh: '这还不能生效：这个代币还没在链上授权给 Permit2。',
		'zh-TW': '這還不能生效：這個代幣尚未在鏈上授權給 Permit2。'
	},
	NoApprovalToConduit: {
		en: 'This order cannot be filled yet: the marketplace may not move these items now.',
		zh: '这张挂单还不能成交：交易市场现在还无权转走这些物品。',
		'zh-TW': '這張掛單還不能成交：交易市場目前還無權轉走這些資產。'
	},
	NotOwner: {
		en: 'This cannot take effect yet: the signer does not hold what it gives.',
		zh: '这还不能生效：签名者并不持有要给出的东西。',
		'zh-TW': '這還不能生效：簽署者並未持有要給出的資產。'
	},
	EarlierNonce: {
		en: 'This cannot take effect yet: an earlier signature must be used first.',
		zh: '这还不能生效：需要先用掉更早的那张签名。',
		'zh-TW': '這還不能生效：必須先用掉更早的那個簽名。'
	}
};

/** A request's own sentence, said as what it would have done (after a standing sentence). */
const wouldEn = (out: string) =>
	out
		.replace(/^You are giving /, 'It would give ')
		.replace(/^You are allowing /, 'It would allow ')
		.replace(/^You are signing an order that gives /, 'It would give ')
		.replace(/^You are /, 'It would be ');
const wouldZh = (out: string) =>
	out
		.replace(/^你在给 /, '它本会给 ')
		.replace(/^你在允许 /, '它本会允许 ')
		.replace(/^你在签一份订单：/, '它本是一份订单：')
		.replace(/^你在/, '它本会');
const wouldZhTW = (out: string) =>
	out.replace(/^你正在簽署一份訂單：/, '它原本是一份訂單：').replace(/^你正在/, '它原本會');

/** A signature that can no longer (or not yet) be used says so first. */
function withStanding(p: GistPoint, out: string, locale: ExplainKey): string {
	const st = p.standing;
	// Only the standings this layer has words for change the sentence; another kind
	// (a DomainMismatch, a kind the core adds later) is left to the brief that states it.
	if (!st || !['Expired', 'NonceUsed', 'NotYetEffective'].includes(st.kind)) return out;
	// The deadline as a date: the unix number in brackets is for the report.
	const at = st.at.replace(/\s*\(\d+\)\s*$/, '');
	const notYet = (st.reason && NOT_YET[st.reason]?.[locale]) || '';
	const first = byLang(locale, {
		en:
			st.kind === 'Expired'
				? `This signature has expired${at ? ` (${at})` : ''}: on the current chain state it can no longer be used.`
				: st.kind === 'NonceUsed'
					? 'This signature can no longer be used: its one-time number has already been used.'
					: notYet || `This cannot take effect yet${st.why ? `: ${st.why}` : ''}.`,
		zh:
			st.kind === 'Expired'
				? `这张签名已经过期${at ? `（${at}）` : ''}，按现在的链上状态无法再使用。`
				: st.kind === 'NonceUsed'
					? '这张签名已经无法再使用：它的一次性编号已经用过。'
					: notYet || `这还不能生效${st.why ? `：${st.why}` : ''}。`,
		'zh-TW':
			st.kind === 'Expired'
				? `這個簽名已經過期${at ? `（${at}）` : ''}，依目前的鏈上狀態已無法再使用。`
				: st.kind === 'NonceUsed'
					? '這個簽名已無法再使用：它的序號已經用過。'
					: notYet || `這還不能生效${st.why ? `：${st.why}` : ''}。`
	});
	const rest =
		st.kind === 'NotYetEffective'
			? out
			: byLang(locale, { en: wouldEn(out), zh: wouldZh(out), 'zh-TW': wouldZhTW(out) });
	return byLang(locale, {
		zh: `${first}${rest}`,
		'zh-TW': `${first}${rest}`,
		en: `${first} ${rest}`
	});
}

/** Several permissions of one kind to one party (an EIP-7702 batch): one sentence with the count. */
export function manyTemplate(points: GistPoint[], locale: ExplainKey): string | null {
	const p = points[0];
	if (points.length < 2 || !p?.party?.address) return null;
	if (!points.every((x) => x.kind === p.kind && x.party?.address === p.party?.address)) return null;
	if (!['Allow', 'AllowAll'].includes(p.kind)) return null;
	const unlimited = points.every((x) => x.amount?.unlimited);
	const never = points.every((x) => x.until?.never);
	const run = points.every((x) => x.basis === 'Simulated');
	const party = shownParty(p.party, (n) => n, p.party.address, locale);
	const n = points.length;
	return byLang(locale, {
		en: () => {
			const extent = unlimited ? `no limit${never ? ' and no expiry' : ''}` : '';
			return `You are giving ${party} permission to spend ${n} of your tokens${extent ? (run ? `; in a test run, each has ${extent}` : `, each with ${extent}`) : ''}.`;
		},
		zh: () => {
			const extent = unlimited ? `额度无限${never ? '，没有到期时间' : ''}` : '';
			return zhSpaces(
				`你在给 ${party} 动用你的 ${n} 种代币的权限${extent ? (run ? `；模拟显示每种都${extent}` : `，每种都${extent}`) : ''}。`
			);
		},
		'zh-TW': () => {
			const extent = unlimited ? `額度無上限${never ? '，也沒有到期時間' : ''}` : '';
			return zhSpaces(
				`你正在授權 ${party} 動用你的 ${n} 種代幣${extent ? (run ? `；模擬顯示每種都${extent}` : `，每種都${extent}`) : ''}。`
			);
		}
	})();
}

/** A multi-item order as a whole: "N items of M collections for X in total". */
export function orderTemplate(
	o: {
		items: number;
		collections: number;
		back: { asset: GistAssetPoint | null; amount: GistAmountPoint | null } | null;
	},
	until: GistPoint['until'],
	names: string,
	locale: ExplainKey
): string | null {
	if (o.items < 2) return null;
	const a = o.back?.asset;
	const m = o.back?.amount;
	const sym = a && has(names, a.symbol) ? a.symbol : a?.native ? a.symbol : '';
	const back = a && m && sym && !m.raw ? `${m.text} ${sym}` : '';
	const when = until && !until.never ? until.text.replace(/\s*\(\d+\)\s*$/, '') : '';
	return byLang(locale, {
		en: () => {
			const of = o.collections > 1 ? ` of ${o.collections} collections` : '';
			return `You are signing a sell order: ${o.items} items${of}${back ? ` for ${back} in total` : ''}${when ? `, until ${when}` : ''}.`;
		},
		zh: () => {
			const of = o.collections > 1 ? `${o.collections} 个合集的` : '';
			return zhSpaces(
				`你在签一张出售挂单：${of} ${o.items} 件物品${back ? `，总共换 ${back}` : ''}${when ? `，有效期至 ${when}` : ''}。`
			);
		},
		'zh-TW': () => {
			const of = o.collections > 1 ? `${o.collections} 個系列的` : '';
			return zhSpaces(
				`你正在簽署一張出售掛單：${of} ${o.items} 件資產${back ? `，總共換取 ${back}` : ''}${when ? `，有效至 ${when}` : ''}。`
			);
		}
	})();
}

export function templateZh(p: GistPoint, names: string): string | null {
	if (!renderable(p)) return null;
	const sym = (a: GistAssetPoint | null) => (a && has(names, a.symbol) ? a.symbol : '');
	const many = (p.count ?? 1) > 1;
	const token = (a: GistAssetPoint) => {
		const s = sym(a);
		if (a.native) return s || '原生币';
		const nft = many ? `${p.count} 件` : a.tokenId ? `编号 ${a.tokenId} 的` : '';
		if (!a.address) return s ? `${nft}${s}（名称为代币自称）` : '';
		if (!s) return `${nft}地址为 ${a.address} 的代币`;
		return a.symbolIsClaim
			? `${nft}${s}（${a.address}，名称为代币自称）`
			: `${nft}${s}（${a.address}）`;
	};
	const bound = (m: GistAmountPoint) => `${m.atMost ? '最多 ' : ''}${m.atLeast ? '至少 ' : ''}`;
	const qty = (m: GistAmountPoint | null, a: GistAssetPoint | null): string => {
		if (!a) return '';
		if (!m) return token(a);
		if (m.unlimited) return `无限量的${token(a)}`;
		const more = m.increase ? '（追加）' : '';
		const s = sym(a);
		if (m.raw || !s) {
			return `${bound(m)}${m.text}${m.raw ? '（按代币的最小单位计）' : ''}${more}的${token(a)}`;
		}
		const f = figure(m, !!m.simulated, '约 ');
		return f === null ? `这笔 ${s}${more}` : `${bound(m)}${f} ${s}${more}`;
	};
	const party = shownParty(p.party, (n) => n, '一个报告没有给出的地址', 'zh');
	const through = p.through?.name ? `，通过 ${p.through.name}` : '';
	const holderZh = p.accountKind === 'Safe' ? 'Safe 账户' : '账户';
	const whose = p.account ? `${holderZh} ${p.account} 的` : '你的';
	const until = p.until
		? p.until.never
			? '，没有到期时间'
			: `，有效期至 ${when(p.until.text)}`
		: '';
	const usable =
		p.usableUntil && !p.usableUntil.never ? `，可用至 ${when(p.usableUntil.text)}` : '';
	if (many && p.amount && !p.asset?.tokenId && !p.total) return null;
	const a = p.asset;
	const m = many && p.total && !p.asset?.tokenId ? p.total : p.amount;
	const lead = (s: string) =>
		p.via ? `若订单成交，成交${p.via.phase === 'post' ? '后' : '前'}的钩子会${s}` : s;
	let out: string | null;
	switch (p.kind) {
		case 'Allow': {
			if (!a || !m) return null;
			if (p.requestStated && m.unlimited && !p.via && !p.account) {
				out = zhSpaces(
					`你在给 ${party} 动用你的${token(a)}的权限；模拟显示额度无限${p.until?.never ? '，没有到期时间' : ''}。`
				);
				return withStanding(p, out, 'zh');
			}
			const ends = m.unlimited && p.until?.never ? '，没有到期时间' : until;
			const grant = m.unlimited
				? `无限动用${whose}${token(a)}的权限${ends}`
				: `动用${whose}${qty(m, a)}的权限${ends}`;
			out = p.via ? lead(`给 ${party} ${grant}。`) : `你在给 ${party} ${grant}。`;
			break;
		}
		case 'AllowOnce':
			if (!a || !m) return null;
			out = p.via
				? lead(`允许 ${party} 一次性取走${whose}${qty(m, a)}${usable}。`)
				: `你在允许 ${party} 一次性取走${whose}${qty(m, a)}${usable}。`;
			break;
		case 'AllowAll':
			if (!a) return null;
			out = `你在允许 ${party} 动用${whose}全部${token(a)}${until}。`;
			break;
		case 'Revoke':
			if (!a) return null;
			out = `你在撤销 ${party} 对${whose}${token(a)}的授权。`;
			break;
		case 'Send':
			if (!a) return null;
			out = `${p.account ? `${holderZh} ${p.account} 转出` : '你在转出'}${qty(m, a)}，转给 ${party}${through}。`;
			break;
		case 'Receive':
			if (!a) return null;
			out = `${p.account ? `${holderZh} ${p.account} 收到` : '你会收到'}${qty(m, a)}，来自 ${party}。`;
			break;
		case 'Swap': {
			const c = p.counter;
			if (!a || !m || !c?.asset || !c.amount || !sym(c.asset)) return null;
			const gets = qty({ ...c.amount, simulated: true }, c.asset);
			out = `${p.account ? `${holderZh} ${p.account} 在` : '你在'}用${qty({ ...m, simulated: false }, a)}兑换 ${sym(c.asset)}${p.party ? `，经 ${party}` : ''}${p.withoutRun ? '' : `；模拟显示能换到${gets}`}。`;
			return withStanding(p, zhSpaces(out), 'zh');
		}
		case 'Order': {
			if (!a) return null;
			const c = p.counter;
			const back =
				c?.asset && c.amount
					? `，换${p.counterForAll && many ? '（整组合计）' : ''}${qty(c.amount, c.asset)}`
					: '';
			out = `你在签一份订单：给出${whose}${qty(m, a)}${back}${until}。`;
			break;
		}
		case 'Hook':
			out = p.party ? `这份订单还会调用 ${party} 上的合约。` : null;
			break;
		case 'Delegate':
			out = p.party
				? `你在让${p.account ? `${holderZh} ${p.account}` : '你的账户'}运行 ${party} 上的代码。`
				: null;
			break;
		case 'Execute':
			if (!p.party) return null;
			out =
				p.operation === 'DelegateCall'
					? `你在批准一笔调用：以${p.account ? `${holderZh} ${p.account}` : '你的账户'}自己的身份运行 ${party} 上的代码。`
					: `你在批准${p.account ? `${holderZh} ${p.account}` : '你的账户'}调用 ${party}${through}。`;
			break;
		case 'Control': {
			if (p.controlKind === 'Delegate' && p.at && p.party) {
				const where = p.scope
					? shownParty(p.scope, (n) => n, `合约 ${p.at}`, 'zh')
					: `合约 ${p.at}`;
				const at = /合约/.test(where) ? where : `合约 ${where}`;
				out = `你在让 ${party} 在${at}上代表${p.account ? `${holderZh} ${p.account}` : '你的账户'}行事。`;
				break;
			}
			if (!p.party || !p.account) return null;
			const what = p.controlKind ? CONTROL_ZH[p.controlKind] : '';
			out = what
				? `${holderZh} ${p.account} 的${what}会换成 ${party}。`
				: `${holderZh} ${p.account} 的控制权会转给 ${party}。`;
			break;
		}
		case 'Deploy':
			out = `你在创建一个合约${p.party ? `，地址为 ${party}` : ''}。`;
			break;
		case 'SignMessage':
			out = '你在签署一段消息。';
			break;
		case 'SignIn':
			out = p.party ? `消息写着这是登录 ${party}。` : null;
			break;
		case 'Call':
			out = p.party ? `你在调用 ${party} 上的合约。` : null;
			break;
		case 'NoMovement':
			return '在对这笔请求的模拟运行中，你的余额没有发生变化。';
		default:
			return null;
	}
	if (!out) return null;
	out = zhSpaces(out);
	return withStanding(
		p,
		ranOnly(p) && !out.startsWith('模拟显示') ? `模拟显示，${out}` : out,
		'zh'
	);
}

/** 繁體中文（台灣）：寫法依台灣用語（授權、無上限、呼叫、帳戶、透過），不是簡體句子的轉寫。 */
export function templateZhTW(p: GistPoint, names: string): string | null {
	if (!renderable(p)) return null;
	const sym = (a: GistAssetPoint | null) => (a && has(names, a.symbol) ? a.symbol : '');
	const many = (p.count ?? 1) > 1;
	const token = (a: GistAssetPoint) => {
		const s = sym(a);
		if (a.native) return s || '原生代幣';
		const nft = many ? `${p.count} 件` : a.tokenId ? `編號 ${a.tokenId} 的` : '';
		if (!a.address) return s ? `${nft}${s}（名稱為代幣自稱）` : '';
		if (!s) return `${nft}地址為 ${a.address} 的代幣`;
		return a.symbolIsClaim
			? `${nft}${s}（${a.address}，名稱為代幣自稱）`
			: `${nft}${s}（${a.address}）`;
	};
	const bound = (m: GistAmountPoint) => `${m.atMost ? '最多 ' : ''}${m.atLeast ? '至少 ' : ''}`;
	const qty = (m: GistAmountPoint | null, a: GistAssetPoint | null): string => {
		if (!a) return '';
		if (!m) return token(a);
		if (m.unlimited) return `無上限的${token(a)}`;
		const more = m.increase ? '（追加）' : '';
		const s = sym(a);
		if (m.raw || !s) {
			return `${bound(m)}${m.text}${m.raw ? '（以代幣的最小單位計）' : ''}${more}的${token(a)}`;
		}
		const f = figure(m, !!m.simulated, '約 ');
		return f === null ? `這筆 ${s}${more}` : `${bound(m)}${f} ${s}${more}`;
	};
	const party = shownParty(p.party, (n) => n, '一個報告沒有列出的地址', 'zh-TW');
	const through = p.through?.name ? `，透過 ${p.through.name}` : '';
	const holder = p.accountKind === 'Safe' ? 'Safe 帳戶' : '帳戶';
	const whose = p.account ? `${holder} ${p.account} 的` : '你的';
	const until = p.until
		? p.until.never
			? '，沒有到期時間'
			: `，有效至 ${when(p.until.text)}`
		: '';
	const usable =
		p.usableUntil && !p.usableUntil.never ? `，可用至 ${when(p.usableUntil.text)}` : '';
	if (many && p.amount && !p.asset?.tokenId && !p.total) return null;
	const a = p.asset;
	const m = many && p.total && !p.asset?.tokenId ? p.total : p.amount;
	const lead = (s: string) =>
		p.via ? `若訂單成交，成交${p.via.phase === 'post' ? '後' : '前'}的 Hook 會${s}` : s;
	let out: string | null;
	switch (p.kind) {
		case 'Allow': {
			if (!a || !m) return null;
			if (p.requestStated && m.unlimited && !p.via && !p.account) {
				out = zhSpaces(
					`你正在授權 ${party} 動用你的${token(a)}；模擬顯示額度無上限${p.until?.never ? '，也沒有到期時間' : ''}。`
				);
				return withStanding(p, out, 'zh-TW');
			}
			const ends = m.unlimited && p.until?.never ? '，沒有到期時間' : until;
			// 「最多」放在動詞前：「最多動用你的 1000 USDC」，不說「動用你的最多 1000 USDC」。
			const grant = m.unlimited
				? `動用${whose}${token(a)}，額度無上限${ends}`
				: `${m.atMost ? '最多' : ''}動用${whose}${qty({ ...m, atMost: false }, a)}${ends}`;
			out = p.via ? lead(`授權 ${party} ${grant}。`) : `你正在授權 ${party} ${grant}。`;
			break;
		}
		case 'AllowOnce':
			if (!a || !m) return null;
			out = p.via
				? lead(`允許 ${party} 一次性取走${whose}${qty(m, a)}${usable}。`)
				: `你正在允許 ${party} 一次性取走${whose}${qty(m, a)}${usable}。`;
			break;
		case 'AllowAll':
			if (!a) return null;
			out = `你正在授權 ${party} 動用${whose}全部${token(a)}${until}。`;
			break;
		case 'Revoke':
			if (!a) return null;
			out = `你正在撤銷 ${party} 對${whose}${token(a)}的授權。`;
			break;
		case 'Send':
			if (!a) return null;
			out = `${p.account ? `${holder} ${p.account} 正在` : '你正在'}把${qty(m, a)}轉給 ${party}${through}。`;
			break;
		case 'Receive':
			if (!a) return null;
			out = `${p.account ? `${holder} ${p.account} 會` : '你會'}從 ${party} 收到${qty(m, a)}。`;
			break;
		case 'Swap': {
			const c = p.counter;
			if (!a || !m || !c?.asset || !c.amount || !sym(c.asset)) return null;
			const gets = qty({ ...c.amount, simulated: true }, c.asset);
			out = `${p.account ? `${holder} ${p.account} 正在` : '你正在'}用${qty({ ...m, simulated: false }, a)}兌換 ${sym(c.asset)}${p.party ? `，透過 ${party}` : ''}${p.withoutRun ? '' : `；模擬顯示可換到${gets}`}。`;
			return withStanding(p, zhSpaces(out), 'zh-TW');
		}
		case 'Order': {
			if (!a) return null;
			const c = p.counter;
			const back =
				c?.asset && c.amount
					? `，換取${p.counterForAll && many ? '（整組合計）' : ''}${qty(c.amount, c.asset)}`
					: '';
			out = `你正在簽署一份訂單：給出${whose}${qty(m, a)}${back}${until}。`;
			break;
		}
		case 'Hook':
			out = p.party ? `這份訂單還會呼叫 ${party} 上的合約。` : null;
			break;
		case 'Delegate':
			out = p.party
				? `你正在讓${p.account ? `${holder} ${p.account}` : '你的帳戶'}執行 ${party} 上的程式碼。`
				: null;
			break;
		case 'Execute':
			if (!p.party) return null;
			out =
				p.operation === 'DelegateCall'
					? `你正在確認一個呼叫：以${p.account ? `${holder} ${p.account}` : '你的帳戶'}自己的身分執行 ${party} 上的程式碼。`
					: `你正在確認由${p.account ? `${holder} ${p.account}` : '你的帳戶'}呼叫 ${party}${through}。`;
			break;
		case 'Control': {
			if (p.controlKind === 'Delegate' && p.at && p.party) {
				const where = p.scope
					? shownParty(p.scope, (n) => n, `合約 ${p.at}`, 'zh-TW')
					: `合約 ${p.at}`;
				const at = /合約/.test(where) ? where : `合約 ${where}`;
				out = `你正在讓 ${party} 在${at}上代表${p.account ? `${holder} ${p.account}` : '你的帳戶'}行事。`;
				break;
			}
			if (!p.party || !p.account) return null;
			const what = p.controlKind ? CONTROL_ZH_TW[p.controlKind] : '';
			out = what
				? `${holder} ${p.account} 的${what}會換成 ${party}。`
				: `${holder} ${p.account} 的控制權會轉給 ${party}。`;
			break;
		}
		case 'Deploy':
			out = `你正在建立一個合約${p.party ? `，地址為 ${party}` : ''}。`;
			break;
		case 'SignMessage':
			out = '你正在簽署一則訊息。';
			break;
		case 'SignIn':
			out = p.party ? `訊息寫著這是要登入 ${party}。` : null;
			break;
		case 'Call':
			out = p.party ? `你正在呼叫 ${party} 上的合約。` : null;
			break;
		case 'NoMovement':
			return '模擬執行這筆請求時，你的餘額都沒有變化。';
		default:
			return null;
	}
	if (!out) return null;
	out = zhSpaces(out);
	return withStanding(
		p,
		ranOnly(p) && !out.startsWith('模擬顯示') ? `模擬顯示，${out}` : out,
		'zh-TW'
	);
}

/** A space between Chinese and Latin text or numbers, none before Chinese punctuation. */
const zhSpaces = (out: string) =>
	out
		.replace(/([\u3400-\u9fff])(?=[A-Za-z0-9])/g, '$1 ')
		.replace(/([A-Za-z0-9.)])(?=[\u3400-\u9fff])/g, '$1 ')
		.replace(/ {2,}/g, ' ')
		.replace(/ (?=[，。、：；）])/g, '')
		.replace(/(?<=[（，：；]) /g, '')
		.replace(/(?<=）) (?=[\u3400-\u9fff])/g, '')
		.replace(/(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])/g, '');

const tokenName = (a: GistAssetPoint, names: string, claim: string) => {
	const s = has(names, a.symbol) ? a.symbol : '';
	return s ? `${s} (${a.address}${a.symbolIsClaim ? `; ${claim}` : ''})` : a.address;
};

/** "25 of the items given are BLOCKS (0x…; the name is the token's own)." */
export function groupEn(p: GistPoint, names: string): string | null {
	if ((p.count ?? 1) < 2 || !p.asset?.address) return null;
	return `${p.count} of the items given are ${tokenName(p.asset, names, "the name is the token's own")}.`;
}

export function groupZh(p: GistPoint, names: string): string | null {
	if ((p.count ?? 1) < 2 || !p.asset?.address) return null;
	const t = tokenName(p.asset, names, '名称为代币自称')
		.replace(' (', '（')
		.replace(/\)$/, '）')
		.replace('; ', '，');
	return `给出的物品里有 ${p.count} 件是 ${t}。`;
}

export function groupZhTW(p: GistPoint, names: string): string | null {
	if ((p.count ?? 1) < 2 || !p.asset?.address) return null;
	const t = tokenName(p.asset, names, '名稱為代幣自稱')
		.replace(' (', '（')
		.replace(/\)$/, '）')
		.replace('; ', '，');
	return `給出的資產中有 ${p.count} 件是 ${t}。`;
}
