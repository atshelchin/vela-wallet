// Template sentences carry every flag of their point, or are refused; and they
// render every recorded showcase snapshot with no empty slot.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evidenceOf, gistOf, type GistPoint } from './evidence.ts';
import { EXPLAIN_LOCALES } from './locales.ts';

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const allow = (over: Partial<GistPoint> = {}): GistPoint => ({
	kind: 'Allow',
	asset: { symbol: 'USDC', address: USDC, native: false, tokenId: '', symbolIsClaim: true },
	amount: {
		text: '100',
		unlimited: false,
		atMost: false,
		atLeast: false,
		raw: false,
		increase: false
	},
	party: { address: '0x1111111111111111111111111111111111111111', role: 'Spender', name: '' },
	until: null,
	usableUntil: null,
	counter: null,
	account: '',
	via: null,
	basis: 'Verified',
	source: { section: '', title: '' },
	cites: [],
	...over
});
const en = (p: GistPoint) => EXPLAIN_LOCALES.en.gist.point(p, 'USDC');
const zh = (p: GistPoint) => EXPLAIN_LOCALES.zh.gist.point(p, 'USDC');

describe('templates carry their flags', () => {
	it('an increase is said as more', () => {
		const p = allow({ amount: { ...allow().amount!, increase: true } });
		expect(en(p)).toContain('100 USDC more');
		expect(zh(p)).toContain('（追加）');
	});

	it("an account's assets are that account's, not yours", () => {
		const p = allow({ account: '0x2222222222222222222222222222222222222222' });
		expect(en(p)).toContain('of the account 0x2222222222222222222222222222222222222222');
		expect(en(p)).not.toContain('yours');
		expect(zh(p)).toContain('账户 0x2222222222222222222222222222222222222222 的');
	});

	it("a hook's permit applies only if the order is filled", () => {
		const p = allow({
			via: { phase: 'pre', target: '0x3333333333333333333333333333333333333333' }
		});
		expect(en(p)).toMatch(/^If the order is filled, a hook before the trade gives/);
		expect(zh(p)).toMatch(/^若订单成交，成交前的钩子会给/);
	});

	it('raw units, bounds, a test run, an unnamed party, a delegate call', () => {
		expect(en(allow({ amount: { ...allow().amount!, raw: true, atMost: true } }))).toContain(
			"up to 100 in the token's smallest units of"
		);
		expect(en(allow({ basis: 'Simulated' }))).toMatch(/^In a test run, /);
		expect(zh(allow({ basis: 'Simulated' }))).toMatch(/^模拟显示，/);
		const send = allow({ kind: 'Send', party: null });
		expect(en(send)).toContain('an address the report does not name');
		expect(zh(send)).toContain('一个报告没有给出的地址');
		const call = allow({ kind: 'Execute', asset: null, amount: null, operation: 'DelegateCall' });
		expect(en(call)).toContain('as your account itself');
	});

	it("names what control changes, and a Safe's account as a Safe", () => {
		const control = allow({
			kind: 'Control',
			asset: null,
			amount: null,
			account: '0x2222222222222222222222222222222222222222',
			accountKind: 'Safe',
			controlKind: 'Implementation'
		});
		expect(en(control)).toBe(
			'For the Safe 0x2222222222222222222222222222222222222222, its implementation (the code it runs) changes to 0x1111111111111111111111111111111111111111.'
		);
		expect(zh(control)).toBe(
			'Safe 账户 0x2222222222222222222222222222222222222222 的实现（运行的代码）会换成 0x1111111111111111111111111111111111111111。'
		);
		expect(en({ ...control, controlKind: 'Something new' })).toBeNull();
		expect(en({ ...control, accountKind: 'Vault' })).toBeNull();
	});

	it('says a group of amounts by its total, or refuses it', () => {
		const total = { ...allow().amount!, text: '300' };
		expect(en(allow({ kind: 'Send', count: 3, total }))).toContain('300 USDC');
		expect(en(allow({ kind: 'Send', count: 3 }))).toBeNull();
	});

	it('refuses what it cannot say faithfully', () => {
		expect(en(allow({ operation: 'StaticCall' }))).toBeNull();
		expect(zh(allow({ operation: 'StaticCall' }))).toBeNull();
		expect(en(allow({ count: 3 }))).toBeNull(); // amounts of a group are not one amount
		expect(en(allow({ kind: 'Control', account: '' }))).toBeNull();
	});
});

describe('every recorded showcase snapshot', () => {
	const dir = new URL('../ui/showcase/snapshots/', import.meta.url);
	const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

	it.each(files)('%s renders with no empty slot, in every locale', (file) => {
		const { report } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
		const items = evidenceOf(report);
		const names = items.map((i) => `${i.label} ${i.text}`).join('\n');
		for (const p of gistOf(report, items).points) {
			for (const [code, l] of Object.entries(EXPLAIN_LOCALES)) {
				const text = l.gist.point(p, names);
				if (text === null) continue;
				expect(text, `${code} ${p.kind}`).not.toMatch(
					/undefined|null|NaN|\(\)|（）|\s[,.，。]|^\s|\s$| {2}|of \.|的。|给 。/
				);
			}
		}
	});
});

describe('templates read like sentences (polish round)', () => {
	it('cuts long amounts to six significant digits, never rounding, never the whole digits', async () => {
		const { cut } = await import('./templates.ts');
		expect(cut('0.10537917339163679')).toBe('0.105379');
		expect(cut('177.667143')).toBe('177.667');
		expect(cut('244.336477')).toBe('244.336');
		expect(cut('1234567.89')).toBe('1234567');
		expect(cut('100')).toBe('100');
	});

	it('says a long amount the ticket shows as "this", and a test run\'s as "about"', () => {
		const long = { ...allow().amount!, text: '0.10537917339163679', value: '0.10537917339163679' };
		const send = allow({ kind: 'Send', amount: long });
		expect(en(send)).toContain('this USDC');
		expect(zh(send)).toContain('这笔 USDC');
		expect(en({ ...send, amount: { ...long, simulated: true } })).toContain('about 0.105379 USDC');
	});

	it('names a party by the name the gist allows, else by address', () => {
		const permit2 = allow({
			party: {
				address: '0x000000000022d473030f116ddee9f6b43ac78ba3',
				role: 'Spender',
				name: '',
				identity: { name: 'Permit2', kind: 'KnownProtocol', basis: 'Verified' }
			}
		});
		expect(en(permit2)).toMatch(/^You are giving Permit2 permission/);
		const source = allow({
			party: {
				address: '0x6a000f20005980200259b80c5102003040001068',
				role: 'Via',
				name: '',
				identity: { name: 'AugustusV6', kind: 'ContractName', basis: 'Claim' }
			}
		});
		// The source's name as the name (the core round: its basis stays typed, not in prose).
		expect(en(source)).toContain('AugustusV6');
		expect(zh(source)).toContain('AugustusV6');
		expect(`${en(source)} ${zh(source)}`).not.toMatch(/its source calls|源码自称/);
	});

	it('says an expired signature first, and a batch library as a clause', () => {
		const expired = allow({
			standing: { kind: 'Expired', at: '2026-09-21 14:13:20 UTC', why: '', cites: [] }
		});
		expect(en(expired)).toMatch(
			/^This signature has expired \(2026-09-21 14:13:20 UTC\): on the current chain state it can no longer be used\. It would give /
		);
		expect(zh(expired)).toMatch(
			/^这张签名已经过期（2026-09-21 14:13:20 UTC），按现在的链上状态无法再使用。它本会给 /
		);
		// The unix number in brackets stays in the report.
		const dated = allow({
			standing: { kind: 'Expired', at: '2026-09-21 14:13:20 UTC (1790000000)', why: '', cites: [] },
			until: { text: '2027-01-15 08:00:00 UTC (1800000000)', never: false }
		});
		expect(en(dated)).not.toMatch(/\(1[78]\d{8}\)/);
		expect(zh(dated)).not.toMatch(/\(1[78]\d{8}\)/);
		const notYet = allow({
			standing: {
				kind: 'NotYetEffective',
				at: '',
				why: 'x',
				reason: 'NoApprovalToPermit2',
				cites: []
			}
		});
		expect(en(notYet)).toMatch(
			/^This cannot take effect yet: Permit2 has not been approved for this token\. You are giving/
		);
		expect(zh(notYet)).toMatch(/^这还不能生效：这个代币还没在链上授权给 Permit2。你在给/);
		const batch = allow({
			kind: 'Send',
			account: '0x2222222222222222222222222222222222222222',
			accountKind: 'Safe',
			through: {
				address: '0x9641d764fc13c8b624c04430c7356c1c7c8102e2',
				name: "Safe's MultiSendCallOnly 1.4.1"
			}
		});
		expect(en(batch)).toBe(
			"The Safe 0x2222222222222222222222222222222222222222 sends 100 USDC to 0x1111111111111111111111111111111111111111, through Safe's MultiSendCallOnly 1.4.1."
		);
		expect(zh(batch)).toContain("，通过 Safe's MultiSendCallOnly 1.4.1。");
	});
});

describe('a delegate named for your account at a contract', () => {
	it('says who may act for you, and where', () => {
		const p = allow({
			kind: 'Control',
			asset: null,
			amount: null,
			controlKind: 'Delegate',
			at: '0xfd36e2c2a6789db23113685031d7f16329158384'
		});
		expect(en(p)).toBe(
			'You are letting 0x1111111111111111111111111111111111111111 act for your account at the contract 0xfd36e2c2a6789db23113685031d7f16329158384.'
		);
		expect(zh(p)).toBe(
			'你在让 0x1111111111111111111111111111111111111111 在合约 0xfd36e2c2a6789db23113685031d7f16329158384 上代表你的账户行事。'
		);
		expect(EXPLAIN_LOCALES.en.actions.Control.test(en(p)!)).toBe(true);
		expect(EXPLAIN_LOCALES.zh.actions.Control.test(zh(p)!)).toBe(true);
	});
});

describe('a batch and an order said as a whole', () => {
	it('gives the count of permissions to one party', async () => {
		const { manyTemplate } = await import('./templates.ts');
		const one = allow({
			amount: { ...allow().amount!, unlimited: true },
			until: { text: 'until you revoke it', never: true },
			basis: 'Simulated'
		});
		const ten = Array.from({ length: 10 }, () => one);
		expect(manyTemplate(ten, 'zh')).toBe(
			'你在给 0x1111111111111111111111111111111111111111 动用你的 10 种代币的权限；模拟显示每种都额度无限，没有到期时间。'
		);
		expect(manyTemplate(ten, 'en')).toBe(
			'You are giving 0x1111111111111111111111111111111111111111 permission to spend 10 of your tokens; in a test run, each has no limit and no expiry.'
		);
	});

	it('says an order as N items of M collections for X in total', async () => {
		const { orderTemplate } = await import('./templates.ts');
		const o = {
			items: 41,
			collections: 9,
			back: {
				asset: { symbol: 'ETH', address: '', native: true, tokenId: '', symbolIsClaim: false },
				amount: { ...allow().amount!, text: '0.000975' }
			}
		};
		const until = { text: '2032-12-31 00:00:00 UTC (1988064000)', never: false };
		expect(orderTemplate(o, until, 'ETH', 'en')).toBe(
			'You are signing a sell order: 41 items of 9 collections for 0.000975 ETH in total, until 2032-12-31 00:00:00 UTC.'
		);
		expect(orderTemplate(o, until, 'ETH', 'zh')).toBe(
			'你在签一张出售挂单：9 个合集的 41 件物品，总共换 0.000975 ETH，有效期至 2032-12-31 00:00:00 UTC。'
		);
	});
});

describe('zh-TW: the fallback sentences in Taiwan wording', () => {
	const tw = (p: GistPoint) => EXPLAIN_LOCALES['zh-TW'].gist.point(p, 'USDC');
	const P = '0x1111111111111111111111111111111111111111';
	it('a capped and an unlimited allowance', () => {
		expect(tw(allow({ amount: { ...allow().amount!, atMost: true } }))).toBe(
			`你正在授權 ${P} 最多動用你的 100 USDC。`
		);
		expect(
			tw(
				allow({
					amount: { ...allow().amount!, unlimited: true },
					until: { text: 'until you revoke it', never: true }
				})
			)
		).toBe(`你正在授權 ${P} 動用你的 USDC（${USDC}，名稱為代幣自稱），額度無上限，沒有到期時間。`);
		expect(tw(allow({ kind: 'Revoke' }))).toBe(
			`你正在撤銷 ${P} 對你的 USDC（${USDC}，名稱為代幣自稱）的授權。`
		);
	});

	it('an expired signature, one not yet effective, a send through a batch library', () => {
		expect(
			tw(
				allow({ standing: { kind: 'Expired', at: '2026-09-21 14:13:20 UTC', why: '', cites: [] } })
			)
		).toMatch(
			/^這個簽名已經過期（2026-09-21 14:13:20 UTC），依目前的鏈上狀態已無法再使用。它原本會授權 /
		);
		expect(
			tw(
				allow({
					standing: {
						kind: 'NotYetEffective',
						at: '',
						why: 'x',
						reason: 'NoApprovalToPermit2',
						cites: []
					}
				})
			)
		).toMatch(/^這還不能生效：這個代幣尚未在鏈上授權給 Permit2。你正在授權/);
		const batch = allow({
			kind: 'Send',
			account: '0x2222222222222222222222222222222222222222',
			accountKind: 'Safe',
			through: {
				address: '0x9641d764fc13c8b624c04430c7356c1c7c8102e2',
				name: "Safe's MultiSendCallOnly 1.4.1"
			}
		});
		expect(tw(batch)).toBe(
			`Safe 帳戶 0x2222222222222222222222222222222222222222 正在把 100 USDC 轉給 ${P}，透過 Safe's MultiSendCallOnly 1.4.1。`
		);
	});

	it('a delegate at a contract, a batch of permissions, an order as a whole', async () => {
		const { manyTemplate, orderTemplate } = await import('./templates.ts');
		const p = allow({
			kind: 'Control',
			asset: null,
			amount: null,
			controlKind: 'Delegate',
			at: '0xfd36e2c2a6789db23113685031d7f16329158384'
		});
		expect(tw(p)).toBe(
			`你正在讓 ${P} 在合約 0xfd36e2c2a6789db23113685031d7f16329158384 上代表你的帳戶行事。`
		);
		expect(EXPLAIN_LOCALES['zh-TW'].actions.Control.test(tw(p)!)).toBe(true);
		const one = allow({
			amount: { ...allow().amount!, unlimited: true },
			until: { text: 'until you revoke it', never: true },
			basis: 'Simulated'
		});
		expect(
			manyTemplate(
				Array.from({ length: 10 }, () => one),
				'zh-TW'
			)
		).toBe(`你正在授權 ${P} 動用你的 10 種代幣；模擬顯示每種都額度無上限，也沒有到期時間。`);
		const o = {
			items: 41,
			collections: 9,
			back: {
				asset: { symbol: 'ETH', address: '', native: true, tokenId: '', symbolIsClaim: false },
				amount: { ...allow().amount!, text: '0.000975' }
			}
		};
		expect(
			orderTemplate(
				o,
				{ text: '2032-12-31 00:00:00 UTC (1988064000)', never: false },
				'ETH',
				'zh-TW'
			)
		).toBe(
			'你正在簽署一張出售掛單：9 個系列的 41 件資產，總共換取 0.000975 ETH，有效至 2032-12-31 00:00:00 UTC。'
		);
	});
});
