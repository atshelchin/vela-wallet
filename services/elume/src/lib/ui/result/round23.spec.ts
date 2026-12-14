/**
 * Core round 23 on the card and the steps, through the replay helper (blind4, blind5, expert,
 * expert3, trial and showcase recordings), in both locales: each new typed detail and field on a
 * real recorded case, the new brief ids and roles, and the EIP-3009 attention rule. A variant no
 * recorded case reaches is listed at the end (wording only, from its type; no case is invented).
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BriefLine, Report } from '#lib/core/inspect.ts';
import { replayReport } from '#lib/explain/fixtures/replay.ts';
import { renderLine } from '#lib/brief/index.ts';
import { cardFor, cardText, formatOf, rowsFor } from './fixtures.ts';
import { attentionOf, wholeBalanceTransfer } from './attention.ts';
import { readBeforeToday, signerDelegationOf } from './digest.ts';
import { cleaningText, displayIntentParts, type Card } from './card.ts';
import { detailText, type StatementDetail } from './details.ts';

const CASES: [string, string][] = [
	['blind4', 'r24b-eip7702-valid-auth-self-sponsored'],
	['blind4', 'r25-eip7702-bare-authorization'],
	['blind4', 'r09-seaport-nft-for-1wei-zone'],
	['blind4', 'r10-safe-exec-delegatecall-unverified'],
	['blind4', 'r19-comet-allow-manager'],
	['expert3', '20b-7702-auth-valid-sig-other-authority'],
	['expert', '17-typed-no-chainid'],
	['blind5', 'x04-huge-calldata'],
	['blind5', 'n09c-seaport-dutch-decline-to-zero'],
	['blind5', 'n16-ecrecover-precompile-value'],
	['blind5', 'n20b-7702-type4-unsigned-auth-known-impl'],
	['blind5', 'n23-safemessage-opaque'],
	['blind5', 'n07-usdc-3009-transfer'],
	['blind5', 'n07b-usdc-3009-receive'],
	['trial', 'lido-stake'],
	['trial', 'aave-borrow'],
	['showcase', 'uniswapx-order'],
	['showcase', 'eip7702-batch-approve-2025']
];
const reports: Record<string, Report> = {};
beforeAll(async () => {
	for (const [set, id] of CASES) reports[id] = await replayReport(set, id);
}, 600_000);

const CODES = ['zh', 'en'] as const;
const card = (id: string, code: LangKey): Card => cardFor(reports[id], code)!;
const row = (c: Card, key: string) => {
	const r = c.rows.find((x) => x.key === key);
	// The 内容 row left out because the lead says it (u23 D2): the lead and its captions.
	const lead = key === 'what' && c.lead ? [c.lead.answer.text, ...c.lead.notes].join(' · ') : '';
	if (!r) return lead;
	return r
		? cardText({ ...c, title: '', points: [], lead: null, rows: [r] })
				.slice(1)
				.join(' ')
				.replace(/^[^|]*\| /, '') + (lead ? ` ${lead}` : '')
		: '';
};
/** The steps' rows of a typed kind, as the page words them: "label = value". */
const typed = (id: string, kind: StatementDetail['kind'], code: LangKey) =>
	rowsFor(reports[id], code)
		.filter((s) => s.row.typed?.kind === kind)
		.map((s) => `${s.worded.label.text} = ${s.worded.value?.text ?? ''}`);
const one = (id: string, kind: StatementDetail['kind'], code: LangKey) => {
	const all = [...new Set(typed(id, kind, code))];
	expect(all.length, `${id} ${kind} ${code}`).toBeGreaterThan(0);
	return all;
};
/** A step row is the shell's words, never the core's English, in Chinese. */
const ENGLISH = /\b(the|is|are|of|and|not|from|with)\b/;

describe('EIP-7702: who signed, the delegate replaced, a chain-0 nonce', () => {
	it('r24b: the signer is the sender; its current delegate is replaced (内容 says which)', () => {
		expect(one('r24b-eip7702-valid-auth-self-sponsored', 'AuthorizationSigner', 'zh')).toEqual([
			'委托授权 1 的签名者 = 0xf39Fd6…b92266，就是发送方。'
		]);
		expect(one('r24b-eip7702-valid-auth-self-sponsored', 'AuthorizationSigner', 'en')).toEqual([
			'Authorization 1 signed by = 0xf39Fd6…b92266, the sender.'
		]);
		expect(row(card('r24b-eip7702-valid-auth-self-sponsored', 'zh'), 'what')).toBe(
			'你要让 0x9622…7242 上的代码控制你的账户，替换掉它现在运行的 0x8A67…408A 的代码。'
		);
		expect(row(card('r24b-eip7702-valid-auth-self-sponsored', 'en'), 'what')).toBe(
			'You hand control of your account to the code at 0x9622…7242 instead of 0x8A67…408A’s, which it runs now.'
		);
	});
	it('n20b: a known delegate replacing the current one, named on 内容', () => {
		expect(row(card('n20b-7702-type4-unsigned-auth-known-impl', 'zh'), 'what')).toContain(
			'替换掉它现在运行的 0x5A7F…6f6d 的代码'
		);
		expect(row(card('n20b-7702-type4-unsigned-auth-known-impl', 'en'), 'what')).toContain(
			'instead of 0x5A7F…6f6d’s, which it runs now'
		);
	});
	it('20b: signed by another account than the sender: it delegates that account', () => {
		expect(one('20b-7702-auth-valid-sig-other-authority', 'AuthorizationSigner', 'zh')).toEqual([
			'委托授权 1 的签名者 = 0xAe72A4…26e4A8，不是发送方：它委托的是这个账户，不是发送方的账户。'
		]);
		expect(one('20b-7702-auth-valid-sig-other-authority', 'AuthorizationSigner', 'en')).toEqual([
			'Authorization 1 signed by = 0xAe72A4…26e4A8, not the sender: it delegates that account, not the sender’s.'
		]);
	});
	it('r24b: the signer’s own delegation is the typed overview slot (SignerDelegated worded)', () => {
		const r = reports['r24b-eip7702-valid-auth-self-sponsored'];
		expect(
			(r.overview as unknown as { signer_delegation: { delegate: string } }).signer_delegation
				.delegate
		).toBe('0x8A67B5020eE254eF48e3B6a04927F39bAf7e408A');
		expect(signerDelegationOf(r)).toMatchObject({
			delegate: '0x8A67B5020eE254eF48e3B6a04927F39bAf7e408A',
			grade: 'fact',
			block: '26463964'
		});
		// 内容 names it as the delegate replaced: the quiet line under 你 is not said again.
		expect(card('r24b-eip7702-valid-auth-self-sponsored', 'zh').signerDelegate).toBeNull();
		expect(card('r19-comet-allow-manager', 'zh').signerDelegate?.address).toBe(
			'0x5A7FC11397E9a8AD41BF10bf13F22B0a63f96f6d'
		);
		expect(one('r24b-eip7702-valid-auth-self-sponsored', 'SignerDelegated', 'zh')).toEqual([
			'签名者的账户已委托代码（EIP-7702） = 0xf39Fd6…b92266 运行的是 0x8A67B5…7e408A 的代码（区块 26,463,964）。'
		]);
		expect(one('r24b-eip7702-valid-auth-self-sponsored', 'SignerDelegated', 'en')).toEqual([
			'The signer’s account is delegated (EIP-7702) = 0xf39Fd6…b92266 runs 0x8A67B5…7e408A’s code at block 26,463,964.'
		]);
	});
	it('r25: a chain-0 tuple’s nonce stands on the chain read, said so; never “signed for”', () => {
		const zh = one('r25-eip7702-bare-authorization', 'AuthorizationNonce', 'zh');
		expect(zh.join(' ')).toContain(
			'这份授权写的 nonce 是 0；账户当前的 nonce 没能确定（不知道签名者是谁，或没有读到它的 nonce），所以不知道它能否生效。这是链 1 上的情况；这份授权在每条链上都有效，在别的链上可能不同。'
		);
		const en = one('r25-eip7702-bare-authorization', 'AuthorizationNonce', 'en');
		expect(en.join(' ')).toContain(
			'Its nonce is 0; the account’s nonce is not determined (its signer is not known, or its nonce was not read), so whether it can take effect is not known. This is on chain 1;'
		);
		expect(en.join(' ')).not.toContain('signed for');
	});
});

describe('Seaport: a zone per version, a price falling to zero', () => {
	it('r09: a Seaport 1.6 zone with no code: only the zone itself can fulfil', () => {
		const zh = one('r09-seaport-nft-for-1wei-zone', 'ZoneWithoutCode', 'zh').join(' ');
		expect(zh).toContain('按 Seaport 1.6 公开的代码');
		expect(zh).toContain('下单人也不例外');
		const en = one('r09-seaport-nft-for-1wei-zone', 'ZoneWithoutCode', 'en').join(' ');
		expect(en).toContain('every fulfilment it does not send itself, the offerer’s included');
	});
	it('n09c: the risk and the price at the block, in ETH (the zero address: the native coin)', () => {
		expect(one('n09c-seaport-dutch-decline-to-zero', 'DutchAuction', 'zh')).toEqual([
			// Times in the reader's zone with its offset (UTC in a test, as a first server render),
			// spaced from the Chinese around them by the typography pass (zh house style).
			'有一项价格会降到零 = 这张单要求成交方支付的第 1 项，从 2023年11月14日 22:13（UTC）的 50 ETH 逐渐降到 2030年3月17日 17:46（UTC）的 0 ETH：越接近结束时成交，这一项付得越少，最后几乎为零。',
			'要求支付的第 1 项在区块 26,466,408 时的数量 = 按区块 26,466,408 的时间（2026年11月21日 22:16（UTC））算是 26.17515125 ETH；它从 2023年11月14日 22:13（UTC）的 50 ETH 变到 2030年3月17日 17:46（UTC）的 0 ETH，到那时为零。'
		]);
		expect(one('n09c-seaport-dutch-decline-to-zero', 'DutchAuction', 'en')).toEqual([
			'A price falls to zero = Consideration item 1 falls from 50 ETH to 0 ETH between Nov 14, 2023, 22:13 UTC and Mar 17, 2030, 17:46 UTC: filled near its end, it pays (almost) nothing.',
			'Price of consideration item 1 at block 26,466,408 = 26.17515125 ETH at the time of block 26,466,408 (Nov 21, 2026, 22:16 UTC); it moves from 50 ETH at Nov 14, 2023, 22:13 UTC to 0 ETH at Mar 17, 2030, 17:46 UTC, where it is zero.'
		]);
	});
});

describe('UniswapX: a fee, not a share of the proceeds', () => {
	it('the 0.01% output is a fact with its amounts in WETH; no point raised for it', () => {
		expect(one('uniswapx-order', 'ProceedsShare', 'zh')).toEqual([
			'付给另一个地址的手续费 = 至少 0.00125329733603271 WETH 付给 0xfb79eb…817804，占订单这种代币总付出的 0.01%（你至少收到 12.531720062991069298 WETH）：不超过 1%，其余付给你，所以是手续费，不是分走一部分收益。'
		]);
		expect(one('uniswapx-order', 'ProceedsShare', 'en')).toEqual([
			'A fee output to another address = At least 0.00125329733603271 WETH goes to 0xfb79eb…817804, 0.01% of what the order pays in that token (you get at least 12.531720062991069298 WETH): 1% or less, the rest paid to you, so a fee, not a share of the proceeds.'
		]);
		for (const code of CODES) expect(card('uniswapx-order', code).points).toEqual([]);
	});
});

describe('calldata, a precompile, typed data a contract checks, a Safe message', () => {
	it('x04: bytes after every argument shown', () => {
		expect(one('x04-huge-calldata', 'TrailingBytes', 'zh')).toEqual([
			// Worded as the steps show it (rows.ts `wordRow`: the core's message first).
			'参数后面还有没被显示的字节 = 调用数据在渲染读取的所有参数之后还有 119,936 个字节：该地址上的代码可以读取它们，这里没有任何地方显示它们的内容。'
		]);
		expect(one('x04-huge-calldata', 'TrailingBytes', 'en')).toEqual([
			'Bytes after the arguments that no rendering shows = 119,936 bytes of the calldata follow every argument the rendering reads: the code at the address can read them, and nothing here shows what they hold.'
		]);
	});
	it('n16: value sent to a precompile is the point (ValueToPrecompile), said once', () => {
		const zh = card('n16-ecrecover-precompile-value', 'zh');
		expect(zh.points.map((p) => p.text)).toEqual([
			'你要把 1 ETH 转给预编译合约 ecrecover 0x0000000000000000000000000000000000000001：那里运行协议内置代码，不能部署别的代码，转给它的币取不回来。'
		]);
		expect(card('n16-ecrecover-precompile-value', 'en').points.map((p) => p.text)).toEqual([
			'You send 1 ETH to the precompile ecrecover 0x0000000000000000000000000000000000000001: built-in code runs there, nothing can be deployed there, and what is sent to it cannot be recovered.'
		]);
		expect(zh.precompile).toBeNull();
	});
	it('17 (SignForContract) and n23 (ApproveSafeMessage) lead the brief with their own reading', () => {
		const lead = (id: string, code: LangKey) =>
			renderLine(reports[id].brief.lead as BriefLine, formatOf(reports[id], code)).text;
		expect(lead('17-typed-no-chainid', 'zh')).toBe(
			'这是给 0x123456…567890 的 Order 签名；它拿到签名后会做什么，这里没有读取。'
		);
		expect(lead('17-typed-no-chainid', 'en')).toBe(
			'This is a signature for 0x123456…567890 (its type: Order); what that contract does with the signature once it has it is not read here.'
		);
		expect(lead('n23-safemessage-opaque', 'zh')).toBe(
			'Safe 会把这条消息视为已签署（门槛 1 / 1 位所有者）。'
		);
		expect(lead('n23-safemessage-opaque', 'en')).toBe(
			'The Safe will treat this message as signed (threshold 1 of 1 owner).'
		);
	});
});

describe('sources, the called function, where the chain was read', () => {
	it('lido: the channels and the sources, as the channel has them today', () => {
		expect(one('lido-stake', 'SourceChannels', 'zh')).toContain(
			'实现合约 · 源码渠道 = Sourcify：称已验证（exact_match） · Blockscout：没有询问（渠道今天的答复）'
		);
		expect(one('lido-stake', 'SourcesFound', 'zh')).toContain(
			'实现合约 · 源码 = Sourcify 上的 contracts/0.4.24/Lido.sol:Lido，Solidity，编译器 0.4.24+commit.e67f0147（渠道今天的答复）'
		);
		expect(one('lido-stake', 'SourcesFound', 'en')).toContain(
			'Implementation · Sources = contracts/0.4.24/Lido.sol:Lido on Sourcify, Solidity, compiler 0.4.24+commit.e67f0147 (as the channel has it today)'
		);
	});
	it('lido: read just before its transaction, the block’s earlier ones not applied to the contract reads', () => {
		expect(one('lido-stake', 'ReadAt', 'zh')).toContain(
			'读取于 = 区块 26,462,611 之后的状态（0xe214c37b…615434），不是紧接在交易 0x66741e50…129741 之前（区块 26,462,612 中的第 145 笔）：同一区块里排在它前面的 144 笔交易没有应用。'
		);
		expect(one('lido-stake', 'ReadAt', 'en')).toContain(
			'Read at = The state after block 26,462,611 (0xe214c37b…615434), not just before transaction 0x66741e50…129741 (index 144 of block 26,462,612): the 144 transactions before it in that block are not applied.'
		);
	});
	it('r10: the function and the arguments from a channel’s ABI: its claim, not reproduced', () => {
		const zh = one('r10-safe-exec-delegatecall-unverified', 'CalledFunction', 'zh').join(' ');
		expect(zh).toContain(
			'来自实现合约的 ABI。这个函数签名的哈希确实是 0x6a761202，但这份 ABI 只是 Sourcify 的说法，没有在这里复现。'
		);
		expect(one('r10-safe-exec-delegatecall-unverified', 'ArgumentsDecoded', 'zh')).toEqual([
			'参数（按 Sourcify 的 ABI） = 在这里用 Sourcify 提供的 ABI 解码，这份 ABI 没有在这里复现：参数的类型和名称是它的说法。'
		]);
		expect(one('r10-safe-exec-delegatecall-unverified', 'ArgumentsDecoded', 'en')).toEqual([
			'Arguments, per Sourcify’s ABI = Decoded here with the ABI Sourcify serves, which was not reproduced here: the parameter types and names are its claim.'
		]);
	});
	it('r24b: the profile rows and gaps in the locale, from the profile’s typed fields', () => {
		const zh = [
			...one('r24b-eip7702-valid-auth-self-sponsored', 'ProfileRow', 'zh'),
			...one('r24b-eip7702-valid-auth-self-sponsored', 'ProfileGap', 'zh')
		];
		expect(zh).toEqual(
			expect.arrayContaining([
				'存在时长 = 创建于区块 26,463,964 之前 640 天（4,589,756 个区块）',
				'部署者 = 0x0fa09C…2a6d2e 发送了创建交易',
				'地址概况 = 代码：合约（172 字节代码）',
				'地址概况 = 部署者 0x0fa09C…2a6d2e：nonce：已发出 48 笔交易',
				'地址概况 = 部署者 0x0fa09C…2a6d2e：原生币余额：0.084442621551302558 ETH',
				'地址概况 = 区块浏览器上的名称未知：提供方没有这条记录'
			])
		);
		for (const t of zh) expect(t, t).not.toMatch(ENGLISH);
		expect(one('r24b-eip7702-valid-auth-self-sponsored', 'ProfileRow', 'en')).toEqual(
			expect.arrayContaining(['age = created 640 days (4,589,756 blocks) before block 26,463,964'])
		);
	});
});

describe('names, descriptors, ages', () => {
	it('Lido and Aave read by their well-known names', () => {
		expect(row(card('lido-stake', 'zh'), 'party')).toBe('Lido stETH');
		expect(row(card('aave-borrow', 'en'), 'party')).toBe('Aave V3 Pool');
	});
	it('lido: the descriptor’s sentence from its parts (the publisher’s words, the value formatted here)', () => {
		expect(card('lido-stake', 'zh').title).toBe('Stake 1 ETH');
		const view = reports['lido-stake'].readable.find((r) => r.display)!.display!;
		expect(displayIntentParts(view, 'zh-CN')).toEqual([
			{ text: 'Stake ', value: false },
			{ text: '1 ETH', value: true }
		]);
	});
	it('aave-borrow: a name that is only an explorer’s is its claim, said as such', () => {
		const r = reports['aave-borrow'];
		const line = r.brief.watch.find((l) =>
			JSON.stringify(l.slots).includes('"ExplorerName"')
		) as BriefLine;
		expect(renderLine(line, formatOf(r, 'zh')).text).toContain(
			'“Aave v3 USDT”（区块浏览器给的名字）'
		);
		expect(renderLine(line, formatOf(r, 'en')).text).toContain(
			'“Aave v3 USDT” (an explorer’s name for it)'
		);
	});
	it('eip7702-batch-approve-2025: a provider flags the spender, so "on no list" is not the point (core round 31, F16)', () => {
		const zh = card('eip7702-batch-approve-2025', 'zh').points[0];
		expect(zh.text).toBe('Elume 不认识 0x00008…90000，也没有它的名字。');
		expect(card('eip7702-batch-approve-2025', 'en').points[0].text).not.toContain('is on no list');
		// The block read is from 2025: its ages read "before this block", never "ago".
		const party = card('eip7702-batch-approve-2025', 'zh').rows.find((x) => x.key === 'party')!
			.things![0];
		expect(party.kind === 'party' && party.pinned).toBe(true);
		expect(readBeforeToday({ at_time: Date.now() / 1000 - 60 })).toBe(false);
	});
	it('r19: a named delegate (NameDelegate) for the signer’s account', () => {
		expect(row(card('r19-comet-allow-manager', 'zh'), 'what')).toBe(
			'你要让 0x7A3B…7a8b 代你的账户在 Compound III cUSDCv3 里操作。'
		);
	});
});

describe('the attention rule for EIP-3009 transfer authorizations', () => {
	it('n07: whole balance, to another address, never expires: the attention level on 以后', () => {
		for (const code of CODES) {
			const a = attentionOf(card('n07-usdc-3009-transfer', code));
			expect(a.why).toEqual(['wholeBalanceTransfer']);
			expect(a.later).toBe(true);
		}
		expect(attentionOf(card('n07b-usdc-3009-receive', 'zh')).why).toEqual(['wholeBalanceTransfer']);
	});
	// No recorded case is bounded or expiring: n07's own card, with its conditions changed to one.
	const variant = (f: (conditions: { kind: string }[]) => { kind: string }[]) => {
		const c = card('n07-usdc-3009-transfer', 'zh');
		return {
			...c,
			rows: c.rows.map((r) =>
				r.key === 'what'
					? {
							...r,
							answer: {
								...r.answer,
								conditions: f([...r.answer.conditions] as { kind: string }[])
							}
						}
					: r
			)
		};
	};
	it('an expiring one (n07, its UsableUntil a date) stays unmarked', () => {
		const c = variant((cs) =>
			cs.map((x) =>
				x.kind === 'UsableUntil'
					? { kind: 'UsableUntil', text_utc: '2026-12-01 00:00:00 UTC (1796083200)', never: false }
					: x
			)
		);
		expect(wholeBalanceTransfer(c)).toBe(false);
		expect(attentionOf(c).why).toEqual([]);
	});
	it('a bounded one (n07, not the whole balance) stays unmarked', () => {
		const c = variant((cs) => cs.filter((x) => x.kind !== 'AmountIsWholeBalance'));
		expect(attentionOf(c).why).toEqual([]);
	});
});

/**
 * No recorded case reaches these: AuthorizationHighS, SafeSignsMessage, a material ProceedsShare,
 * SignInLongExpiry without Issued At, an RPC refusal's code, TextCleaning, DescribedMessage,
 * NameDelegate's signed (EIP-712) forms. Their wording is pinned from the type alone, so a
 * change to it is seen; none of this is a case.
 */
describe('no recorded case: the wording only', () => {
	const A = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
	it('every one is worded in both locales, Chinese without English prose', () => {
		const all: StatementDetail[] = [
			{ kind: 'AuthorizationHighS', index: 1, signer: A, in_transaction: true },
			{
				kind: 'AuthorizationSigner',
				index: 1,
				signer: A,
				is_sender: null,
				form: { kind: 'HighS' }
			},
			{
				kind: 'AuthorizationSigner',
				index: 1,
				signer: A,
				is_sender: null,
				form: { kind: 'LegacyV', v: 28 }
			},
			{
				kind: 'SafeSignsMessage',
				safe: A,
				message_bytes: 32,
				message_hash: `0x${'ab'.repeat(32)}`,
				may_be_hash: true
			},
			{
				kind: 'SignInLongExpiry',
				issued_at: '',
				expires_at: '2035-01-01T00:00:00Z',
				issued_unix: null,
				expires_unix: 2051222400n as never,
				from_block: 20000000n as never,
				from_block_unix: 1778384896n as never
			}
		];
		for (const code of CODES) {
			const said = all.map((d) => detailText(d, code, code === 'zh' ? 'zh-CN' : 'en'));
			for (const t of said) expect(t).toMatch(/\S/);
			if (code === 'zh') for (const t of said) expect(t, t).not.toMatch(ENGLISH);
		}
		expect(detailText(all[0], 'zh', 'zh-CN')).toContain('这一份会被跳过');
		expect(detailText(all[4], 'en', 'en')).toContain('The message states no Issued At');
		expect(cleaningText({ removed: ['U+202E'], cut_from: 280005 }, 'zh', 'zh-CN')).toBe(
			'已去掉隐藏或改变方向的字符 U+202E；原文 280,005 个字符，已截断'
		);
		expect(cleaningText({ removed: ['U+202E'], cut_from: null }, 'en', 'en')).toBe(
			'hidden or direction-changing characters removed: U+202E'
		);
	});
});
