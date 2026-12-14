/**
 * Contract 7's card on the round-4 blind test's recorded cases, replayed through the current
 * core (rust/…/fixtures/review/blind4, every read answered from its recording), in both
 * locales: what each row shows, by its things and captions.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BriefLine, Report } from '#lib/core/inspect.ts';
import { assetOfBrief, briefOf, renderLine } from '#lib/brief/index.ts';
import { coreTitle } from '#lib/brief/titles/index.ts';
import { replayReport } from '#lib/explain/fixtures/replay.ts';
import { overviewOf } from './overview.ts';
import { OVERVIEW_WORDS } from './words.ts';
import {
	cardOf,
	cardWordsOf,
	roleWordOf,
	senderOf,
	type Card,
	type CardRow,
	type PartyThing,
	type Thing
} from './card.ts';
import { cardFor as snapshotCard, snapshot } from './fixtures.ts';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';
import { layersOf } from './layers.ts';
import { LOCALES } from '../i18n/locales.ts';

const CASES = [
	'r08-permit2-batch',
	'r10-safe-exec-delegatecall-unverified',
	'r06-permit2612-chainid-mismatch',
	'r24b-eip7702-valid-auth-self-sponsored',
	'r16-siwe-domain-uri-mismatch'
] as const;
const reports: Record<string, Report> = {};
beforeAll(async () => {
	for (const id of CASES) reports[id] = await replayReport('blind4', id);
}, 120_000);

const formatOf = (report: Report, code: LangKey) => {
	const base = {
		code,
		intl: code === 'zh' ? 'zh-CN' : 'en',
		native: 'ETH',
		checking: false,
		nativeUnset: false
	};
	const brief = briefOf(report);
	return { ...base, asset: brief ? assetOfBrief(brief, base) : undefined };
};
function cardFor(id: (typeof CASES)[number], code: LangKey): Card {
	const report = reports[id];
	const f = formatOf(report, code);
	const ov = overviewOf(report, f, OVERVIEW_WORDS[code])!;
	expect(ov, `${id}: an overview`).toBeTruthy();
	return cardOf(report, ov, { ...f, kindName: report.kind, notReduced: '—' });
}
const row = (c: Card, key: CardRow['key']) => {
	// The 内容 row left out because the lead says it (u23 D2): the lead, as that row.
	const r =
		c.rows.find((x) => x.key === key) ??
		(key === 'what' && c.lead
			? ({
					key: 'what',
					label: '',
					answer: c.lead.answer,
					things: null,
					extra: [],
					notes: c.lead.notes
				} satisfies CardRow)
			: undefined);
	expect(r, key).toBeTruthy();
	return r!;
};
/** A row as one text: its things (or its sentence), what it says beside them, its captions. */
const said = (r: CardRow) =>
	[
		...(r.things?.length ? r.things.map(text) : [r.answer.text]),
		...r.extra.map(text),
		...r.notes
	].join(' | ');
function text(x: Thing): string {
	switch (x.kind) {
		case 'asset':
			return `${x.sign}${x.amount ?? ''} ${x.symbol}`;
		case 'allowances':
			return x.members.map((m) => `${m.asset.symbol} ${m.asset.amount} ${m.expiry}`).join('; ');
		case 'said':
		case 'write':
			return x.parts.map((p) => ('text' in p ? p.text : p.address)).join(' ');
		case 'party':
			return x.name ?? x.short;
		case 'text':
		case 'link':
			return x.text;
		case 'arg':
			return `${x.name} ${x.value}`;
		default:
			return x.kind;
	}
}
/** English words a Chinese card must not carry (symbols, addresses and names aside). */
const ENGLISH = /\b(the|you|your|and|of|to|is|not|can|may|code|fails|signature)\b/i;

describe('r08 · a Permit2 batch: each token with its own amount and its own expiry', () => {
	for (const code of ['zh', 'en'] as const)
		it(`pairs every member with its own asset (${code})`, () => {
			const c = cardFor('r08-permit2-batch', code);
			const what = row(c, 'what');
			const list = what.things?.find((x) => x.kind === 'allowances');
			expect(list, 'one member per line').toBeTruthy();
			if (list?.kind !== 'allowances') return;
			const by = Object.fromEntries(list.members.map((m) => [m.asset.symbol, m]));
			expect(Object.keys(by).sort()).toEqual(['USDT', 'WETH']);
			// WETH: no limit, its own allowance already expired; USDT: 1, never expiring.
			expect(by.WETH.asset.amount).toBe(code === 'zh' ? '无上限' : 'unlimited');
			expect(by.WETH.expired).toBe(true);
			expect(by.WETH.expiry).toMatch(code === 'zh' ? /^已过期（2025/ : /^expired \(Nov 24, 2025/);
			expect(by.USDT.asset.amount).toBe('1');
			expect(by.USDT.expired).toBe(false);
			expect(by.USDT.expiry).toBe(code === 'zh' ? '永不过期' : 'never expires');
			// The signature's own deadline is separate: a caption, never a member's.
			// (Said under the lead since u23 D2: the 内容 row's captions moved there.)
			expect(c.lead?.notes ?? what.notes).toContain(
				code === 'zh' ? '签名没有使用期限' : 'the signature never expires'
			);
			// No amount is said again apart from its token.
			expect(what.notes.join(' ')).not.toMatch(/额度|allowance|each:|各项/);
			expect(c.title).toBe(code === 'zh' ? '授权' : 'Approve');
			if (code === 'zh') expect(said(what)).not.toMatch(ENGLISH);
		});
});

describe('r10 · a raw Safe execTransaction: code run as the Safe, which changes its implementation', () => {
	for (const code of ['zh', 'en'] as const)
		it(`reads as RunCodeAs, its run as a control change (${code})`, () => {
			const c = cardFor('r10-safe-exec-delegatecall-unverified', code);
			expect(c.title).toBe(code === 'zh' ? '以 Safe 的身份运行代码' : 'Run code as the Safe');
			expect(row(c, 'what').answer.id).toBe('RunCodeAs');
			const now = row(c, 'now');
			expect(now.answer.id).toBe('RunChangesControl');
			const w = now.things?.find((x) => x.kind === 'write');
			expect(w && text(w)).toContain('0x7A3B1c9d2e4f5a6b7C8d9E0F1a2B3c4d5E6F7a8b');
			expect(row(c, 'later').answer.id).toBe('MayRunAsAccount');
			if (code === 'zh') for (const r of c.rows) expect(said(r), r.key).not.toMatch(ENGLISH);
		});
});

describe('r06 · a permit on a chain where the token has no code', () => {
	for (const code of ['zh', 'en'] as const)
		it(`以后 says only what is known: no code at the block read, never that nothing can be taken (${code})`, () => {
			const c = cardFor('r06-permit2612-chainid-mismatch', code);
			const later = row(c, 'later');
			const noCode = later.extra.find((x) => x.kind === 'said' && x.id === 'no-code');
			expect(noCode, 'said on the row').toBeTruthy();
			expect(text(noCode!)).toContain(code === 'zh' ? '没有代码' : 'has no code on this chain');
			// An account with no code can still act if someone holds its key (an EOA calls transferFrom).
			expect(text(noCode!)).toContain(code === 'zh' ? '私钥' : 'holds its key');
			expect(text(noCode!)).not.toMatch(/nothing can be taken|拿不走/);
			// The condition's own caption is not said again under it.
			expect(later.notes.join(' ')).not.toMatch(/以后仍可能被部署代码|code can still be deployed/);
			// A token with no symbol: by its address, never "the token at 0x…" after "all your".
			expect(later.answer.text).not.toMatch(/all your the|全部的 地址/);
			// The run's answer does not say the grant 内容 shows again.
			expect(row(c, 'now').notes.join(' ')).not.toMatch(/0xA0b8|额度|allowance/);
			if (code === 'zh') expect(said(later)).not.toMatch(ENGLISH);
		});
});

describe('r24b · a reverting EIP-7702 transaction: the delegation still takes effect', () => {
	for (const code of ['zh', 'en'] as const)
		it(`模拟 says so on the row, with the delegate (${code})`, () => {
			const c = cardFor('r24b-eip7702-valid-auth-self-sponsored', code);
			const now = row(c, 'now');
			expect(now.answer.id).toBe('Reverts');
			const stays = now.extra.find((x) => x.kind === 'said' && x.id === 'delegation-stays');
			expect(stays, 'said on the 模拟 row').toBeTruthy();
			expect(text(stays!).toLowerCase()).toContain('0x96221423681a6d52e184d440a8efcebb105c7242');
			expect(text(stays!)).toContain(
				code === 'zh' ? '委托仍会生效' : 'delegation still takes effect'
			);
			// Said once: not also as the condition's caption.
			expect(now.notes.join(' ')).not.toMatch(/委托仍会生效|delegation still/);
			expect(c.title).toBe(code === 'zh' ? '账户委托' : 'Delegate account');
			if (code === 'zh') expect(said(now)).not.toMatch(ENGLISH);
		});
});

describe('r16 · a sign-in whose URI is on another host than its domain', () => {
	for (const code of ['zh', 'en'] as const)
		it(`the card names the site once; ③ counts the claims; the findings have words (${code})`, () => {
			const c = cardFor('r16-siwe-domain-uri-mismatch', code);
			expect(c.title).toBe(code === 'zh' ? '登录' : 'Sign in');
			expect(text(row(c, 'party').things![0])).toBe('app.uniswap.org');
			// The 模拟 row does not repeat the site the 对方 row shows.
			expect(row(c, 'now').notes.join(' ')).not.toContain('app.uniswap.org');
			const report = reports['r16-siwe-domain-uri-mismatch'];
			const L = layersOf(report);
			const head = renderLine(L.declarations.head as BriefLine, formatOf(report, code), 'head');
			expect(head.text).toMatch(
				code === 'zh'
					? /^有 \d+ 条来自第三方的说法$/
					: /^(\d+ claims from third parties|One claim from a third party)$/
			);
			const titles = [...report.risks, ...report.inferences].map((f) => f.title);
			expect(titles).toContain('The sign-in URI is on another host than its domain');
			for (const t of titles) expect(coreTitle(t, code, 'zh-CN').original, t).toBe(false);
		});
});

describe('the card pairs a line’s assets with their own amounts', () => {
	it('the k-th asset of a role is counted by the k-th amount of that role', async () => {
		const { assetsOf } = await import('./card.ts');
		const asset = (symbol: string) => ({ symbol, address: null, native: false });
		const amount = (value: string, unlimited = false) => ({ text: value, value, unlimited });
		const a = {
			slots: [
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('WETH') },
				{ kind: 'Amount', role: { kind: 'Permitted' }, amount: amount('0', true) },
				{ kind: 'Asset', role: { kind: 'Permitted' }, asset: asset('USDT') },
				{ kind: 'Amount', role: { kind: 'Permitted' }, amount: amount('1') }
			]
		} as never;
		const shown = assetsOf(a, 'ETH', 'en').map((x) => [x.symbol, x.amount]);
		expect(shown).toEqual([
			['WETH', 'unlimited'],
			['USDT', '1']
		]);
	});
});

// Core round 21 on the trial fixtures and the blind test's cases.
const r21: Record<string, Report> = {};
beforeAll(async () => {
	for (const id of ['lido-stake', 'aave-borrow', 'aave-collateral', 'okx-swap-fails'])
		r21[id] = await replayReport('trial', id);
	for (const id of [
		'r08-permit2-batch',
		'r11-safetx-delegatecall-unverified',
		'r06-permit2612-chainid-mismatch'
	])
		r21[id] = await replayReport('blind4', id);
	r21.bayc = await replayReport('showcase', 'bayc-instagram-transfer-2022');
}, 180_000);
const cardOfReport = (report: Report, code: LangKey) => {
	const f = formatOf(report, code);
	return cardOf(report, overviewOf(report, f, OVERVIEW_WORDS[code])!, {
		...f,
		kindName: report.kind,
		notReduced: '—'
	});
};

describe('a call one registry descriptor renders: the publisher’s words, attributed', () => {
	for (const code of ['zh', 'en'] as const) {
		it(`Lido submit: “Stake 1 ETH” per Lido DAO, the amount a token chip, _referral hidden (${code})`, () => {
			const c = cardOfReport(r21['lido-stake'], code);
			expect(c.title).toBe('Stake 1 ETH');
			expect(c.attribution?.caption).toBe(
				code === 'zh'
					? '按 Lido DAO 发布的 ERC-7730 描述 · 无审计方背书'
					: 'per the ERC-7730 descriptor published by Lido DAO · not attested'
			);
			expect(c.attribution?.grade).toBe('interpretation');
			const what = row(c, 'what');
			const fields = what.things?.find((x) => x.kind === 'fields');
			expect(fields?.kind === 'fields' && fields.fn).toBe('submit');
			if (fields?.kind !== 'fields') return;
			expect(fields.rows).toHaveLength(1);
			expect(fields.rows[0]).toMatchObject({
				label: 'Amount',
				value: { kind: 'asset', asset: { amount: '1', symbol: 'ETH', native: true } }
			});
			const hidden = what.things?.find((x) => x.kind === 'link');
			expect(hidden && text(hidden)).toBe(
				code === 'zh'
					? '描述未显示的参数：_referral'
					: 'arguments the descriptor does not show: _referral'
			);
			// Its words are not said again in the row's captions.
			expect(what.notes.join(' ')).not.toMatch(/Stake|ERC-7730|_referral/);
		});

		it(`Aave borrow: “Borrow”, 50 USDT, interest-rate mode “variable”, the debtor you (${code})`, () => {
			const c = cardOfReport(r21['aave-borrow'], code);
			expect(c.title).toBe('Borrow');
			expect(c.attribution?.caption).toContain('Aave DAO');
			const f = row(c, 'what').things?.find((x) => x.kind === 'fields');
			if (f?.kind !== 'fields') throw new Error('no fields');
			const by = Object.fromEntries(f.rows.map((r) => [r.label, r]));
			expect(by['Amount to borrow'].value).toMatchObject({
				kind: 'asset',
				asset: { amount: '50', symbol: 'USDT' }
			});
			expect(by['Interest Rate mode'].value).toEqual({ kind: 'text', text: 'variable' });
			expect(by.Debtor.value).toMatchObject({ kind: 'address', you: true });
			// The signer's own address carries no warning (core round 21c); a warning is worded here.
			expect(by.Debtor.warning).toBeNull();
			expect(cardWordsOf(code).fieldWarning({ kind: 'UnknownAddress' })).toBe(
				code === 'zh' ? '没能解析出这个地址的名字' : 'the address’s name was not resolved'
			);
		});

		it(`Aave collateral: “Manage collateral”, its asset an address and “false” as rendered (${code})`, () => {
			const c = cardOfReport(r21['aave-collateral'], code);
			expect(c.title).toBe('Manage collateral');
			const f = row(c, 'what').things?.find((x) => x.kind === 'fields');
			if (f?.kind !== 'fields') throw new Error('no fields');
			expect(f.rows.map((r) => r.value.kind)).toEqual(['address', 'text']);
			expect(f.rows[1].value).toEqual({ kind: 'text', text: 'false' });
		});
	}

	it('the title never comes from what the run moved', () => {
		const c = cardOfReport(r21['lido-stake'], 'en');
		expect(c.title).not.toMatch(/stETH/);
	});
});

describe('round 21 on the card and the steps', () => {
	for (const code of ['zh', 'en'] as const) {
		it(`r08: 以后 names only the allowance still usable, with its own amount (${code})`, () => {
			const later = row(cardOfReport(r21['r08-permit2-batch'], code), 'later');
			expect(later.answer.id).toBe('MaySpendUpTo');
			const m = later.extra.find((x) => x.kind === 'allowances');
			if (m?.kind !== 'allowances') throw new Error('no members');
			expect(m.members.map((x) => [x.asset.symbol, x.asset.amount])).toEqual([['USDT', '1']]);
		});

		it(`r11: step ② says the run does not take effect now, as the card does (${code})`, () => {
			const report = r21['r11-safetx-delegatecall-unverified'];
			const L = layersOf(report);
			const head = renderLine(L.simulation.head as BriefLine, formatOf(report, code), 'head');
			expect(head.text).toBe(
				code === 'zh'
					? '现在不会生效：nonce 已经用过'
					: 'Does not take effect now: its nonce is already used'
			);
			expect(row(cardOfReport(report, code), 'now').answer.id).toBe('NonceUsed');
		});

		// Core round 24: the call names no output token, so the comparison is a conditional
		// inference: if minReturn is in the one token that came back.
		it(`OKX: 模拟 compares what the run gave with the least asked, on a condition (${code})`, () => {
			const card = cardOfReport(r21['okx-swap-fails'], code);
			const now = row(card, 'now');
			const cmp = now.extra.find((x) => x.kind === 'said' && x.id === 'compared');
			expect(cmp && text(cmp)).toBe(
				code === 'zh'
					? '推断：运行中送达 127.937824 USDT；如果 minReturn 也以这种代币计，它要求至少 128.812731 USDT（minReturn 128,812,731 是同一个数，按代币最小单位写），那就差 0.874907'
					: 'Inference: the run delivered 127.937824 USDT; if minReturn is in that token, it asks for at least 128.812731 USDT (minReturn 128,812,731 is the same number in the token’s smallest units), which would leave it short by 0.874907'
			);
			expect(now.notes.join(' ')).not.toContain('127.937824');
			// Never the title.
			expect(card.title).not.toContain('127.937824');
			expect(card.title).not.toContain('128.812731');
		});

		it(`r06: 以后 names the address with no code (${code})`, () => {
			const later = row(cardOfReport(r21['r06-permit2612-chainid-mismatch'], code), 'later');
			const s = later.extra.find((x) => x.kind === 'said' && x.id === 'no-code');
			expect(s?.kind === 'said' && s.parts.some((p) => 'address' in p)).toBe(true);
		});

		it(`an NFT's change in step ② is by its collection and token id, not the core's English (${code})`, () => {
			const report = r21.bayc;
			const L = layersOf(report);
			const head = renderLine(L.simulation.head as BriefLine, formatOf(report, code), 'head');
			expect(head.text).toContain('MutantApeYachtClub #3491');
			expect(head.text).not.toContain('(token');
		});
	}
});

// Core round 21b: a bare EIP-7702 authorization (r25), a zone with no code (r09), a run that
// cannot pay (Lido from a sender whose balance is answered as zero).
const r21b: Record<string, Report> = {};
beforeAll(async () => {
	for (const id of ['r25-eip7702-bare-authorization', 'r09-seaport-nft-for-1wei-zone'])
		r21b[id] = await replayReport('blind4', id);
	r21b.broke = await replayReport('trial', 'lido-stake', { broke: true });
}, 180_000);

describe('round 21b on the card', () => {
	for (const code of ['zh', 'en'] as const) {
		it(`r25: a bare authorization delegates the account; signing changes nothing on chain (${code})`, async () => {
			const report = r21b['r25-eip7702-bare-authorization'];
			expect(report.kind).toBe('EIP-7702 authorization');
			const t = LOCALES.find((l) => l.code === code)!.messages;
			expect(t.kind[report.kind]).toBe(code === 'zh' ? 'EIP-7702 授权' : 'EIP-7702 authorization');
			const c = cardOfReport(report, code);
			expect(c.title).toBe(code === 'zh' ? '账户委托' : 'Delegate account');
			expect(row(c, 'what').answer.id).toBe('DelegateAccount');
			expect(text(row(c, 'party').things![0])).toBe('0x9622…7242');
			expect(row(c, 'now').answer.id).toBe('OffChainSignature');
			expect(row(c, 'later').answer.id).toBe('MayRunAsAccount');
			// Its typed findings, worded in the locale.
			const { detailText } = await import('./details.ts');
			const typed = report.risks.map((f) => f.typed).filter((x) => !!x);
			const said = typed.map((d) => detailText(d!, code, code === 'zh' ? 'zh-CN' : 'en'));
			expect(said.join(' ')).toContain(code === 'zh' ? 'chainId 是 0' : 'chainId is 0');
			expect(said.join(' ')).toContain(code === 'zh' ? '没能确定' : 'not determined');
			if (code === 'zh') for (const s of said) expect(s).not.toMatch(ENGLISH);
		});

		it(`r09: the order's zone has no code, worded from its typed values (${code})`, async () => {
			const report = r21b['r09-seaport-nft-for-1wei-zone'];
			const { detailText } = await import('./details.ts');
			const f = report.risks.find((x) => x.title === "The order's zone has no code");
			expect(f?.typed?.kind).toBe('ZoneWithoutCode');
			expect(detailText(f!.typed!, code, code === 'zh' ? 'zh-CN' : 'en')).toContain(
				'0x7A3B1c…6F7a8b'
			);
			expect(coreTitle(f!.title, code, 'zh-CN').original).toBe(false);
		});

		it(`Lido from a sender who cannot pay: still “Stake 1 ETH”, and 模拟 says it fails (${code})`, () => {
			const c = cardOfReport(r21b.broke, code);
			expect(c.title).toBe('Stake 1 ETH');
			expect(row(c, 'what').answer.id).toBe('DescribedCall');
			expect(row(c, 'now').answer.id).not.toBe('RunSucceeds');
		});
	}
});

// The reader's pass over the re-recorded showcase (snapshots, never hand-edited).
describe('the showcase as a reader reads it', () => {
	const snap = (id: string) =>
		JSON.parse(readFileSync(new URL(`../showcase/snapshots/${id}.json`, import.meta.url), 'utf8'))
			.report.value as Report;

	it('one rule joins words and address chips: no space before ’s or 。, Chinese spaced from Latin', async () => {
		const { glue } = await import('./card.ts');
		const A = `0x${'96'.repeat(20)}`;
		const en = glue(
			[
				{ text: 'You have the Safe run ', address: null },
				{ text: '0x9696…9696', address: A },
				{ text: '’s code as itself.', address: null }
			],
			'en'
		);
		expect(en[1]).toMatchObject({ address: A, suffix: '’s' });
		expect(en[2]).toEqual({ text: ' code as itself.', address: null });
		const zh = glue(
			[
				{ text: '从', address: null },
				{ text: '0x111C…2177', address: A, label: 'Safe' },
				{ text: '转给', address: null },
				{ text: '0x57ba…Fbf5', address: A },
				{ text: '。', address: null }
			],
			'zh'
		);
		expect(zh.map((p) => p.text)).toEqual(['从 ', '0x111C…2177', ' 转给 ', '0x57ba…Fbf5']);
		expect(zh[3]).toMatchObject({ suffix: '。' });
		// Korean and Japanese invariant particles go into the chip: no gap, no line starting with one.
		const ko = glue(
			[
				{ text: '0x9696…9696', address: A },
				{ text: '에서 보낸 금액', address: null }
			],
			'ko'
		);
		expect(ko[0]).toMatchObject({ suffix: '에서' });
		expect(ko[1]).toEqual({ text: ' 보낸 금액', address: null });
		// A noun after a space is the sentence's, not a particle.
		expect(
			glue(
				[
					{ text: '0x9696…9696', address: A },
					{ text: ' 주소가', address: null }
				],
				'ko'
			)[0]
		).toMatchObject({ suffix: '' });
		const ja = glue(
			[
				{ text: '0x9696…9696', address: A },
				{ text: 'から送付', address: null }
			],
			'ja'
		);
		expect(ja[0]).toMatchObject({ suffix: 'から' });
		expect(ja[1]).toEqual({ text: '送付', address: null });
	});

	for (const code of ['zh', 'en'] as const)
		it(`a point line says each thing once (curve-dns, eip7702, pepe) (${code})`, () => {
			for (const id of [
				'curve-dns-approve-2022',
				'eip7702-batch-approve-2025',
				'pepe-permit2-batch-2024'
			]) {
				const c = cardOfReport(snap(id), code);
				for (const p of c.points) {
					expect(p.notes.join(' '), id).not.toMatch(/没有列表收录它|no list names it/);
					expect(p.notes.join(' '), id).not.toMatch(
						/以后仍可能被部署代码|code can still be deployed there later/
					);
				}
			}
			const pepe = cardOfReport(snap('pepe-permit2-batch-2024'), code).points[0];
			expect(pepe.text).toMatch(
				code === 'zh' ? /以后仍可能在那里部署代码/ : /code can still be deployed there later/
			);
		});

	for (const code of ['zh', 'en'] as const)
		it(`以后 refers to the allowances above instead of listing them again (pepe, eip7702) (${code})`, () => {
			for (const [id, n] of [
				['pepe-permit2-batch-2024', 2],
				['eip7702-batch-approve-2025', 10]
			] as const) {
				const c = cardOfReport(snap(id), code);
				const later = row(c, 'later');
				expect(
					later.extra.some((x) => x.kind === 'allowances'),
					id
				).toBe(false);
				expect(later.answer.text, id).toContain(
					code === 'zh' ? `上面这 ${n} 种代币` : `the ${n} tokens above`
				);
				expect(later.notes.join(' '), id).not.toMatch(/各项|each:/);
				// No "+7 more tokens" beside it: the list is 内容's, first three and the rest on asking.
				expect(c.laterTokens, id).toEqual([]);
			}
		});

	it('a count of blocks is grouped like every number (eip7702: never 1072 in the point)', () => {
		// Core round 31 (F16): GoPlus flags this spender, so its point is no longer "on no list, first
		// seen 1,072 blocks before"; whatever the point says, a count is grouped.
		const c = cardOfReport(snap('eip7702-batch-approve-2025'), 'en');
		expect(c.points[0].text).not.toContain('is on no list');
		expect(c.points[0].text).not.toContain('1072');
	});
});

// Core round 21c.
describe('round 21c on the card and the steps', () => {
	const r21c: Record<string, Report> = {};
	beforeAll(async () => {
		r21c.okx = await replayReport('trial', 'okx-swap-fails');
		r21c.userop = await replayReport('../userops', 'userop-1-send');
	}, 120_000);

	for (const code of ['zh', 'en'] as const) {
		// Core round 24: a conditional comparison does not say what minReturn's unit is: the
		// argument stays as the calldata holds it; only 模拟 states the condition.
		it(`OKX: minReturn is not read in USDT; 模拟 says the condition (${code})`, () => {
			const c = cardOfReport(r21c.okx, code);
			const arg = row(c, 'what').things?.find((x) => x.kind === 'arg' && x.name === 'minReturn');
			expect(arg?.kind === 'arg' && arg.inferred).toBeFalsy();
			expect(arg && text(arg)).not.toContain('USDT');
			const cmp = row(c, 'now').extra.find((x) => x.kind === 'said' && x.id === 'compared');
			expect(cmp && text(cmp)).toContain('128.812731 USDT');
			expect(cmp && text(cmp)).toContain(code === 'zh' ? '如果 minReturn' : 'if minReturn');
		});

		it(`a user operation Elume cannot read is a call to its smart account (${code})`, () => {
			const c = cardOfReport(r21c.userop, code);
			expect(row(c, 'what').answer.id).toBe('CallUnknown');
			expect(c.title).toBe(code === 'zh' ? '调用智能账户' : 'Call the smart account');
		});
	}

	it('the new typed details and the authorization hash term are worded in both locales', async () => {
		const { detailText } = await import('./details.ts');
		const env = {
			kind: 'RunEnvironment',
			own_header: false,
			time_shift_seconds: 12n,
			rules: 'OSAKA',
			chain: 56n,
			rules_are_ethereums: true
		} as never;
		expect(detailText(env, 'zh', 'zh-CN')).toContain('（+12 秒）');
		expect(detailText(env, 'zh', 'zh-CN')).toContain(
			'规则：Osaka（以太坊的规则；链 56 自己的规则可能不同）'
		);
		expect(detailText(env, 'en', 'en')).toContain(
			'Rules: Osaka (Ethereum’s; chain 56’s own may differ).'
		);
		// The addresses its delegate's code names are tried too. `named_controllers_tried`: every one
		// of them was refused ("nor for the 2 addresses"); else the account obeyed one of them (a
		// finding of its own), and this refusal is not said of them.
		const orders = {
			kind: 'OrdersRefused',
			tried: ['execute(address,uint256,bytes)'],
			named_controllers: 2,
			named_controllers_tried: true
		} as never;
		expect(detailText(orders, 'zh', 'zh-CN')).toContain('委托代码里写到的 2 个地址也一样');
		expect(detailText(orders, 'en', 'en')).toContain('nor for the 2 addresses');
		const obeyedOne = {
			kind: 'OrdersRefused',
			tried: ['execute(address,uint256,bytes)'],
			named_controllers: 2,
			named_controllers_tried: false
		} as never;
		expect(detailText(obeyedOne, 'zh', 'zh-CN')).not.toContain('2 个地址');
		expect(detailText(obeyedOne, 'en', 'en')).not.toContain('2 addresses');
		const { compareDigestsOf } = await import('../details/model.ts');
		const d = compareDigestsOf({
			digests: {
				rows: [
					{
						term: 'EIP-7702 authorization hash',
						digest: `0x${'ab'.repeat(32)}`,
						covers: 'x',
						call: null,
						basis: { kind: 'Verified', how: '' }
					}
				],
				gaps: []
			}
		} as never);
		expect(d.rows.map((r) => r.term)).toEqual(['authorization']);
		const { PARTY_WORDS } = await import('./party-words.ts');
		expect(PARTY_WORDS.zh.compare.term.authorization).toBe('EIP-7702 授权哈希');
		expect(PARTY_WORDS.en.compare.hint.authorization).toBeTruthy();
	});

	it('step ③ shows the descriptor’s registry file and registry (Lido)', async () => {
		const { digestOf } = await import('./digest.ts');
		const report = await replayReport('trial', 'lido-stake');
		const d = digestOf(report, {
			chainId: '1',
			chosen: false,
			chains: [],
			dataHost: 'x',
			listed: false
		} as never);
		const row7730 = d.declarations.flatMap((g) => g.rows).find((r) => r.id === 'erc7730')!;
		const codes = row7730.values
			.filter((v) => v.kind === 'code')
			.map((v) => (v as { text: string }).text);
		expect(codes).toContain('https://lido.fi');
		expect(codes.some((c) => /^registry\/lido\/calldata-stETH\.json$/.test(c))).toBe(true);
		expect(row7730.values).toContainEqual({ kind: 'word', word: 'registryOfficial' });
	});
});

// Core round 21d.
describe('round 21d', () => {
	let okx: Report;
	beforeAll(async () => {
		okx = await replayReport('trial', 'okx-swap-fails');
	}, 120_000);

	for (const code of ['zh', 'en'] as const)
		it(`OKX's amount is read in NAORIS, the symbol marked as the token's own claim (${code})`, () => {
			const c = cardOfReport(okx, code);
			const amount = row(c, 'what').things?.find((x) => x.kind === 'arg' && x.name === 'amount');
			expect(amount?.kind === 'arg' && amount.inferred).toBe(true);
			expect(amount && text(amount)).toBe('amount 4,000 NAORIS');
			expect(amount?.kind === 'arg' && amount.symbolClaim).toBe(true);
		});

	it('why an argument is read as an amount, said in both locales; raw units through the shared formatter', async () => {
		const { inferredBecause, inferredText } = await import('./digest.ts');
		const raw = {
			amount: { value: '4000000000000000000000', text: '4000000000000000000000', raw: true },
			symbol: null,
			token: `0x1b37${'0'.repeat(36)}`,
			because: 'out' as const
		};
		expect(inferredText(raw, 'zh-CN')).toBe(
			'0x1b37…0000 代币：4,000,000,000,000,000,000,000（原始单位），小数位未确定'
		);
		expect(inferredText(raw, 'en')).toBe(
			'4,000,000,000,000,000,000,000 (raw units) of the token at 0x1b37…0000; its decimals are not determined'
		);
		expect(inferredBecause(raw, 'zh')).toBe('运行恰好从你这里转出这个数额的该代币');
		expect(inferredBecause({ ...raw, because: 'in' }, 'en')).toBe(
			'the run moved exactly this amount of that token to you'
		);
		const exact = { ...raw, amount: { value: '1', text: '1' }, symbol: 'USDC' };
		expect(inferredText(exact, 'en')).toBe('1 USDC');
	});

	it('typed refusals: each endpoint and what it refused; the provider’s message only on asking', async () => {
		const { detailMore, detailText } = await import('./details.ts');
		const d = {
			kind: 'EarlierInBlock',
			applied: false,
			transactions: 69,
			accounts: null,
			storage_slots: null,
			block: 59740608n,
			why_not: 'raw text',
			refusals: [
				{
					endpoint: '1rpc',
					kind: { kind: 'UsageLimit' },
					message: 'You’ve reached the usage limit'
				},
				{ endpoint: 'publicnode', kind: { kind: 'MethodNotOffered' }, message: 'method not found' }
			]
		} as never;
		const zh = detailText(d, 'zh', 'zh-CN');
		expect(zh).toContain('1rpc：已达用量上限；publicnode：不提供这个方法');
		expect(zh).not.toContain('usage limit');
		expect(zh).not.toContain('raw text');
		expect(detailMore(d, 'zh')[0]).toBe('1rpc 返回（原文）：“You’ve reached the usage limit”');
	});

	it('a transaction first in its block: the position says so, never earlier transactions', async () => {
		const { positionText } = await import('../report/position.ts');
		const { simpleOf } = await import('../i18n/simple/index.ts');
		const p = { block: '26417400', parent: '26417399', index: 0, hash: null } as never;
		expect(positionText(p, simpleOf('zh'), 'zh-CN')).toBe(
			'按区块 26,417,400 的第一笔交易之前的状态；父区块 26,417,399'
		);
		expect(positionText(p, simpleOf('en'), 'en')).toMatch(
			/^State just before the first transaction of block 26,417,400/
		);
	});
});

/**
 * The account that acts, once on the card's head (`Card.sender`, `senderOf`): its label by the
 * kind of request, from the request's typed method; its address from the typed envelope (a
 * message's signer from the core's request fact until the envelope carries it). And each party's
 * role in words: the row's label in the single card.
 */
describe('the account that acts, and each party’s role', () => {
	const W = { zh: cardWordsOf('zh'), en: cardWordsOf('en') };
	const card = (id: string) => snapshotCard(snapshot(id), 'zh')!;

	it('the labels: 签名者 / Signer, 智能账户 / Smart account; none named: said so', () => {
		expect(W.zh.sender).toEqual({ signer: '签名者', smartAccount: '智能账户' });
		expect(W.en.sender).toEqual({ signer: 'Signer', smartAccount: 'Smart account' });
		expect(W.zh.noSender.signer).toBe('请求没有写签名者');
		expect(W.en.noSender.signer).toBe('The request names no signer');
		expect(W.zh.noSender.smartAccount).toBe('请求没有写智能账户');
		expect(W.en.noSender.smartAccount).toBe('The request names no smart account');
	});

	for (const [id, kind, role, address] of [
		['send-eth', 'transaction', 'signer', '0xf30ba13e4b04Ce5dC4D254Ae5FA95477800F0EB0'],
		['permit2-signature', 'typed data', 'signer', '0x81C2954E695d1527B33e91Fb55bA52214436614d'],
		['siwe', 'personal_sign', 'signer', '0x1111111111111111111111111111111111111111'],
		['userop', 'user operation', 'smartAccount', '0x2Cd1b102Ee02b1e4cA466738EDc80B210DaCCec2']
	] as const)
		it(`${kind} (${id}): ${role}, ${address.slice(0, 6)}…`, () => {
			expect(senderOf(snapshot(id))).toEqual({ role, address, name: null });
			expect(card(id).sender).toEqual({ role, address, name: null });
		});

	it('a transaction that names no sender: the line says so (the run did not happen), never nothing', async () => {
		const v = await inspectOffline(
			JSON.stringify({
				method: 'eth_sendTransaction',
				params: [
					{
						to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
						data: `0x095ea7b3${'2'.repeat(64)}${'f'.repeat(64)}`,
						chainId: '0x1'
					}
				]
			}),
			{ chain: '1' }
		);
		const r = (v.result as { value?: Report }).value!;
		expect(senderOf(r)).toEqual({ role: 'signer', address: null, name: null });
		expect(snapshotCard(r, 'zh')!.sender).toEqual({ role: 'signer', address: null, name: null });
	}, 120_000);

	it('not shown twice: a row whose party is that account takes its place', () => {
		const r = structuredClone(snapshot('send-eth'));
		const slot = (
			r as unknown as {
				overview: { what: { slots: { kind: string; party?: { address?: string } }[] } };
			}
		).overview.what.slots.find((s) => s.kind === 'Party')!;
		slot.party!.address = '0xf30ba13e4b04Ce5dC4D254Ae5FA95477800F0EB0';
		expect(snapshotCard(r, 'en')!.sender).toBeNull();
	});

	for (const [id, zh, en] of [
		['curve-dns-approve-2022', '被授权方', 'Spender'],
		['lido-stake', '合约', 'Contract'],
		['send-eth', '接收方', 'Recipient'],
		['uniswap-swap', '经由', 'Via'],
		['siwe', '网站', 'Site'],
		['venus-update-delegate-2025', '对方', 'With']
	] as const)
		it(`${id}: the party row is labelled by its role (${zh} / ${en})`, () => {
			const label = (code: LangKey) =>
				snapshotCard(snapshot(id), code)!.rows.find((r) => r.key === 'party')!.label;
			expect(label('zh')).toBe(zh);
			expect(label('en')).toBe(en);
		});

	it('a call target with no code read is 目标 / To, never 合约', () => {
		const p = { role: 'Target', contract: false } as unknown as PartyThing;
		expect(roleWordOf(p, W.zh)).toBe('目标');
		expect(roleWordOf(p, W.en)).toBe('To');
		expect(roleWordOf({ ...p, contract: true }, W.zh)).toBe('合约');
		expect(roleWordOf({ ...p, role: 'Operator' } as PartyThing, W.zh)).toBe('被授权方');
		expect(roleWordOf({ ...p, role: 'Controller' } as PartyThing, W.en)).toBeNull();
	});
});
