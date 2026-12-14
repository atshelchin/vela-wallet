/**
 * The newcomer's round (blind test 5) over the 22 showcase recordings, in both locales: the card
 * and the steps never contradict each other, the status line counts what the steps count, the
 * signer's own delegation is on the page.
 */
import { describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import { LAYER_WORDS } from './headlines.ts';
import { pendingSteps, signerDelegationOf, type DigestRow } from './digest.ts';
import { reportStatus, stepState } from './rows.ts';
import { ANSWERED_TITLES } from './answered.ts';
import {
	SNAPSHOTS,
	cardFor,
	cardText,
	digestFor,
	intlOf,
	rowsFor,
	snapshot,
	stepsFor
} from './fixtures.ts';

const CODES = ['zh', 'en'] as const;
const allRows = (report: Report): DigestRow[] =>
	Object.values(digestFor(report)).flatMap((g) => g.flatMap((x) => x.rows));

describe('the status line counts what the steps count', () => {
	it('every recording is done, and says so', () => {
		for (const { id, report } of SNAPSHOTS) {
			const s = reportStatus(report, pendingSteps(report));
			expect(s, id).toMatchObject({ parts: 0, needsNetwork: false });
			// The core's `overview.complete` decides "complete" (u23 F6); when false, what is missing.
			const complete = (report as { overview?: { complete?: boolean } }).overview?.complete;
			expect(s.complete, id).toBe(complete !== false);
			if (complete !== false)
				expect(LAYER_WORDS.zh.status(s)).toBe('各项检查都已结束；没能确定的内容列在各步里。');
			else {
				expect(LAYER_WORDS.en.status(s), id).toMatch(
					/^Every check has run, but the report is not complete/
				);
				expect(LAYER_WORDS.en.status(s), id).not.toMatch(/complete\.$/);
			}
		}
	});
	it('a profile still asked keeps step ③ checking, and the line says one part is', () => {
		const r = snapshot('approve-permit2');
		(r.contracts[0].card as { profile: { status: unknown } }).profile.status = { kind: 'Pending' };
		const pending = pendingSteps(r);
		expect([...pending]).toEqual(['declarations']);
		const s = reportStatus(r, pending);
		expect(LAYER_WORDS.zh.status(s)).toBe('报告还有 1 部分在检查中。');
		expect(LAYER_WORDS.en.status(s)).toBe('1 part of the report is still being checked.');
		// …and step ③'s mark is the checking one.
		const L = stepsFor(r);
		const d = digestFor(r);
		expect(
			stepState('declarations', L.declarations, d.declarations, true, 'zh', 'zh-CN', LAYER_WORDS.zh)
				.state
		).toBe('checking');
	});
	it('no network chosen: it says what waits on the reader, never "done"', () => {
		const r = snapshot('send-eth');
		(r.simulation as { status: unknown }).status = { kind: 'NoChain' };
		const s = reportStatus(r, pendingSteps(r));
		expect(s.needsNetwork).toBe(true);
		expect(LAYER_WORDS.zh.status(s)).toBe('其余部分已完成；选一个网络后才能模拟。');
		expect(LAYER_WORDS.zh.status({ parts: 2, needsNetwork: true })).toBe(
			'报告还有 2 部分在检查中。选一个网络后才能模拟。'
		);
		for (const code of CODES)
			expect(LAYER_WORDS[code].status(s)).not.toMatch(/已完成。$|is done\.$/);
	});
	it('a request that names no network (the gist says so) is never "complete" (u23 D6)', () => {
		const r = snapshot('send-usdc') as unknown as { gist?: Record<string, unknown> };
		r.gist = { ...(r.gist ?? {}), needs_chain: true };
		const s = reportStatus(r as never, pendingSteps(r as never));
		expect(s.needsNetwork).toBe(true);
		expect(LAYER_WORDS.en.status(s)).toBe('The rest is done; choose a network to simulate it.');
	});
});

describe('another account’s assets are never “yours”', () => {
	it('safe-multisend: step ② names the Safe whose assets change, as the card does', () => {
		const r = snapshot('safe-multisend');
		const changes = allRows(r).find((x) => x.id === 'changes')!;
		expect(changes.label).toEqual({
			owner: { address: '0xC67aAD57ea006fDA2E1B3E5E6497895fc30E50AA', safe: true }
		});
		expect(LAYER_WORDS.zh.digest.assetsOf(true, '0xC67a…50AA')).toBe('Safe 0xC67a…50AA 的资产');
		expect(LAYER_WORDS.en.digest.assetsOf(true, '0xC67a…50AA')).toBe('Safe 0xC67a…50AA’s assets');
		// The card says the same: these assets are the Safe's.
		expect(cardText(cardFor(r, 'zh')!).join('\n')).toContain(
			'这些资产属于 Safe 0xC67a…50AA，不是你的'
		);
	});
	it('every other recording keeps "your assets" for the signer’s own changes', () => {
		for (const { id, report } of SNAPSHOTS) {
			if (id === 'safe-multisend') continue;
			const c = allRows(report).find((x) => x.id === 'changes');
			if (c) expect(c.label, id).toEqual({ word: 'changes' });
		}
	});
});

describe('a generic sentence never contradicts a typed fact on the page', () => {
	it('no recording shows a statement the rule answers in its generic words where the fact is known', () => {
		for (const { id, report } of SNAPSHOTS)
			for (const code of CODES)
				for (const s of rowsFor(report, code))
					for (const a of ANSWERED_TITLES)
						if ((s.row.coreTitle ?? s.row.label) === a.title && report.accounts?.length)
							expect(s.worded.value?.text, `${id} ${code}`).not.toBe(a.en);
		// Reads every recording: allowed longer under a full parallel run.
	}, 30_000);
	it('send-eth: step ④ says the recipient has no code, as step ① does', () => {
		const r = snapshot('send-eth');
		for (const code of CODES) {
			const row = rowsFor(r, code).find((s) => s.row.coreTitle === 'plain transfer, by shape')!;
			expect(row.worded.value?.text).toMatch(
				code === 'zh' ? /没有代码（普通账户）/ : /no code at the block read/
			);
			expect(row.worded.value?.text).not.toMatch(/If the recipient is a contract|如果接收方是合约/);
			expect(row.worded.value?.original).toBe(false);
		}
		// Step ①'s profile of the recipient: an account with no code at the block read.
		expect(r.accounts?.[0]?.is_contract).toBe(false);
	});
});

describe('bybit: the two addresses read as two roles', () => {
	for (const code of CODES)
		it(code, () => {
			const c = cardFor(snapshot('bybit-2025'), code)!;
			const point = c.points.map((p) => p.text).join(' ');
			// The implementation the Safe is switched to…
			expect(point).toBe(
				code === 'zh'
					? '执行后，Safe 0x1Db9…FCF4 的实现合约换成 0xbDd0…9516：此后这份代码以该账户的身份运行，控制这个账户及其中的全部资产。'
					: 'When executed, Safe 0x1Db9…FCF4 switches its implementation to 0xbDd0…9516: from then on that code runs as the account and controls it, with everything it holds.'
			);
			// …and the code this call runs as the Safe.
			const later = c.rows.find((r) => r.key === 'later')!.answer.text;
			expect(later).toBe(
				code === 'zh'
					? '执行时，这次调用的 0x9622…7242 的代码以 Safe 0x1Db9…FCF4 的身份运行：这个账户能做的它都能做，包括转走其中的全部资产。'
					: 'When executed, the code at 0x9622…7242 runs as the Safe 0x1Db9…FCF4: it can do whatever that account can, including moving everything it holds.'
			);
		});
	it('an EIP-7702 delegate still reads "from then on" (the delegate’s code, not a call’s)', () => {
		const c = cardFor(snapshot('eip7702-batch-approve-2025'), 'zh')!;
		const later = c.rows.find((r) => r.key === 'later');
		expect(later?.answer.text ?? '').not.toMatch(/这次调用的/);
	});
});

describe('the signer’s own EIP-7702 delegation is on the card and in step ①', () => {
	const DELEGATED: Record<string, string> = {
		'aave-borrow': '0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B',
		userop: '0xd6CEDDe84be40893d153Be9d467CD6aD37875b28'
	};
	for (const { id, report } of SNAPSHOTS)
		it(id, () => {
			const want = DELEGATED[id] ?? null;
			expect(signerDelegationOf(report)?.delegate ?? null).toBe(want);
			for (const code of CODES) {
				const c = cardFor(report, code)!;
				expect(c.signerDelegate?.address ?? null, code).toBe(want);
				if (want) expect(c.signerDelegate?.grade).toBe('fact');
			}
			const row = digestFor(report)
				.facts.flatMap((g) => g.rows)
				.find((r) => r.id === 'signerDelegated');
			if (!want) return expect(row).toBeUndefined();
			expect(row?.values[0]).toMatchObject({ kind: 'address', address: want });
			expect(row?.grade).toBe('fact');
			for (const code of CODES) {
				const w = LAYER_WORDS[code].digest;
				expect(w.label.signerDelegated).toBe(code === 'zh' ? '你的账户运行' : 'Your account runs');
				expect(w.word.delegateCode).toBe(
					code === 'zh' ? '的代码（EIP-7702 委托）' : '’s code (an EIP-7702 delegation)'
				);
			}
		});
	it('the card’s words around the delegate', () => {
		expect(cardFor(snapshot('aave-borrow'), 'zh')!.signerDelegate).toBeTruthy();
		void intlOf;
	});
});

describe('a descriptor bound through a proxy says it is the implementation’s (review 6, finding 1)', () => {
	it('lido: the caption, with and without the binding', async () => {
		const { wordsOf } = await import('#lib/brief/index.ts');
		expect(wordsOf('zh').describedBy('Lido DAO', false)).toBe(
			'按 Lido DAO 发布的 ERC-7730 描述 · 无审计方背书'
		);
		expect(wordsOf('zh').describedBy('Lido DAO', false, true)).toBe(
			'按 Lido DAO 为其实现合约发布的 ERC-7730 描述 · 无审计方背书'
		);
		expect(wordsOf('en').describedBy('Lido DAO', false, true)).toBe(
			'per the ERC-7730 descriptor published by Lido DAO for the implementation this proxy runs · not attested'
		);
		const r = snapshot('lido-stake');
		const d = (
			r.overview!.what.slots as {
				kind: string;
				call?: { provenance: { via_implementation: unknown } };
			}[]
		).find((x) => x.kind === 'Described')!;
		d.call!.provenance.via_implementation = true;
		expect(cardFor(r, 'zh')!.attribution?.caption).toBe(
			'按 Lido DAO 为其实现合约发布的 ERC-7730 描述 · 无审计方背书'
		);
		expect(cardFor(snapshot('lido-stake'), 'zh')!.attribution?.caption).toBe(
			'按 Lido DAO 发布的 ERC-7730 描述 · 无审计方背书'
		);
	});
});

describe('step ⑤ shows no digest that does not apply', () => {
	it('send-eth: no "Calldata Digest not computed" for a transfer with no calldata', async () => {
		const { digestGapShown } = await import('./answered.ts');
		const r = snapshot('send-eth');
		expect(r.digests.gaps.map((g) => g.term)).toEqual(['Calldata Digest']);
		expect(r.digests.gaps.filter((g) => digestGapShown(r, g))).toEqual([]);
		// A transaction with calldata keeps a gap it has.
		const u = snapshot('send-usdc');
		expect(digestGapShown(u, { term: 'Calldata Digest' })).toBe(true);
	});
});

/**
 * The core's English left on each recording's page in Chinese ("原文" rows), pinned per case: in
 * sight once a step is open (a step's gaps, a step with no digest), and in a step's log of
 * statements ("全部 N 条"). Each count may only go down; lower it here when it does.
 */
const ORIGINAL: Record<string, [inSight: number, log: number]> = {
	'aave-borrow': [0, 15],
	'approve-permit2': [0, 13],
	'bayc-instagram-transfer-2022': [0, 9],
	'bybit-2025': [0, 33],
	'curve-dns-approve-2022': [0, 15],
	'eip7702-batch-approve-2025': [1, 81],
	'kevin-rose-seaport-2023': [1, 33],
	'lido-stake': [0, 16],
	'okx-swap-fails': [0, 10],
	'pepe-permit2-batch-2024': [0, 23],
	'permit2-signature': [0, 22],
	'radiant-2024-arbitrum': [0, 31],
	'safe-multisend': [0, 34],
	'safe-revoke': [0, 27],
	'send-eth': [0, 3],
	'send-usdc': [0, 15],
	siwe: [0, 5],
	'uniswap-swap': [0, 11],
	'uniswapx-order': [0, 20],
	userop: [0, 29],
	'utb-swap-fails': [0, 8],
	'venus-update-delegate-2025': [0, 18]
};

describe('the core’s fixed formats are worded with their values', () => {
	it('examples, and a slot holding words does not match', async () => {
		const { valueOf } = await import('./values.ts');
		const row = (title: string, value: string) =>
			({ label: title, coreTitle: title, value, detail: null }) as never;
		expect(valueOf(row('Calldata', '164 bytes'), 'zh', 'zh-CN')).toBe('164 字节');
		expect(
			valueOf(
				row('Envelope', 'none: read as a transaction because it has `to`, `data`'),
				'zh',
				'zh-CN'
			)
		).toBe('无：因为它有 `to`, `data`，按交易读取');
		expect(valueOf(row('Calldata', 'many more bytes'), 'zh', 'zh-CN')).toBeNull();
		expect(valueOf(row('Calldata', '164 bytes'), 'en', 'en')).toBeNull();
	});
});

describe('Chinese pages are Chinese: the core’s English left, pinned per case', () => {
	for (const { id, report } of SNAPSHOTS)
		it(id, () => {
			const rows = rowsFor(report, 'zh').filter(
				(s) => s.worded.label.original || s.worded.value?.original
			);
			const [inSight, log] = ORIGINAL[id];
			expect(rows.filter((s) => s.inSight).length, 'in sight').toBeLessThanOrEqual(inSight);
			expect(rows.filter((s) => !s.inSight).length, 'in the log').toBeLessThanOrEqual(log);
		});
	it('no step headline and no card line carries the core’s English (descriptor words aside)', async () => {
		const { headlineOf, layerFormatOf, LAYER_WORDS: W } = await import('./headlines.ts');
		// A sentence of English: three lowercase words in a row, outside a contract's quoted words
		// (function names, list titles and revert reasons are values, not prose).
		const isEnglish = (t: string) =>
			/\b[a-z]{2,} [a-z]{2,} [a-z]{2,}\b/.test(t.replace(/“[^”]*”/g, ''));
		for (const { id, report } of SNAPSHOTS) {
			const L = stepsFor(report);
			const f = layerFormatOf(report, '1', [], 'zh', 'zh-CN');
			for (const k of ['facts', 'simulation', 'declarations', 'interpretation'] as const)
				expect(isEnglish(headlineOf(k, L[k], report, W.zh, f)), `${id} ${k}`).toBe(false);
			const c = cardFor(report, 'zh')!;
			for (const p of c.points)
				if (!p.verbatim) expect(isEnglish(p.text), `${id} point`).toBe(false);
			for (const r of c.rows)
				if (!r.answer.verbatim && !r.things?.length)
					expect(isEnglish(r.answer.text), `${id} ${r.key}`).toBe(false);
		}
	});
});

/**
 * Which cases take the attention level, and why (attention.ts): the judgment, case by case.
 * point: the core raises a point; flag: a third party's flag or a block-list hit on the
 * counterparty; standingPower: 以后 leaves a standing power over the signer's assets or account.
 */
const ATTENTION: Record<string, string[]> = {
	'aave-borrow': [],
	'approve-permit2': [],
	'bayc-instagram-transfer-2022': ['flag'],
	'bybit-2025': ['point', 'flag', 'standingPower'],
	'curve-dns-approve-2022': ['point', 'flag', 'standingPower'],
	'eip7702-batch-approve-2025': ['point', 'flag', 'standingPower'],
	'kevin-rose-seaport-2023': ['point'],
	'lido-stake': [],
	'okx-swap-fails': [],
	'pepe-permit2-batch-2024': ['point', 'standingPower'],
	'permit2-signature': [],
	'radiant-2024-arbitrum': ['flag', 'standingPower'],
	'safe-multisend': [],
	'safe-revoke': [],
	'send-eth': [],
	'send-usdc': [],
	siwe: [],
	'uniswap-swap': [],
	// uniswapx-order: not pinned until the core stops raising a small fee share as the point.
	userop: [],
	'utb-swap-fails': [],
	'venus-update-delegate-2025': ['flag', 'standingPower']
};

describe('one attention level, only where it is due', () => {
	for (const { id, report } of SNAPSHOTS)
		it(id, async () => {
			const { attentionOf } = await import('./attention.ts');
			if (!(id in ATTENTION)) return expect(id).toBe('uniswapx-order');
			for (const code of CODES)
				expect(attentionOf(cardFor(report, code)!).why, code).toEqual(ATTENTION[id]);
		});
	it('routine cards (sends, swaps, a capped or listed approval, a sign-in) take none', () => {
		for (const id of [
			'send-eth',
			'send-usdc',
			'uniswap-swap',
			'approve-permit2',
			'siwe',
			'lido-stake'
		])
			expect(ATTENTION[id]).toEqual([]);
	});
});

describe('a failing run says what failing means', () => {
	for (const { id, report } of SNAPSHOTS)
		it(id, () => {
			const failing = ['okx-swap-fails', 'utb-swap-fails'].includes(id);
			for (const code of CODES)
				expect(cardFor(report, code)!.failNote, code).toBe(
					failing
						? code === 'zh'
							? '如果仍然发送，这笔交易会失败并照样消耗手续费'
							: 'If sent anyway, it fails and still costs the fee'
						: null
				);
		});
	it('okx: attempted transfers of the reverted run read "reached, then reverted", never "done"', () => {
		const r = snapshot('okx-swap-fails');
		const rows = Object.values(digestFor(r))
			.flatMap((g) => g.flatMap((x) => x.rows))
			.filter((x) => x.id.startsWith('attempted:'));
		expect(rows.length).toBeGreaterThan(0);
		for (const x of rows)
			expect(x.values.at(-1)).toEqual({ kind: 'word', word: 'reachedThenReverted' });
		expect(LAYER_WORDS.zh.digest.word.reachedThenReverted).toBe('运行到这一步（随后整笔回滚）');
	});
	it('okx: the receiver whose low 160 bits are the sender reads as you on the card', () => {
		for (const code of CODES) {
			const what = cardFor(snapshot('okx-swap-fails'), code)!.rows.find((x) => x.key === 'what')!;
			const receiver = what.things?.find((x) => x.kind === 'arg' && x.name === 'receiver');
			expect(receiver && 'value' in receiver ? receiver.value : null).toBe(
				code === 'zh'
					? '你自己（这个数值的后 20 字节就是你的地址）'
					: 'you (this number’s last 20 bytes are your address)'
			);
		}
	});
});

describe('words that were noise or unclear', () => {
	it('kevin-rose: who pays whom', () => {
		const t = cardText(cardFor(snapshot('kevin-rose-seaport-2023'), 'zh')!).join('\n');
		expect(t).toContain('成交的人要付出 43 项：1 项付给你，42 项付给其他地址');
		expect(t).not.toContain('要求支付');
	});
	it('“the same as” says with what', () => {
		const t = cardText(cardFor(snapshot('send-eth'), 'zh')!).join('\n');
		expect(t).not.toContain('模拟结果一致');
	});
	it('kevin-rose step ④: the order’s items from typed data, the first three then “另有 N 个”', () => {
		const rows = digestFor(snapshot('kevin-rose-seaport-2023')).interpretation.flatMap(
			(g) => g.rows
		);
		const gives = rows.find((x) => x.id === 'signed:gives')!;
		expect(gives.values[0]).toEqual({ kind: 'count', n: 41, of: 'items' });
		const list = gives.values[1] as { kind: string; items: { symbol: string }[]; shown: number };
		expect(list.kind).toBe('list');
		expect(list.shown).toBe(3);
		expect(list.items.length).toBeGreaterThan(3);
		expect(rows.find((x) => x.id === 'signed:gets')?.values[0]).toMatchObject({ symbol: 'ETH' });
		expect(rows.find((x) => x.id === 'signed:others')?.values[0]).toEqual({
			kind: 'count',
			n: 42,
			of: 'items'
		});
		expect(LAYER_WORDS.zh.digest.moreItems(38)).toBe('另有 38 个');
	});
	it('the step state says what was not determined, in a few words, never the generic sentence', () => {
		for (const { id, report } of SNAPSHOTS) {
			const L = stepsFor(report);
			const d = digestFor(report);
			for (const k of ['facts', 'simulation', 'declarations', 'interpretation'] as const) {
				const st = stepState(k, L[k], d[k], false, 'zh', 'zh-CN', LAYER_WORDS.zh);
				if (st.state === 'toRead') {
					expect(st.what, `${id} ${k}`).toBeTruthy();
					expect(st.what).not.toMatch(/有没能确定或值得读/);
					expect([...st.what!].length, `${id} ${k}: ${st.what}`).toBeLessThanOrEqual(40);
				} else expect(st.what).toBeNull();
			}
		}
	});
});

describe('step ⑤: a nonce as wallets show it', () => {
	it('decimal, with its hex beside it', async () => {
		const { nonceText } = await import('./rows.ts');
		expect(nonceText('0x1d0130', 'zh')).toBe('1900848（0x1d0130）');
		expect(nonceText('0x1d0130', 'en')).toBe('1900848 (0x1d0130)');
		expect(nonceText('7', 'zh')).toBe('7');
	});
});

describe('smaller things (round 22 follow-up)', () => {
	it('before a network is chosen, a raw amount of an unknown token is "数额待定"', async () => {
		const { overviewOf } = await import('./overview.ts');
		const { cardOf } = await import('./card.ts');
		const { OVERVIEW_WORDS } = await import('./words.ts');
		const { formatOf } = await import('./fixtures.ts');
		const r = snapshot('send-usdc');
		for (const s of r.overview!.what.slots as { kind: string; amount?: { raw?: boolean } }[])
			if (s.kind === 'Amount' && s.amount) s.amount.raw = true;
		const f = formatOf(r, 'zh');
		const ov = overviewOf(r, f, OVERVIEW_WORDS.zh)!;
		const c = cardOf(r, ov, { ...f, kindName: '', notReduced: '', noNetwork: true });
		const asset = c.rows[0].things!.find((x) => x.kind === 'asset');
		expect(asset && 'amount' in asset ? asset.amount : null).toBe(
			'数额待定：选了网络才知道是哪种代币'
		);
		const known = cardOf(r, ov, { ...f, kindName: '', notReduced: '' });
		const a2 = known.rows[0].things!.find((x) => x.kind === 'asset');
		expect(a2 && 'amount' in a2 ? a2.amount : '').not.toContain('数额待定');
	});
	it('the account page’s pack and the advanced panel speak plainly in Chinese', async () => {
		const { LOCALES } = await import('../i18n/locales.ts');
		const zh = LOCALES.find((l) => l.code === 'zh')!.messages;
		expect(zh.account.packTitle('100')).toBe('100 点');
		expect(zh.form.auditors).toBe('你信任的审计方（地址，可选）');
		expect(zh.form.appDataLegend).not.toMatch(/^CoW 订单的 app data$/);
		expect(Object.values(zh.form.set)).not.toContain('app data');
	});
});
