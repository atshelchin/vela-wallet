/**
 * The request's entities as a fixed table, built from the gist: the writer
 * refers to each ONLY by its token (`{{party}}`, `{{asset}}`, `{{party.name}}`…),
 * never by address or contract name, and code substitutes the display form
 * after the checks. A role error (the spender called "the token", the token's
 * contract name given to the recipient) then cannot be written: every address
 * and name comes out of the table attached to its owner, and the role grammar
 * below refuses a token used in a role it does not have.
 */
import { byLang } from './lang.ts';
import { displayName } from '#lib/identity/name.ts';
import { byAgreement, type GistPartyPoint, type GistPoint } from './evidence.ts';
import type { ExplainLocaleCode } from './locales.ts';
import type { EvidenceItem } from './types.ts';

export type EntityKind = 'you' | 'token contract' | 'contract' | 'plain account' | 'unknown';

export interface Entity {
	/** "party", "asset_2", "scope"… written {{token}} (and {{token.name}} for its name). */
	token: string;
	/** Its roles in this request (lower case): spender, recipient, delegate, via, target, controller, site, asset, account, signer, scope, through, hook target, called. */
	roles: string[];
	kind: EntityKind;
	address: string;
	/**
	 * The name the core gives it, with how it knows (never a free-text name). Core round 25: how
	 * it is known stays here, typed (`kind` ContractName: its source's name), never inside the
	 * display ("Disperse", not "the contract its source calls Disperse"); the grade says the basis.
	 */
	name?: { text: string; kind: string; basis: string };
	/** How {{token}} reads, per locale. */
	display: Record<ExplainLocaleCode, string>;
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const SAID = (id: GistPartyPoint['identity']) =>
	!!id && id.basis !== 'Inconclusive' && (id.kind === 'KnownProtocol' || id.kind === 'Ens');

/** Whether the report reads code at an address: from its card. */
function kindOf(address: string, items: EvidenceItem[]): EntityKind {
	const a = address.toLowerCase();
	const card = items.find(
		(i) => i.label === 'Card: is a contract' && i.section.toLowerCase().includes(a)
	);
	if (!card) return 'unknown';
	return card.text.startsWith('yes') ? 'contract' : 'plain account';
}

/** The entity table of a request, in the gist's order (the main point's tokens unnumbered). */
export function entitiesOf(gist: GistPoint[], items: EvidenceItem[]): Entity[] {
	const out: Entity[] = [];
	const byAddress = new Map<string, Entity>();
	const add = (
		token: string,
		role: string,
		address: string | undefined,
		opts: {
			asset?: { symbol: string };
			identity?: GistPartyPoint['identity'];
			name?: string;
			display?: Record<ExplainLocaleCode, string>;
		} = {}
	) => {
		if (!address || !ADDRESS.test(address)) return;
		role = role.toLowerCase();
		const known = byAddress.get(address.toLowerCase());
		if (known) {
			if (!known.roles.includes(role)) known.roles.push(role);
			if (opts.asset && known.kind !== 'you') {
				// A token contract reads as its token, whatever role it first came in with.
				known.kind = 'token contract';
				if (opts.asset.symbol)
					known.display = {
						en: opts.asset.symbol,
						zh: opts.asset.symbol,
						'zh-TW': opts.asset.symbol
					};
			}
			return;
		}
		const id = opts.identity;
		const name = opts.name
			? { text: opts.name, kind: 'KnownProtocol', basis: 'Verified' }
			: id && id.kind !== 'SelfDeclared'
				? { text: id.name, kind: id.kind, basis: id.basis }
				: undefined;
		const display: Record<ExplainLocaleCode, string> = opts.display ?? {
			en: opts.asset?.symbol
				? opts.asset.symbol
				: opts.name
					? opts.name
					: SAID(id)
						? id!.name
						: id?.kind === 'ContractName'
							? id.name
							: address,
			zh: opts.asset?.symbol
				? opts.asset.symbol
				: opts.name
					? displayName(opts.name, 'zh', 'KnownProtocol')
					: SAID(id)
						? displayName(id!.name, 'zh', id!.kind)
						: id?.kind === 'ContractName'
							? id.name
							: address,
			'zh-TW': opts.asset?.symbol
				? opts.asset.symbol
				: opts.name
					? displayName(opts.name, 'zh-TW', 'KnownProtocol')
					: SAID(id)
						? displayName(id!.name, 'zh-TW', id!.kind)
						: id?.kind === 'ContractName'
							? id.name
							: address
		};
		const e: Entity = {
			token,
			roles: [role],
			kind: opts.asset ? 'token contract' : kindOf(address, items),
			address,
			...(name && { name }),
			display
		};
		out.push(e);
		byAddress.set(address.toLowerCase(), e);
	};
	const signer = items.find(
		(i) => i.section === 'Request' && ['From', 'Signer', 'Sender'].includes(i.label)
	)?.text;
	if (signer && ADDRESS.test(signer)) {
		add('signer', 'signer', signer, {
			display: { en: 'your account', zh: '你的账户', 'zh-TW': '你的帳戶' }
		});
		byAddress.get(signer.toLowerCase())!.kind = 'you';
	}
	const points = byAgreement(gist).filter((p) => p.kind !== 'NoMovement');
	points.forEach((p, k) => {
		const n = k === 0 ? '' : `_${k + 1}`;
		if (p.account)
			add('account', p.accountKind === 'Safe' ? 'account (a Safe)' : 'account', p.account);
		if (p.party)
			add(`party${n}`, (p.party.role || 'party').toLowerCase(), p.party.address, {
				identity: p.party.identity
			});
		if (p.asset?.address) {
			add(`asset${n}`, 'asset', p.asset.address, {
				asset: { symbol: p.asset.symbol },
				identity: p.asset.identity
			});
		}
		if (p.counter?.asset?.address) {
			add(`counter_asset${n}`, 'asset', p.counter.asset.address, {
				asset: { symbol: p.counter.asset.symbol },
				identity: p.counter.asset.identity
			});
		}
		if (p.counter?.party) {
			add(
				`counter_party${n}`,
				(p.counter.party.role || 'party').toLowerCase(),
				p.counter.party.address,
				{
					identity: p.counter.party.identity
				}
			);
		}
		if (p.scope) add(`scope${n}`, 'scope', p.scope.address, { identity: p.scope.identity });
		if (p.through) add(`through${n}`, 'through', p.through.address, { name: p.through.name });
		if (p.via?.target) add(`hook_target_${k + 1}`, 'hook target', p.via.target);
	});
	const to = items.find((i) => i.section === 'Request' && i.label === 'To')?.text;
	add('called', 'called', to);
	return out;
}

/** {{token}} and {{token.name}} in a line. */
const TOKEN = /\{\{\s*([a-z_]+(?:_\d+)?)(\.name)?\s*\}\}/g;

/** The line as the person reads it: every token replaced by its display form, or its name. */
export function substitute(text: string, entities: Entity[], locale: ExplainLocaleCode): string {
	const by = new Map(entities.map((e) => [e.token, e]));
	return (
		text
			.replace(TOKEN, (m, token: string, name?: string) => {
				const e = by.get(token);
				if (!e) return m;
				return name ? (e.name?.text ?? m) : e.display[locale];
			})
			// "the account {{signer}}" reads as "your account".
			.replace(/账户\s*你的账户/g, '你的账户')
			.replace(/你的账户的账户/g, '你的账户')
			.replace(/帳戶\s*你的帳戶/g, '你的帳戶')
			.replace(/你的帳戶的帳戶/g, '你的帳戶')
			.replace(/\b(?:the )?account your account\b/gi, 'your account')
			// A source's name said again beside its display ("源码自称 X 的合约（源码自称 X）").
			.replace(/(源码自称 ([^\s（）]+) 的合约)\s*（源码自称 \2）/g, '$1')
			.replace(/(原始碼自稱 ([^\s（）]+) 的合約)\s*（原始碼自稱 \2）/g, '$1')
			.replace(
				/(the contract its source calls ([^\s()]+))\s*\((?:its source calls|which its source calls|named in its source) \2\)/g,
				'$1'
			)
			// A source's name beside a display that is that name ("Disperse（源码自称 Disperse）"): once.
			.replace(/(?<![\w.])([A-Za-z_][\w.]*)\s*（源码自称 \1）/g, '$1')
			.replace(/(?<![\w.])([A-Za-z_][\w.]*)\s*（原始碼自稱 \1）/g, '$1')
			.replace(
				/(?<![\w.])([A-Za-z_][\w.]*)\s*\((?:its source calls(?: it)?|which its source calls|named in its source) \1\)/g,
				'$1'
			)
			// A name given twice ("X (X)") reads once.
			.replace(/(\S[^()（）]{2,}?) \(\1\)/g, '$1')
			.replace(/(\S[^()（）]{2,}?)（\1）/g, '$1')
			// No space between Chinese words a substitution brought together.
			.replace(/(?<=[\u3400-\u9fff]) +(?=[\u3400-\u9fff])/g, '')
	);
}

export type EntityRule =
	'raw_address' | 'raw_name' | 'unknown_token' | 'role_confused' | 'possessive_phrase';
export interface EntityProblem {
	rule: EntityRule;
	message: string;
}

/** Roles a predicate allows its object to have. */
const CALLED = ['asset', 'target', 'via', 'scope', 'through', 'called', 'hook target'];
const RECEIVES = ['recipient', 'signer', 'account', 'account (a safe)'];
const SPENDS = ['spender', 'delegate', 'operator', 'controller'];

const GRAMMAR: {
	locale: ExplainLocaleCode | 'any';
	re: RegExp;
	allowed: string[];
	says: string;
}[] = [
	// "calls … on X", "对 X 调用", "调用 X"
	{
		locale: 'en',
		re: /\bcall(?:s|ed|ing)?\b[^.;]{0,60}?\bon \{\{([a-z_\d]+)\}\}/gi,
		allowed: CALLED,
		says: 'is called on'
	},
	{
		locale: 'en',
		re: /\bcall(?:s|ed|ing)? \{\{([a-z_\d]+)\}\}/gi,
		allowed: CALLED,
		says: 'is called'
	},
	{
		locale: 'zh',
		re: /对\s*\{\{([a-z_\d]+)\}\}\s*(?:发起)?调用/g,
		allowed: CALLED,
		says: '被调用'
	},
	{ locale: 'zh', re: /调用\s*\{\{([a-z_\d]+)\}\}/g, allowed: CALLED, says: '被调用' },
	// "send/pay … to X", "recipient X", "转给/发给/付给 X"
	{
		locale: 'en',
		re: /\b(?:send|sends|sending|sent|pay|pays|paid|paying|transfer\w*)\b[^.;]{0,60}?\bto \{\{([a-z_\d]+)\}\}/gi,
		allowed: RECEIVES,
		says: 'receives'
	},
	{
		locale: 'en',
		re: /\brecipient(?: is)? \{\{([a-z_\d]+)\}\}/gi,
		allowed: RECEIVES,
		says: 'is the recipient'
	},
	{
		locale: 'zh',
		re: /(?:转给|发给|付给|转到|收款方(?:是)?|接收方(?:是)?)\s*\{\{([a-z_\d]+)\}\}/g,
		allowed: RECEIVES,
		says: '收款'
	},
	// "let/allow/give X … spend/move/take", "让/允许/给 X … 动用"
	{
		locale: 'en',
		re: /\b(?:let|lets|letting|allow|allows|allowing|give|gives|giving)\s+\{\{([a-z_\d]+)\}\}[^.;]{0,40}?\b(?:spend|move|take|act)\b/gi,
		allowed: SPENDS,
		says: 'may spend'
	},
	{
		locale: 'en',
		re: /\{\{([a-z_\d]+)\}\} (?:can|may|could) (?:then )?(?:spend|move|take)\b/gi,
		allowed: SPENDS,
		says: 'may spend'
	},
	{
		locale: 'zh',
		re: /(?:让|允许|给)\s*\{\{([a-z_\d]+)\}\}[^。；]{0,24}?(?:动用|转走|取走|代表)/g,
		allowed: SPENDS,
		says: '可以动用'
	},
	{
		locale: 'zh',
		re: /\{\{([a-z_\d]+)\}\}\s*(?:之后)?(?:可以|能|可)[^。；]{0,8}?(?:动用|转走|取走)/g,
		allowed: SPENDS,
		says: '可以动用'
	},
	// "the permission X has", "撤销/收回 X 对…的授权": X holds the permission
	{
		locale: 'en',
		re: /\bpermission \{\{([a-z_\d]+)\}\} has\b/gi,
		allowed: SPENDS,
		says: 'holds the permission'
	},
	{
		locale: 'zh',
		re: /(?:撤销|收回)\s*\{\{([a-z_\d]+)\}\}\s*(?:对|的|动用)/g,
		allowed: SPENDS,
		says: '持有授权'
	},
	// "sell/swap X", "卖出/用 X 换": X is what is given, a token
	{
		locale: 'en',
		re: /\b(?:sell|sells|selling|swap|swaps|swapping)\s+(?:your\s+|this\s+)?\{\{([a-z_\d]+)\}\}/gi,
		allowed: ['asset'],
		says: 'is sold'
	},
	{
		locale: 'zh',
		re: /(?:卖出|卖掉|用)\s*\{\{([a-z_\d]+)\}\}\s*(?:换|兑换)/g,
		allowed: ['asset'],
		says: '被卖出'
	},
	// "through/via X", "经/通过 X": a contract the request goes through
	{
		locale: 'en',
		re: /\b(?:through|via) \{\{([a-z_\d]+)\}\}/gi,
		allowed: [...CALLED, 'spender'],
		says: 'is gone through'
	},
	{
		locale: 'zh',
		re: /(?:经由|经过|通过|经)\s*\{\{([a-z_\d]+)\}\}/g,
		allowed: [...CALLED, 'spender'],
		says: '被经过'
	},
	// "X … its code decides what the call does": that is the contract called
	{
		locale: 'en',
		re: /\{\{([a-z_\d]+)\}\}[^.;]{0,60}?\b(?:its|whose) code decides what (?:the|this) call does\b/gi,
		allowed: CALLED,
		says: 'has the code the call runs'
	},
	{
		locale: 'zh',
		re: /\{\{([a-z_\d]+)\}\}[^。；]{0,30}?(?:它的|其)代码决定(?:这笔|这次)?调用/g,
		allowed: CALLED,
		says: '的代码决定调用做什么'
	},
	// "the settlement (contract) X": the contract that settles, not a hook's target
	{
		locale: 'en',
		re: /\bsettlement(?: contract)? \{\{([a-z_\d]+)\}\}/gi,
		allowed: ['via', 'target', 'called', 'spender'],
		says: 'settles'
	},
	{
		locale: 'zh',
		re: /结算合约\s*\{\{([a-z_\d]+)\}\}/g,
		allowed: ['via', 'target', 'called', 'spender'],
		says: '结算'
	},
	// 繁體中文（台灣）：同樣的角色文法，用台灣的說法（呼叫、轉給、動用、撤銷、透過、程式碼）。
	{
		locale: 'zh-TW',
		re: /對\s*\{\{([a-z_\d]+)\}\}\s*(?:發起)?(?:呼叫|調用)/g,
		allowed: CALLED,
		says: '被呼叫'
	},
	{ locale: 'zh-TW', re: /(?:呼叫|調用)\s*\{\{([a-z_\d]+)\}\}/g, allowed: CALLED, says: '被呼叫' },
	{
		locale: 'zh-TW',
		re: /(?:轉給|發給|發送給|付給|匯給|轉到|收款方(?:是)?|接收方(?:是)?)\s*\{\{([a-z_\d]+)\}\}/g,
		allowed: RECEIVES,
		says: '收款'
	},
	{
		locale: 'zh-TW',
		re: /(?:讓|允許|給|授權)\s*\{\{([a-z_\d]+)\}\}[^。；]{0,24}?(?:動用|轉走|取走|代表)/g,
		allowed: SPENDS,
		says: '可以動用'
	},
	{
		locale: 'zh-TW',
		re: /\{\{([a-z_\d]+)\}\}\s*(?:之後)?(?:可以|能|可)[^。；]{0,8}?(?:動用|轉走|取走)/g,
		allowed: SPENDS,
		says: '可以動用'
	},
	{
		locale: 'zh-TW',
		re: /(?:撤銷|收回|取消)\s*\{\{([a-z_\d]+)\}\}\s*(?:對|的|動用)/g,
		allowed: SPENDS,
		says: '持有授權'
	},
	{
		locale: 'zh-TW',
		re: /(?:賣出|賣掉|用)\s*\{\{([a-z_\d]+)\}\}\s*(?:換|兌換)/g,
		allowed: ['asset'],
		says: '被賣出'
	},
	{
		locale: 'zh-TW',
		re: /(?:經由|經過|透過|通過|經)\s*\{\{([a-z_\d]+)\}\}/g,
		allowed: [...CALLED, 'spender'],
		says: '被經過'
	},
	{
		locale: 'zh-TW',
		re: /\{\{([a-z_\d]+)\}\}[^。；]{0,30}?(?:它的|其)程式碼決定(?:這筆|這次|這個)?呼叫/g,
		allowed: CALLED,
		says: '的程式碼決定呼叫做什麼'
	},
	{
		locale: 'zh-TW',
		re: /結算合約\s*\{\{([a-z_\d]+)\}\}/g,
		allowed: ['via', 'target', 'called', 'spender'],
		says: '結算'
	}
];

/**
 * The tokenised line against the table: no raw address, no contract or protocol
 * name outside a token, no unknown token, a name only beside its owner, and
 * each predicate's object in a role it allows.
 */
export function entityProblems(
	text: string,
	entities: Entity[],
	locale: ExplainLocaleCode
): EntityProblem[] {
	const out: EntityProblem[] = [];
	const by = new Map(entities.map((e) => [e.token, e]));
	const bare = text.replace(TOKEN, ' ');
	if (/0x[0-9a-fA-F]{40}/.test(bare)) {
		out.push({
			rule: 'raw_address',
			message:
				'Write no address: refer to each party, token or contract by its token from the entity table ({{party}}, {{asset}}…).'
		});
	}
	// "{{party}}'s …" where {{party}} reads as a phrase ("the contract its source calls X"):
	// the English comes out garbled. Write "… of {{party}}".
	// (A possessive glued to a token: English's "'s"; none in Chinese.)
	const possessive = byLang(locale, {
		en: /\{\{([a-z_0-9]+)\}\}['’]s\b/g,
		zh: null,
		'zh-TW': null
	});
	if (possessive) {
		for (const m of text.matchAll(possessive)) {
			const e = by.get(m[1]);
			if (e && /\s/.test(e.display.en)) {
				out.push({
					rule: 'possessive_phrase',
					message: `{{${m[1]}}} reads as "${e.display.en}": write "the … of {{${m[1]}}}", never "{{${m[1]}}}'s".`
				});
			}
		}
	}
	const symbols = new Set(entities.map((e) => e.display.en));
	const names = entities.flatMap((e) =>
		e.name && e.name.text.length >= 4 && !symbols.has(e.name.text) ? [e.name.text] : []
	);
	const free = names.filter((n) => bare.includes(n));
	if (free.length > 0) {
		out.push({
			rule: 'raw_name',
			message: `Write no contract or protocol name as text (${free.join(', ')}): use {{token.name}} of its owner, or {{token}}.`
		});
	}
	// "this contract" / "这个合约" with no entity token in the line: which one is not said.
	if (
		!TOKEN.test(text) &&
		/\b(?:this|that|the) (?:contract|address|account)\b(?! (?:shown|above))|这个合约|该合约|那个合约|这个地址|该地址|這個合約|該合約|那個合約|這個地址|該地址/i.test(
			bare
		)
	) {
		out.push({
			rule: 'role_confused',
			message:
				'Say which contract or address with its token ({{party}}, {{asset}}, {{called}}…), not "this contract".'
		});
	}
	TOKEN.lastIndex = 0;
	for (const m of text.matchAll(TOKEN)) {
		if (!by.has(m[1])) {
			out.push({ rule: 'unknown_token', message: `{{${m[1]}}} is not in the entity table.` });
		}
	}
	// A name stands beside its owner: its own {{B}} is in the same sentence, and the nearest
	// token before {{B.name}} in its clause is B.
	// (A token's own ".name" is not a sentence end.)
	for (const sentence of text.split(/[;；。]|\.(?!name\s*\}\})/)) {
		for (const m of sentence.matchAll(TOKEN)) {
			if (m[2] && !sentence.includes(`{{${m[1]}}}`)) {
				out.push({
					rule: 'role_confused',
					message: `{{${m[1]}.name}} is ${m[1]}'s name: write {{${m[1]}}} beside it, so the name stays with its owner.`
				});
			}
		}
	}
	for (const clause of text.split(/[,，;；。:：]/)) {
		for (const m of clause.matchAll(TOKEN)) {
			if (!m[2]) continue;
			const before = [...clause.slice(0, m.index).matchAll(TOKEN)].filter((x) => !x[2]).pop();
			if (before && before[1] !== m[1]) {
				out.push({
					rule: 'role_confused',
					message: `{{${m[1]}.name}} is ${m[1]}'s name, not {{${before[1]}}}'s: put each name beside its own token.`
				});
			}
		}
	}
	// What a call runs as: the account (a Safe's), the signer only where there is no other account.
	const accounts = entities.filter((e) => e.roles.some((r) => r.startsWith('account')));
	const runsAs = accounts.length
		? ['account', 'account (a safe)']
		: ['signer', 'account', 'account (a safe)'];
	for (const re of byLang(locale, {
		en: [/\bas \{\{([a-z_\d]+)\}\} itself\b/gi],
		zh: [/以\s*\{\{([a-z_\d]+)\}\}\s*(?:自己|自身|本身)的?身份/g],
		'zh-TW': [/以\s*\{\{([a-z_\d]+)\}\}\s*(?:自己|自身|本身)的?身[分份]/g]
	})) {
		for (const m of text.matchAll(re)) {
			const e = by.get(m[1]);
			if (e && !e.roles.some((r) => runsAs.includes(r))) {
				out.push({
					rule: 'role_confused',
					message: `{{${m[1]}}} is the ${e.roles.join(' / ')}: the call runs as ${accounts.length ? '{{account}}' : 'the signer'}.`
				});
			}
		}
	}
	for (const g of GRAMMAR) {
		if (g.locale !== 'any' && g.locale !== locale) continue;
		for (const m of text.matchAll(g.re)) {
			const e = by.get(m[1]);
			if (e && !e.roles.some((r) => g.allowed.includes(r))) {
				out.push({
					rule: 'role_confused',
					message: `{{${m[1]}}} is the ${e.roles.join(' / ')} here: it is not what ${g.says} (${g.allowed.join(', ')}). Use the entity that has that role.`
				});
			}
		}
	}
	return out;
}

/**
 * A role word as the table says it: "sender" is the account a payment comes from, which a
 * reader of the source would otherwise take for `msg.sender`, the caller.
 */
const ROLE_SAID: Record<string, string> = {
	sender:
		'sender of a payment (the account a token transfer comes from; not the caller, msg.sender)'
};

/** The table as the writer and the verifier see it. */
export const entityTable = (entities: Entity[]): string =>
	entities
		.map(
			(e) =>
				`{{${e.token}}}: ${e.roles.map((r) => ROLE_SAID[r] ?? r).join(' + ')}; ${e.kind}; ${e.address}${e.name ? `; name {{${e.token}.name}} = "${e.name.text}" (${e.name.kind}, ${e.name.basis})` : ''}; reads as "${e.display.en}"`
		)
		.join('\n');

/** A sentence with every entity's display, name and address replaced by its token (for the writer). */
export function tokenise(text: string, entities: Entity[], locale: ExplainLocaleCode): string {
	let out = text;
	const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	for (const e of [...entities].sort(
		(a, b) => b.display[locale].length - a.display[locale].length
	)) {
		const shown = e.display[locale];
		if (shown !== e.address && shown.length >= 4 && e.kind !== 'token contract') {
			out = out.replace(new RegExp(esc(shown), 'g'), `{{${e.token}}}`);
		}
	}
	for (const e of entities) {
		if (e.name && e.name.text.length >= 4) {
			out = out.replace(
				new RegExp(`(?<![A-Za-z{.])${esc(e.name.text)}(?![A-Za-z}])`, 'g'),
				`{{${e.token}.name}}`
			);
		}
		out = out.replace(new RegExp(esc(e.address), 'gi'), `{{${e.token}}}`);
	}
	return out;
}
