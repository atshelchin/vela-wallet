/**
 * Simple mode renders the brief only. For every id of BRIEF_TABLE,
 * OVERVIEW_TABLE and HEAD_TABLE in every locale: a template exists, and a
 * line carrying every slot role and every condition the table declares for
 * that id (as markers) renders each of them in the locale's own words —
 * never the core's (`verbatim`). The only exception is TITLED: a finding's
 * line carries the core's title by design and is glossed by the plain
 * catalogue; without a gloss it is counted (`unglossed`), never shown bare.
 */
import { describe, expect, it } from 'vitest';
import { BRIEF_TABLE, HEAD_TABLE, OVERVIEW_TABLE } from '#lib/core/inspect.ts';
import type { BriefLine } from '#lib/core/inspect.ts';
import { intlOfKey, rowOfKey, type LangKey } from '#lib/locale/registry.ts';
import { groupInteger } from '#lib/format/amount.ts';
import {
	BRIEF_WORDS,
	CONDITIONS,
	TITLED,
	conditionText,
	renderLine,
	type LineKind
} from './index.ts';

const SIGNER = {
	address: '0x1111111111111111111111111111111111111111',
	kind: null,
	is_signer: true
};
const SAFE = {
	address: '0x3333333333333333333333333333333333333333',
	kind: { kind: 'Safe' },
	is_signer: false
};
const asset = (symbol: string) => ({
	decimals: 6,
	from_list: false,
	symbol,
	address: null,
	native: false,
	token_id: null,
	symbol_is_claim: false,
	identity: null
});
const amount = (text: string, unlimited = false) => ({
	text,
	unlimited,
	at_most: false,
	at_least: false,
	raw: false,
	increase: false,
	value: null,
	simulated: false
});
const party = (name: string, role: string, known: unknown = null, identity: unknown = null) => ({
	address: '0x2222222222222222222222222222222222222222',
	role: { kind: role },
	name,
	identity,
	known,
	is_contract: null,
	delegated_to: null,
	source: null,
	profile: null
});

/**
 * The words each locale's line says for a slot given as data (a reason, an account), found in
 * its rendered block: each locale's own phrase.
 */
/** The second person in each locale (an observer's line never addresses the reader as the sender). */
const SECOND: Record<string, RegExp> = {
	en: /\b(you|your|yours|yourself)\b/i,
	zh: /[你您]/,
	'zh-TW': /[你您]/,
	'zh-HK': /[你您]/,
	'pt-BR': /(?<!\p{L})(você|vocês|seu|sua|seus|suas)(?!\p{L})/iu,
	ru: /(?<!\p{L})(вы|вас|вам|вами|ваш|ваша|ваше|ваши|вашего|вашей|вашему|вашим|вашими|ваших|вашу)(?!\p{L})/iu,
	// ja drops the subject; the signer's own account is 「このアカウント」, never あなた.
	ja: /あなた|君|お客様/,
	ko: /(?<![\p{L}])(당신|내|나의|저의|제|귀하)(?=[\s의가는을를에도]|$)/u,
	vi: /(?<!\p{L})(bạn|của bạn)(?!\p{L})/iu,
	id: /(?<!\p{L})(anda|kamu|-mu)(?!\p{L})/iu,
	// de: the formal second person is capitalised (Sie, Ihr…), the informal is not used.
	de: /(?<!\p{L})(Sie|Ihnen|Ihr|Ihre|Ihrem|Ihren|Ihrer|Ihres|du|dich|dir|dein\p{L}*)(?!\p{L})/u,
	fr: /(?<!\p{L})(vous|votre|vos|tu|toi|ton|tes)(?!\p{L})/iu,
	'es-MX': /(?<!\p{L})(tú|tu|tus|ti|te|contigo|usted|ustedes)(?!\p{L})/iu,
	// tr: the second person is mostly a suffix (hesabınız, verdiniz, veriyorsunuz).
	tr: /(?<!\p{L})(sen|senin|sana|seni|siz|sizin|size|sizi|sizden|sizde)(?!\p{L})|\p{L}(ınız|iniz|unuz|ünüz)/iu,
	it: /(?<!\p{L})(tu|tuo|tua|tuoi|tue|te|ti|voi|vostr\p{L}*|hai)(?!\p{L})/iu
};

const MARK: Record<string, Record<string, string>> = {
	en: {
		account: 'your account',
		skip: 'recovers to no key',
		notYet: 'not approved Permit2',
		note: 'only for an app you also approve inside Permit2',
		abi: 'Elume’s table',
		notRun: 'no network chosen',
		you: 'you',
		nonce: 'nonce is already used',
		expired: 'expired',
		never: 'never expires',
		owners: 'its owners',
		impl: 'implementation'
	},
	zh: {
		account: '你的账户',
		skip: '签名对应不到任何密钥',
		notYet: '你还没有授权 Permit2',
		note: '只有你在 Permit2 里另外授权某个应用',
		abi: 'Elume 的函数表',
		notRun: '未选择网络',
		you: '你',
		nonce: 'nonce 已经用过',
		expired: '已过期',
		never: '永不过期',
		owners: '所有者名单',
		impl: '实现合约'
	},
	'zh-TW': {
		account: '你的帳戶',
		skip: '對應不到任何金鑰',
		notYet: '你還沒有授權 Permit2',
		note: '只有你另外在 Permit2 裡授權某個應用程式',
		abi: 'Elume 的函式表',
		notRun: '沒有選擇網路',
		you: '你',
		nonce: '序號已經用過',
		expired: '已過期',
		never: '永不到期',
		owners: '擁有者名單',
		impl: '實作合約'
	},
	'zh-HK': {
		account: '你的帳戶',
		skip: '無法從簽名還原出簽署地址',
		notYet: '你尚未授權 Permit2',
		note: '只有你另外在 Permit2 內授權某個應用程式',
		abi: 'Elume 的函數表',
		notRun: '未選擇網絡',
		you: '你',
		nonce: '序號',
		expired: '已過期',
		never: '永不到期',
		owners: '擁有人名單',
		impl: '實現合約'
	},
	'pt-BR': {
		account: 'conta',
		skip: 'não corresponde a nenhuma chave',
		notYet: 'ainda não aprovou o Permit2',
		note: 'só os movimenta para um app',
		abi: 'tabela do Elume',
		notRun: 'nenhuma rede escolhida',
		you: 'você',
		nonce: 'nonce',
		expired: 'expirou',
		never: 'nunca expira',
		owners: 'proprietários',
		impl: 'implementação'
	},
	ru: {
		account: 'аккаунт',
		skip: 'не восстанавливается ни один ключ',
		notYet: 'вы ещё не разрешили контракту Permit2',
		note: 'только для приложения',
		abi: 'по таблице Elume',
		notRun: 'сеть не выбрана',
		you: 'получатель: вы',
		nonce: 'nonce уже использован',
		expired: 'срок истёк',
		never: 'без срока действия',
		owners: 'состав владельцев',
		impl: 'реализации'
	},
	ja: {
		account: 'このアカウント',
		skip: '署名者のアドレスを復元できない',
		notYet: 'まだ承認していない',
		note: 'Permit2の中で別途承認したアプリ',
		abi: 'Elumeの関数表',
		notRun: 'ネットワーク未選択',
		you: 'このアカウントへ',
		nonce: 'ナンスがすでに使われている',
		expired: '期限切れ',
		never: '有効期限なし',
		owners: '所有者の一覧',
		impl: '実装コントラクト',
		al1: '«al1»・5'
	},
	ko: {
		account: '내 계정',
		skip: '서명한 주소를 복원하지 못함',
		notYet: 'Permit2에 승인하지 않음',
		note: 'Permit2 안에서 따로 승인한 앱',
		abi: 'Elume의 함수 표',
		notRun: '네트워크를 선택하지 않음',
		you: '내 주소',
		nonce: '논스가 이미 사용됨',
		expired: '만료',
		never: '만료 없음',
		owners: '소유자 목록',
		impl: '구현 컨트랙트'
	},
	vi: {
		account: 'tài khoản của bạn',
		skip: 'không khôi phục được người ký',
		notYet: 'chưa cấp quyền cho Permit2',
		note: 'bên trong Permit2',
		abi: 'bảng hàm của Elume',
		notRun: 'chưa chọn mạng',
		you: 'cho bạn',
		nonce: 'nonce đã được dùng',
		expired: 'hết hạn',
		never: 'không bao giờ hết hạn',
		owners: 'danh sách chủ sở hữu',
		impl: 'mplementation'
	},
	id: {
		account: 'akun Anda',
		skip: 'tidak ada kunci yang dapat dipulihkan',
		notYet: 'belum memberi izin kepada Permit2',
		note: 'di dalam Permit2',
		abi: 'tabel Elume',
		notRun: 'jaringan belum dipilih',
		you: 'Anda',
		nonce: 'nonce-nya sudah terpakai',
		expired: 'kedaluwarsa',
		never: 'tidak pernah kedaluwarsa',
		owners: 'para pemiliknya',
		impl: 'mplementasi'
	},
	de: {
		account: 'Konto',
		skip: 'kein Schlüssel ableiten',
		notYet: 'Permit2 für diesen Token noch nicht genehmigt',
		note: 'zusätzlich in Permit2 genehmigen',
		abi: 'Tabelle von Elume',
		notRun: 'Netzwerk gewählt',
		you: 'Sie',
		nonce: 'Nonce ist bereits verwendet',
		expired: 'abgelaufen',
		never: 'läuft nie ab',
		owners: 'Inhaber',
		impl: 'Implementierung'
	},
	fr: {
		account: 'votre compte',
		skip: 'ne correspond à aucune clé',
		notYet: 'pas encore autorisé Permit2',
		note: 'que vous autorisez aussi dans Permit2',
		abi: 'table d’Elume',
		notRun: 'aucun réseau choisi',
		you: 'vous',
		nonce: 'nonce a déjà été utilisé',
		expired: 'expirée',
		never: 'n’expire jamais',
		owners: 'propriétaires',
		impl: 'mplémentation'
	},
	'es-MX': {
		account: 'tu cuenta',
		skip: 'no se recupera ninguna clave',
		notYet: 'aún no has aprobado Permit2',
		note: 'que también apruebes dentro de Permit2',
		abi: 'tabla de Elume',
		notRun: 'no se eligió ninguna red',
		you: 'tu cuenta',
		nonce: 'nonce ya se usó',
		expired: 'venció',
		never: 'nunca vence',
		owners: 'propietarios',
		impl: 'implementación'
	},
	tr: {
		// The signer's own account is said by the possessive suffix (hesabınız, adınıza, İmzanız).
		account: 'nız',
		skip: 'imzalayan adres çıkarılamıyor',
		notYet: 'henüz Permit2 sözleşmesine harcama izni vermediniz',
		note: 'Permit2 içinde ayrıca izin verdiğiniz',
		abi: 'Elume fonksiyon tablosuyla',
		notRun: 'ağ seçilmedi',
		you: 'siz',
		nonce: 'nonce’u zaten kullanıldı',
		expired: 'süresi doldu',
		never: 'süresi dolmaz',
		owners: 'sahipler',
		impl: 'uygulama sözleşmesi'
	},
	it: {
		account: 'tuo account',
		skip: 'non si ricava nessuna chiave',
		notYet: 'non hai ancora autorizzato Permit2',
		note: 'che autorizzi anche dentro Permit2',
		abi: 'tabella di Elume',
		notRun: 'nessuna rete scelta',
		you: 'tu',
		nonce: 'nonce è già stato usato',
		expired: 'scaduta',
		never: 'non scade mai',
		owners: 'proprietari',
		impl: 'implementazione'
	}
};

/** A marker per declared slot (its value names its key), and every declared condition. */
function lineOf(id: string, roles: string[], conditions: string[], code = 'zh') {
	const k = MARK[code];
	// A decimal in the locale's mark ("0,874907" in Russian).
	const dec = (t: string) => t.replace('.', rowOfKey(code as LangKey).numbers.decimal);
	let n = 7000;
	const markers: string[] = [];
	const slots = roles.map((key) => {
		const [kind, role] = key.split('.');
		const mark = `«${key}»`;
		const r = { kind: role };
		switch (kind) {
			case 'Asset':
				markers.push(mark);
				return { kind, role: r, asset: asset(mark), owner: SIGNER };
			case 'Amount':
				markers.push(mark);
				return { kind, role: r, amount: amount(mark) };
			case 'Party':
				markers.push(mark);
				return { kind, role: r, party: party(mark, role) };
			case 'Time':
				markers.push(mark);
				return { kind, role: r, unix: null, text_utc: mark };
			case 'Count': {
				const c = ++n;
				// A count of blocks is grouped like every number on the card.
				markers.push(
					role === 'FirstSeenBlocks' ? groupInteger(c, intlOfKey(code as LangKey)) : String(c)
				);
				return { kind, role: r, count: c };
			}
			// Reasons as data: their words come from the variant (the raw text, where there is one, is the marker).
			case 'Account':
				markers.push(k.account);
				return { kind, role: r, account: { address: null, kind: null, is_signer: true } };
			case 'Revert':
				markers.push(mark);
				return { kind, revert: { kind: 'ErrorString' }, text: mark };
			case 'Skip':
				markers.push(k.skip);
				return { kind, skip: { kind: 'BadSignature' } };
			case 'NotYet':
				markers.push(k.notYet);
				return { kind, not_yet: { kind: 'NoApprovalToPermit2' } };
			case 'Note':
				markers.push(k.note);
				return { kind, note: { kind: 'Permit2MovesOnlyWhatOwnersGrant' } };
			case 'Args':
				markers.push('«arg»');
				return { kind, args: [{ name: 'deadline', ty: 'uint256', value: '«arg»' }] };
			case 'Abi':
				markers.push(k.abi);
				return { kind, by: { kind: 'ElumeTable' } };
			case 'NotRun':
				markers.push(k.notRun);
				return { kind, why: { kind: 'NoNetwork' } };
			case 'Source':
				markers.push('«channel»');
				return { kind, standing: { kind: 'ChannelSays', channel: '«channel»' } };
			// A headline's conclusions: the value each carries is the marker.
			case 'Declared':
				markers.push('«declared»');
				return {
					kind,
					what: { kind: 'Name', name: '«declared»', identity: { kind: 'ContractName' } }
				};
			case 'Inferred':
				markers.push('«inferred»');
				return {
					kind,
					what: { kind: 'CallNamed', name: '«inferred»', by: { kind: 'ChannelAbi' } }
				};
			// Round 17: groups and control, as data (their values are the markers).
			case 'Payments':
				markers.push('«pay»', '«payee»', '«pay2»', k.you);
				return {
					kind,
					payments: [
						{ amount: amount('«pay»'), to: party('«payee»', 'Recipient'), to_signer: false },
						{ amount: amount('«pay2»'), to: party('«me»', 'Recipient'), to_signer: true }
					]
				};
			case 'Gives':
				markers.push('«give» ×3', '«coin»');
				return {
					kind,
					items: [
						{ asset: asset('«give»'), count: 3, amount: null },
						{ asset: asset('«coin»'), count: 1, amount: amount('5') }
					]
				};
			// A run's typed balance change, and a balance that could not be read.
			case 'Balance':
				markers.push('«bal»');
				return {
					kind,
					change: {
						account: SIGNER.address,
						is_signer: true,
						asset: asset('«bal»'),
						sign: { kind: 'Out' },
						amount: amount('1'),
						token_id: null,
						basis: { kind: 'Simulated' },
						source: { section: { kind: 'SimulationObserved' }, title: 'x', within: null, nth: null }
					}
				};
			case 'BalanceUnread':
				markers.push('«unread»');
				return { kind, token: '«unread»' };
			// Round 19: a SafeTx's Safe by its version.
			case 'SafeVersion':
				markers.push('Safe 9.9.9');
				return {
					kind,
					safe: { version: '9.9.9', rests_on: { kind: 'VersionCall' }, basis: { kind: 'Rpc' } }
				};
			// Round 18: a Safe transaction's inner call (a name by selector, under DELEGATECALL).
			case 'InnerCall':
				markers.push('«inner»', 'DELEGATECALL');
				return {
					kind,
					call: {
						operation: { kind: 'DelegateCall' },
						target: party('«inner»', 'Target'),
						name: 'f(uint256)',
						by: { kind: 'SignatureDatabase' }
					}
				};
			// Round 19: where an order's proceeds go (amount, asset, recipient, share).
			case 'Proceeds':
				markers.push('«proceed»', '«fee»', dec('0.01%'));
				return {
					kind,
					items: [
						{
							asset: asset('«fee»'),
							amount: amount('«proceed»'),
							to: party('«feeTo»', 'Recipient'),
							share_bps: 1,
							share_ppm: null
						}
					]
				};
			// Core round 21: a descriptor-driven call, its fields and the arguments it hides.
			case 'Described':
				markers.push('«intent 1 X»', '«publisher»');
				return {
					kind,
					call: {
						intent: {
							text: '«intent»',
							author: { kind: 'DescriptorPublisher', owner: '«publisher»' }
						},
						interpolated: {
							text: '«intent 1 X»',
							author: { kind: 'DescriptorPublisher', owner: '«publisher»' }
						},
						function_name: 'f',
						format_key: null,
						provenance: {
							owner: '«publisher»',
							legal_name: null,
							url: null,
							path: 'p',
							attested: false,
							view: 0,
							section: 0
						}
					}
				};
			case 'Fields':
				markers.push('«label»', '«rendered»');
				return {
					kind,
					fields: [
						{
							label: '«label»',
							path: 'x',
							value: { kind: 'Rendered', text: '«rendered»', format: null },
							warning: null
						}
					]
				};
			case 'Undisplayed':
				markers.push('«hidden»');
				return {
					kind,
					args: [
						{
							arg: { name: '«hidden»', ty: 'uint16', value: '0' },
							why: { kind: 'HiddenByDescriptor' }
						}
					]
				};
			case 'Compared':
				markers.push(dec('127.937824 USDT'), dec('128.812731 USDT'), dec('0.874907'));
				return {
					kind,
					compared: {
						argument: 'minReturn',
						argument_raw: '128812731',
						received_raw: '127937824',
						asset: asset('USDT'),
						short_by_raw: '874907',
						basis: { kind: 'Simulated', on: '' },
						argument_basis: { kind: 'Claim', source: '' }
					}
				};
			case 'Outcome':
				markers.push(k.nonce);
				return { kind, now: { kind: 'NonceUsed' } };
			case 'NoCode':
				markers.push('0x777777…777777');
				return { kind, address: `0x${'77'.repeat(20)}` };
			// A precompile, by its name and address.
			case 'Precompile':
				markers.push('«precompile»');
				return { kind, address: `0x${'00'.repeat(19)}01`, name: '«precompile»' };
			// An EIP-3009 authorization's nonce.
			case 'AuthorizationNonce':
				markers.push('«authNonce»');
				return { kind, nonce: '«authNonce»', used: null };
			// A Safe's current nonce (beside one already used).
			case 'CurrentNonce':
				markers.push(groupInteger(1697, intlOfKey(code as LangKey)));
				return { kind, nonce: '1697' };
			// A batch of allowances: each member with its own amount and its own expiry.
			case 'Allowances':
				// An allowance item and its amount, joined by the locale's Dot separator (ja: 「・」).
				markers.push(k.al1 ?? '«al1» · 5', k.expired, '«al2»', k.never);
				return {
					kind,
					members: [
						{
							asset: asset('«al1»'),
							amount: amount('5'),
							until: { text: '2025-11-24 16:00:00 UTC (1764000000)', never: false },
							expired_at: '2025-11-24 16:00:00 UTC (1764000000)'
						},
						{
							asset: asset('«al2»'),
							amount: amount('max', true),
							until: { text: 'never (the largest uint48)', never: true },
							expired_at: null
						}
					]
				};
			case 'Control':
				markers.push(k.owners);
				return { kind, control: { kind: 'Owners' } };
			case 'ControlWrite':
				markers.push('0x444444…444444', '0x555555…555555', k.impl);
				return {
					kind,
					write: {
						account: SAFE.address,
						slot: { kind: 'SafeImplementation' },
						before: `0x${'44'.repeat(20)}`,
						after: `0x${'55'.repeat(20)}`
					}
				};
			default:
				markers.push(mark);
				return { kind, role: r, text: mark };
		}
	});
	const conds = conditions.map((c) =>
		c === 'AssetsBelongTo'
			? { kind: c, account: SAFE }
			: c === 'AsOfBlock'
				? { kind: c, block: 24000000 }
				: c === 'OnlyWithZoneApproval'
					? { kind: c, zone: '«zone»' }
					: c === 'UsableUntil'
						? { kind: c, text_utc: '«until»' }
						: c === 'OnlyOnceExecuted'
							? { kind: c, account_kind: { kind: 'Safe' } }
							: c === 'PerChannelAbi'
								? { kind: c, channel: '«abi»' }
								: c === 'DelegationStays'
									? { kind: c, delegate: `0x${'66'.repeat(20)}` }
									: { kind: c }
	);
	const line = {
		id: { kind: id },
		slots,
		conditions: conds,
		basis: { kind: 'Inference' },
		sources: [
			{ section: { kind: 'Risks' }, title: 'The core’s own title', within: null, nth: null }
		],
		generic: false
	} as unknown as BriefLine;
	return { line, markers };
}

const CONDITION_MARK: Record<string, RegExp> = {
	AssetsBelongTo: /0x3333…3333|0x333333…333333/,
	AsOfBlock: /24[,.\u00a0\u202f]?000[,.\u00a0\u202f]?000/,
	OnlyWithZoneApproval: /«zone»/,
	UsableUntil: /«until»/,
	OnlyOnceExecuted: /Safe/,
	PerChannelAbi: /«abi»/,
	DelegationStays: /0x666666…666666/
};

const TABLES: [LineKind, Record<string, { slots: string[]; conditions: string[] }>][] = [
	['line', BRIEF_TABLE],
	['overview', OVERVIEW_TABLE],
	['head', HEAD_TABLE]
];

describe('the brief, rendered', () => {
	it('has a template for every id of the three tables, in every locale', () => {
		for (const [code, w] of Object.entries(BRIEF_WORDS)) {
			const of = { line: w.line, overview: w.overview, head: w.head };
			for (const [kind, table] of TABLES) {
				const missing = Object.keys(table).filter((id) => !(id in of[kind]));
				expect(missing, `${code} ${kind} ids without words`).toEqual([]);
				const declared = new Set(Object.values(table).flatMap((x) => x.conditions));
				for (const c of declared) expect(CONDITIONS, c).toContain(c);
			}
		}
	});

	it('the core’s own words only for a finding’s title (TITLED), by design', () => {
		expect([...TITLED].sort()).toEqual(['BadChecksum', 'Finding', 'MinimumBelowRun', 'Unknown']);
		// Lines only: no overview or headline id carries a finding's title.
		for (const id of TITLED) {
			// A finding's title, and (round 19) where an order's proceeds go.
			expect(BRIEF_TABLE[id]?.slots[0], id).toBe('Text.Title');
			// (core, in progress) a finding may also name its target (`Party.Target`).
			for (const s of BRIEF_TABLE[id]?.slots.slice(1) ?? [])
				// (core round 31) another account's movements in a run: whose, which, to whom.
				expect(
					[
						'Proceeds',
						'Party.Target',
						'Count.Contracts',
						'Account.Owner',
						'Balance',
						'Count.Others',
						'Party.Recipient'
					],
					id
				).toContain(s);
			expect(OVERVIEW_TABLE, id).not.toHaveProperty(id);
			expect(HEAD_TABLE, id).not.toHaveProperty(id);
		}
	});

	it('localises every revert kind, skip reason, not-yet reason and protocol note', () => {
		for (const [code, w] of Object.entries(BRIEF_WORDS)) {
			for (const [k, say] of Object.entries(w.revertKind))
				expect(say('X'), `${code} ${k}`).toBeTruthy();
			for (const [k, say] of Object.entries(w.skip)) expect(say, `${code} ${k}`).toBeTruthy();
			for (const [k, say] of Object.entries(w.notYet)) expect(say, `${code} ${k}`).toBeTruthy();
			for (const [k, say] of Object.entries(w.note))
				expect(say('USDC'), `${code} ${k}`).toBeTruthy();
			for (const [k, say] of Object.entries(w.noteShort))
				expect(say('USDC'), `${code} ${k}`).toBeTruthy();
			expect(Object.keys(w.note).sort()).toEqual(Object.keys(w.noteShort).sort());
		}
		// Every locale names the same variants.
		const en = BRIEF_WORDS.en;
		for (const w of Object.values(BRIEF_WORDS)) {
			expect(Object.keys(w.revertKind).sort()).toEqual(Object.keys(en.revertKind).sort());
			expect(Object.keys(w.skip).sort()).toEqual(Object.keys(en.skip).sort());
			expect(Object.keys(w.notYet).sort()).toEqual(Object.keys(en.notYet).sort());
		}
	});

	for (const code of Object.keys(BRIEF_WORDS)) {
		const f = { code, intl: intlOfKey(code as LangKey), native: 'ETH', checking: false };
		for (const [kind, table] of TABLES)
			for (const [id, { slots, conditions }] of Object.entries(table)) {
				it(`${code} ${kind === 'line' ? '' : `${kind} `}${id}: every declared slot and condition is said`, () => {
					const { line, markers } = lineOf(id, slots, conditions, code);
					const reads = new Set<string>();
					const r = renderLine(line, { ...f, reads }, kind);
					// The locale's words, never the core's: a missing template fails here.
					if (TITLED.has(id)) expect(r.verbatim, 'a title without a gloss').toBe(r.unglossed);
					else expect(r.verbatim, 'rendered in the locale’s own words').toBe(false);
					// A headline states what, not how many: its counts are the UI's small number.
					if (kind === 'head')
						for (const k of slots.filter((s) => s.startsWith('Count.')))
							expect(r.text, `${k} in the headline`).not.toMatch(/\b70\d\d\b/);
					// Nothing but the declared roles is read.
					expect(
						[...reads].filter((k) => !slots.includes(k)),
						'undeclared reads'
					).toEqual([]);
					expect(r.text.trim(), 'never nothing').not.toBe('');
					// Said somewhere in the line's block: its sentence or its caption.
					const block = [r.text, ...r.notes].join(' | ');
					// A batch's members are its amounts: the line's own amounts are said by them.
					// The typed changes (`Balance`) are the core's `Text.Change` too; the subjects of
					// NoCodeNow are the addresses with no code: said once.
					const byMembers = [
						...(reads.has('Allowances') ? ['«Amount.Permitted»'] : []),
						...(reads.has('Balance') && markers.includes('«bal»') ? ['«Text.Change»'] : []),
						...(id === 'NoCodeNow' ? ['0x777777…777777'] : [])
					];
					for (const m of markers.filter((x) => !byMembers.includes(x)))
						expect(block, m).toContain(m);
					// The sentence itself carries no bracketed condition.
					expect(r.text).not.toMatch(/（按|（签名|\(in this|\(signature/);
					for (const c of conditions) {
						const said =
							BRIEF_WORDS[code as keyof typeof BRIEF_WORDS].condition[
								c as (typeof CONDITIONS)[number]
							];
						expect(said, c).toBeTypeOf('function');
						if (CONDITION_MARK[c]) expect(block, c).toMatch(CONDITION_MARK[c]);
					}
				});
			}
	}

	// A transaction entered by its hash (`perspective: 'observer'`): every template, every locale,
	// said of the transaction and its sender, never to "you" (the templates' `{@who|…}` selectors).
	for (const code of Object.keys(BRIEF_WORDS)) {
		const f = {
			code,
			intl: intlOfKey(code as LangKey),
			native: 'ETH',
			checking: false,
			perspective: 'observer' as const
		};
		it(`${code}: every template, for an observer, holds no second person`, () => {
			const second = SECOND[code];
			const bad: string[] = [];
			for (const [kind, table] of TABLES)
				for (const [id, { slots, conditions }] of Object.entries(table)) {
					const { line } = lineOf(id, slots, conditions, code);
					const r = renderLine(line, f, kind);
					for (const t of [r.text, r.plain, ...r.notes])
						if (second.test(t)) bad.push(`${kind} ${id}: ${t}`);
					for (const c of conditions) {
						const t = conditionText({ kind: c }, f);
						if (second.test(t)) bad.push(`condition ${c}: ${t}`);
					}
				}
			expect(bad).toEqual([]);
		});
	}

	it('an id or a condition without words says the core’s own, marked', () => {
		const f = { code: 'zh', intl: 'zh-CN', native: 'ETH', checking: false };
		const { line } = lineOf('SomethingNew', [], []);
		const r = renderLine(line, f);
		expect(r.verbatim).toBe(true);
		expect(r.text).toContain('The core’s own title');
		expect(r.text).toContain('原文');
		const odd = renderLine(lineOf('Refused', [], ['ANewCondition']).line, f);
		expect(odd.notes.join(' ')).toContain('ANewCondition');
	});

	it('a finding without plain words is counted, never a bare title', () => {
		const f = { code: 'zh', intl: 'zh-CN', native: 'ETH', checking: false };
		const { line } = lineOf('Finding', ['Text.Title'], []);
		expect(renderLine(line, f).unglossed).toBe(true);
	});
});

describe('everyday approvals do not read like thefts', () => {
	const f = { code: 'zh', intl: 'zh-CN', native: 'ETH', checking: false, asset: 'USDT' };
	const note = {
		id: { kind: 'Permit2MovesOnlyWhatOwnersGrant' },
		text: 'Permit2 moves only what owners grant',
		source: 'Uniswap docs',
		code_matches: true,
		basis: { kind: 'Claim' }
	};
	const listed = (code: string) =>
		({
			id: { kind: 'CounterpartyListed' },
			slots: [
				{
					kind: 'Party',
					role: { kind: 'Subject' },
					party: party(
						'Permit2',
						'Spender',
						{ kind: 'Listed', code: { kind: code } },
						{
							name: 'Permit2',
							kind: { kind: 'KnownProtocol' },
							basis: {},
							code: { kind: code },
							code_basis: null,
							role_note: note
						}
					)
				}
			],
			conditions: [],
			basis: { kind: 'Inference' },
			sources: [],
			generic: false
		}) as unknown as BriefLine;

	it('a listed protocol with its code as published reads its role note', () => {
		const r = renderLine(listed('Matches'), f);
		// One short line; the protocol's role is what it means, opened on demand.
		expect(r.text).toBe('对方是 Permit2 · 代码与它公开发布的一致');
		expect(r.means).toContain('Permit2 是多个应用共用的授权合约');
		expect(r.means).toContain('USDT');
	});

	it('a listed address whose code differs says so, and no role note', () => {
		const r = renderLine(listed('Differs'), f);
		expect(r.text).toContain('读到的代码与记录的不一致');
		expect(r.means ?? '').not.toContain('共用的授权合约');
	});

	it('says where an order’s proceeds go: amount, share, recipient', () => {
		for (const code of ['zh', 'en']) {
			const { line } = lineOf('Finding', ['Text.Title', 'Proceeds'], [], code);
			const f = { code, intl: intlOfKey(code as LangKey), native: 'ETH', checking: false };
			const said = [renderLine(line, f).text, ...renderLine(line, f).notes].join(' | ');
			expect(said).toContain('«proceed» «fee»');
			expect(said).toContain('0.01%');
			expect(said).toContain('«feeTo»');
			expect(said).toContain(code === 'zh' ? '付给' : 'to «feeTo»');
		}
	});

	it('a Safe’s assets are the Safe’s, never "your"', () => {
		const lead = {
			...lineOf('Revoke', [], []).line,
			slots: [
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('LBTC'), owner: SAFE },
				{ kind: 'Party', role: { kind: 'Spender' }, party: party(null as never, 'Spender') }
			]
		} as unknown as BriefLine;
		const zh = renderLine(lead, f).text;
		expect(zh).toContain('Safe 0x333333…333333 的 LBTC');
		expect(zh).not.toContain('你的');
		const en = renderLine(lead, { ...f, code: 'en', intl: 'en' }).text;
		expect(en).toContain('the Safe 0x333333…333333’s LBTC');
	});

	it('a failing transaction says so first, with the contract’s own error', () => {
		const line = {
			...lineOf('Reverts', [], ['InThisSimulation']).line,
			slots: [{ kind: 'Revert', revert: { kind: 'ErrorString' }, text: 'TF' }]
		} as unknown as BriefLine;
		const r = renderLine(line, f);
		expect(r.text).toBe('按当前链上状态模拟，这笔交易会失败：合约给出的原因“TF”。');
		expect(r.notes).toEqual(['按这次模拟']);
	});

	it('the headline tags its party by how Elume knows it', () => {
		const lead = {
			...lineOf('AllowUnlimited', [], []).line,
			slots: [
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('USDC'), owner: SIGNER },
				{
					kind: 'Party',
					role: { kind: 'Spender' },
					party: party('0x9Eb5F8…4e8881', 'Spender', { kind: 'Unnamed' })
				}
			]
		} as unknown as BriefLine;
		expect(renderLine(lead, { ...f, tag: true }).text).toContain('〔Elume 不认识〕');
		expect(renderLine(lead, f).text).not.toContain('〔');
	});
});

describe('a token with no name or symbol', () => {
	const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
	const unnamed = { ...asset(null as never), address: USDC };
	const lineWith = (id: string, owner: unknown = SIGNER) =>
		({
			...lineOf(id, [], []).line,
			slots: [
				{ kind: 'Party', role: { kind: 'Spender' }, party: party('0x7A3B…7a8b', 'Spender') },
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: unnamed, owner }
			]
		}) as unknown as BriefLine;
	const zh = { code: 'zh', intl: 'zh-CN', native: 'ETH', checking: false };
	const en = { ...zh, code: 'en', intl: 'en' };

	it('is a balance by its address: never "your the token at 0x…"', () => {
		const line = lineWith('CanTakeAllUntilRevoked');
		expect(renderLine(line, en).text).toBe(
			'0x7A3B…7a8b can take all of your tokens at 0xA0b869…06eB48 at any time, until it is revoked.'
		);
		expect(renderLine(line, zh).text).toBe(
			'0x7A3B…7a8b 随时可以转走你在 0xA0b869…06eB48 这个代币里的全部余额，直到撤销。'
		);
		for (const id of ['CanTakeAllUntilRevoked', 'RevokedCannotMove', 'AllowUnlimited']) {
			const said = renderLine(lineWith(id), en).text;
			expect(said).not.toMatch(/your the token|all the token/);
			expect(said).toContain('tokens at 0xA0b869…06eB48');
		}
		expect(renderLine(lineWith('RevokedCannotMove'), zh).text).toContain(
			'你在 0xA0b869…06eB48 这个代币里的余额'
		);
	});

	it('in a list of tokens it is "the token at 0x…", a balance: never "all your the token at 0x…"', () => {
		const two = (id: string) =>
			({
				...lineOf(id, [], []).line,
				slots: [
					{ kind: 'Party', role: { kind: 'Spender' }, party: party('0x7A3B…7a8b', 'Spender') },
					{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('WETH'), owner: SIGNER },
					{ kind: 'Asset', role: { kind: 'Permitted' }, asset: unnamed, owner: SIGNER },
					{ kind: 'Amount', role: { kind: 'Permitted' }, amount: amount('max', true) }
				]
			}) as unknown as BriefLine;
		for (const id of ['MaySpendAllUntilRevoked', 'AllowManyUnlimited', 'AllowMany']) {
			const e = renderLine(two(id), en, 'overview').text;
			expect(e, id).not.toMatch(/your the|all the token|your tokens at/);
			expect(e, id).toContain('the token at 0xA0b869…06eB48');
			const z = renderLine(two(id), zh, 'overview').text;
			expect(z, id).not.toContain('地址 0xA0b869…06eB48 上的代币');
			expect(z, id).toContain('位于 0xA0b869…06eB48 的代币');
		}
		expect(renderLine(two('MaySpendAllUntilRevoked'), en, 'overview').text).toBe(
			'0x7A3B…7a8b can take all of your balance of WETH and the token at 0xA0b869…06eB48 at any time, until it is revoked.'
		);
		// A grant read back from the run: "unlimited tokens at 0x…".
		const run = {
			...lineOf('RunGrants', [], []).line,
			slots: [
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: unnamed, owner: SIGNER },
				{ kind: 'Amount', role: { kind: 'Permitted' }, amount: amount('max', true) }
			]
		} as unknown as BriefLine;
		expect(renderLine(run, en, 'overview').text).toBe(
			'Grant in effect: an unlimited amount of the token at 0xA0b869…06eB48.'
		);
	});

	it('a Safe’s balance of it is the Safe’s', () => {
		const line = lineWith('CanTakeAllUntilRevoked', SAFE);
		expect(renderLine(line, en).text).toContain(
			'all of the Safe 0x333333…333333’s tokens at 0xA0b869…06eB48'
		);
		expect(renderLine(line, zh).text).not.toContain('你');
	});
});

describe('a listed protocol whose code matches: what it can move, as its role says', () => {
	it('CanMoveOnlyAs reads the note in one line; the full note opens', () => {
		const line = {
			...lineOf('CanMoveOnlyAs', [], []).line,
			slots: [
				{ kind: 'Party', role: { kind: 'Spender' }, party: party('Permit2', 'Spender') },
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('USDT'), owner: SIGNER },
				{ kind: 'Amount', role: { kind: 'Permitted' }, amount: amount('max', true) },
				{ kind: 'Note', note: { kind: 'Permit2MovesOnlyWhatOwnersGrant' } }
			]
		} as unknown as BriefLine;
		const r = renderLine(line, {
			code: 'zh',
			intl: 'zh-CN',
			native: 'ETH',
			checking: false,
			asset: 'USDT'
		});
		expect(r.text).toBe(
			'Permit2 不会自行拿走你的 USDT：只有你在 Permit2 里另外授权某个应用（授权额度或签名许可），它才替那个应用转出，且不超过你在那里给的额度。'
		);
		expect(r.text).not.toMatch(/转走你全部/);
		expect(r.means).toContain('多个应用共用的授权合约');
	});
});

describe('shared with the server', () => {
	it('imports nothing from the interface, Svelte or the i18n runtime', async () => {
		const fs = await import('node:fs');
		const path = await import('node:path');
		const walk = (dir: string): string[] =>
			fs
				.readdirSync(dir, { withFileTypes: true })
				.flatMap((d) =>
					d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]
				);
		for (const file of [...walk('src/lib/brief'), ...walk('src/lib/format')]) {
			if (!file.endsWith('.ts') || file.endsWith('.spec.ts')) continue;
			const source = fs.readFileSync(file, 'utf8');
			expect(source, file).not.toMatch(/from\s+['"][^'"]*(\/ui\/|svelte|\.svelte|index\.svelte)/);
		}
	});
});

describe('grouped lines', () => {
	it('several no-code addresses are one line with how many, the addresses on demand', () => {
		const line = {
			id: { kind: 'NoCodeNow' },
			slots: ['0xaaaa', '0xbbbb', '0xcccc'].map((a) => ({
				kind: 'Party',
				role: { kind: 'Subject' },
				party: { address: null, role: { kind: 'Recipient' }, name: a, identity: null, known: null }
			})),
			conditions: [],
			basis: { kind: 'Inference' },
			sources: [],
			generic: false,
			restates_lead: false
		} as unknown as BriefLine;
		const r = renderLine(line, { code: 'zh', intl: 'zh-CN', native: 'ETH', checking: false });
		expect(r.text).toContain('3 个地址在这个区块上还没有合约代码');
		expect(r.means).toBe('0xaaaa、0xbbbb、0xcccc');
	});
});

describe('③ and ④ headlines state conclusions', () => {
	const head = (id: string, slots: unknown[], conditions: unknown[] = []) =>
		({ id: { kind: id }, slots, conditions }) as unknown as BriefLine;
	const declared = (what: unknown) => ({ kind: 'Declared', what });
	const inferred = (what: unknown) => ({ kind: 'Inferred', what });
	const count = (role: string, n: number) => ({ kind: 'Count', role: { kind: role }, count: n });
	const f = (code: string) => ({
		code,
		intl: intlOfKey(code as LangKey),
		native: 'ETH',
		checking: false
	});
	// approve-permit2's ③, as round 16 sends it.
	const usdt = head('Declared', [
		declared({ kind: 'Descriptor', standing: { kind: 'NoneRegistered' } }),
		declared({ kind: 'Sources', standing: { kind: 'ChannelSays', channel: 'Sourcify' } }),
		declared({ kind: 'Name', name: 'TetherToken', identity: { kind: 'ContractName' } }),
		declared({
			kind: 'Lists',
			coverage: { kind: 'Listed' },
			on: ['Uniswap Labs Default'],
			blocked: []
		}),
		count('Statements', 26)
	]);

	it('③ leads with what is declared: who serves the source, its name, the lists', () => {
		const en = renderLine(usdt, f('en'), 'head');
		expect(en.text).toBe(
			'Sourcify serves its source, which names it TetherToken; the list Uniswap Labs Default names it'
		);
		// That nothing is registered is a caption, never the lead; the count is the UI's.
		expect(en.notes).toContain('no ERC-7730 descriptor is registered for it');
		expect(en.text).not.toMatch(/26|ERC-7730/);
		const zh = renderLine(usdt, f('zh'), 'head');
		expect(zh.text).toBe(
			'Sourcify 提供了它的源码，合约名 TetherToken；Uniswap Labs Default 收录了它'
		);
	});

	it('③ says how many third-party claims there are; "nothing declared" only for an empty layer', () => {
		const line = head('Declared', [declared({ kind: 'Claims', count: 3 }), count('Statements', 3)]);
		expect(renderLine(line, f('en'), 'head').text).toBe('3 claims from third parties');
		expect(renderLine(line, f('zh'), 'head').text).toBe('有 3 条来自第三方的说法');
		expect(renderLine(head('NothingDeclared', []), f('zh'), 'head').text).toBe(
			'没有第三方对它作出声明'
		);
	});

	it('③ a block list naming the contract leads', () => {
		const line = head('Declared', [
			declared({ kind: 'Sources', standing: { kind: 'ChannelSays', channel: 'Sourcify' } }),
			declared({ kind: 'Lists', coverage: { kind: 'Listed' }, on: [], blocked: ['OFAC SDN'] })
		]);
		expect(renderLine(line, f('en'), 'head').text).toMatch(/^The list OFAC SDN \(block lists\)/);
		expect(renderLine(line, f('zh'), 'head').text).toMatch(/^它在黑名单上：OFAC SDN；/);
	});

	it('④ says what is inferred, and from whose ABI', () => {
		const line = head(
			'Inferred',
			[
				inferred({ kind: 'RequestKind' }),
				inferred({ kind: 'CallNamed', name: 'subscribe', by: { kind: 'ChannelAbi' } }),
				inferred({ kind: 'Other', count: 1 }),
				count('Statements', 7),
				count('Cited', 0)
			],
			[{ kind: 'PerChannelAbi', channel: 'Sourcify' }]
		);
		const en = renderLine(line, f('en'), 'head');
		expect(en.text).toBe('The call is read as subscribe, with the ABI Sourcify serves');
		// The channel is said once: not repeated as the condition's caption.
		expect(en.notes.join(' | ')).not.toContain('read with the ABI Sourcify serves');
		expect(en.notes).toContain('1 other inference');
		expect(renderLine(line, f('zh'), 'head').text).toBe(
			'按 Sourcify 提供的 ABI，这次调用读作 subscribe'
		);
	});

	it('every declaration and inference kind has words in every locale', () => {
		const all: unknown[] = [
			...[
				{ kind: 'Registry', attested: true },
				{ kind: 'Registry', attested: false },
				{ kind: 'SelectorTemplate' },
				{ kind: 'ListedToken' },
				{ kind: 'NoneRegistered' },
				{ kind: 'NotRendered' }
			].map((standing) => ({ kind: 'Descriptor', standing })),
			...[
				{ kind: 'Reproduced', channel: 'Sourcify' },
				{ kind: 'ChannelSays', channel: 'Blockscout' },
				{ kind: 'NotFound' },
				{ kind: 'NotChecked', why: 'w' }
			].map((standing) => ({ kind: 'Sources', standing })),
			...['KnownProtocol', 'ContractName', 'Ens', 'SelfDeclared'].map((k) => ({
				kind: 'Name',
				name: 'N',
				identity: { kind: k }
			})),
			...['Listed', 'OnNoList', 'NotOnLoadedLists', 'NoListEnabled'].map((k) => ({
				kind: 'Lists',
				coverage: { kind: k },
				on: [],
				blocked: []
			})),
			{ kind: 'TokensNameThemselves', count: 1 },
			{ kind: 'ExplorerProfiles', parties: 2 },
			{ kind: 'Claims', count: 3 }
		];
		const kinds: unknown[] = [
			...['ElumeTable', 'SignatureDatabase', 'ChannelAbi', 'ReproducedAbi', 'ListedCode'].map(
				(k) => ({ kind: 'CallNamed', name: 'fn', by: { kind: k } })
			),
			{ kind: 'ReadFromSelector' },
			{ kind: 'RequestKind' },
			{ kind: 'RunReading' },
			{ kind: 'Other', count: 1 }
		];
		for (const [code, w] of Object.entries(BRIEF_WORDS)) {
			const said = new Set<string>();
			for (const d of all) {
				const t = w.declaration(d as never);
				expect(t, `${code} ${JSON.stringify(d)}`).toMatch(/\S/);
				expect(t).not.toMatch(/undefined|\[object/);
				said.add(t);
			}
			// Each one its own words.
			expect(said.size, code).toBe(all.length);
			for (const i of kinds) expect(w.inference(i as never, 'Sourcify')).not.toMatch(/undefined/);
		}
		expect(BRIEF_WORDS.en.declaration({ kind: 'TokensNameThemselves', count: 1 })).toBe(
			'one token’s name comes only from the token itself'
		);
		expect(BRIEF_WORDS.en.inference({ kind: 'Other', count: 1 }, undefined)).toBe(
			'1 other inference'
		);
	});
});

describe('a party a list names: its publisher’s claim', () => {
	it('CounterpartyOnList names the list and whose claim it is', () => {
		const line = {
			id: { kind: 'CounterpartyOnList' },
			slots: [
				{
					kind: 'Party',
					role: { kind: 'Subject' },
					party: party('MultiSendCallOnly 1.4.1', 'Target', {
						kind: 'OnList',
						lists: ['Safe deployments'],
						publishers: ['Safe']
					})
				}
			],
			conditions: [],
			basis: { kind: 'Claim', source: 's' },
			sources: [],
			generic: false
		} as unknown as BriefLine;
		const f = { code: 'en', intl: 'en', native: 'ETH', checking: false };
		const en = renderLine(line, f);
		expect(en.verbatim).toBe(false);
		expect(en.text).toBe(
			'The other side is MultiSendCallOnly 1.4.1 · named by the list Safe deployments, Safe’s claim'
		);
		const zh = renderLine(line, { ...f, code: 'zh', intl: 'zh-CN' });
		expect(zh.text).toBe('对方是 MultiSendCallOnly 1.4.1 · 名字来自 Safe 部署列表，是 Safe 的说法');
		expect(renderLine(line, { ...f, tag: true }, 'line').verbatim).toBe(false);
	});
});

describe('English as a native reader writes it', () => {
	const f = { code: 'en', intl: 'en', native: 'ETH', checking: false, asset: 'USDT' };
	it('one of a thing is singular', () => {
		const w = BRIEF_WORDS.en.role;
		expect(w['Count.Others']('1')).toBe('1 other action, in the steps below');
		expect(w['Count.Others']('2')).toBe('2 other actions, in the steps below');
		expect(w['Count.Statements']('1')).toBe('1 statement');
		expect(w['Count.Args']('1')).toBe('1 argument');
	});

	it('Permit2’s later sentence reads as a sentence', () => {
		const line = {
			...lineOf('MayMoveOnlyAs', [], []).line,
			slots: [
				{ kind: 'Party', role: { kind: 'Spender' }, party: party('Permit2', 'Spender') },
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('USDT'), owner: SIGNER },
				{ kind: 'Amount', role: { kind: 'Permitted' }, amount: amount('max', true) },
				{ kind: 'Note', note: { kind: 'Permit2MovesOnlyWhatOwnersGrant' } }
			]
		} as unknown as BriefLine;
		const r = renderLine(line, f, 'overview');
		expect(r.text).toBe(
			'Permit2 does not take your USDT on its own: it moves it only for an app you also approve inside Permit2 (an allowance or a signed permit), up to what you approve there.'
		);
		expect(r.means).toContain('only within an allowance or a signed permit you gave that app');
	});
});

describe('the overview’s answers, from #lib/brief alone', () => {
	it('an answer that does not happen says so once', async () => {
		const { renderOverview } = await import('./index.ts');
		const line = {
			id: { kind: 'SendAsset' },
			slots: [
				{ kind: 'Asset', role: { kind: 'Give' }, asset: asset('USDC'), owner: SIGNER },
				{ kind: 'Amount', role: { kind: 'Give' }, amount: amount('5') }
			],
			conditions: [],
			happens: false
		} as never;
		const f = { code: 'zh', intl: 'zh-CN', native: 'ETH', checking: false };
		expect(renderOverview(line, f).notes[0]).toBe('这是请求想做的；按这次模拟它不会发生');
		const happens = { ...(line as object), happens: true } as never;
		expect(renderOverview(happens, f).notes).not.toContain('这是请求想做的；按这次模拟它不会发生');
	});
});
