// The plain paragraph's sheet and its mechanical checks: support (every name, number, count and
// concept the card's), relations licensed by typed evidence, grades kept, no verdict, the tone
// both readers accept, length, one gloss, the action's term. Adversarial cases in both languages.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BATCH_APPROVE_SEND, BATCH_DISPERSE } from './fixtures/recorded.ts';
import { plainProblems, plainSheetOf, type PlainSheet } from './plain-facts.ts';
import { overviewSaid } from '#lib/server/ai/brief.ts';
import { PLAIN_GLOSSARY, UI_KEY } from './plain-glossary.ts';
import { GLOSSARIES } from '#lib/ui/i18n/glossary/index.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

const snapshot = (id: string) =>
	({
		result: JSON.parse(
			readFileSync(new URL(`../ui/showcase/snapshots/${id}.json`, import.meta.url), 'utf8')
		).report
	}) as unknown;

/** Recorded batch (core review case): call 1 approves 0x4444… for unlimited USDC, call 2 sends 1 USDC to 0x5555…. */
let batch: unknown;
let sheet: PlainSheet;
const card = (view: unknown, tag: 'en' | 'zh' | 'zh-TW') =>
	overviewSaid(view, tag).map((l) => l.text);
const rules = (text: string, view: unknown, tag: 'en' | 'zh' | 'zh-TW') =>
	plainProblems(text, plainSheetOf(view)!, card(view, tag), tag).map((p) => p.rule);

beforeAll(() => {
	batch = BATCH_APPROVE_SEND;
	sheet = plainSheetOf(batch)!;
});

describe('the sheet of a batch', () => {
	it('has each call’s own facts, the run’s movements, and the relations they license', () => {
		const text = sheet.facts.map((f) => f.text).join('\n');
		expect(text).toMatch(/call 1: AllowUnlimited/);
		expect(text).toMatch(/call 2: SendAsset/);
		// The run moves only what the request states (1 USDC to 0x5555…): it adds nothing, so the
		// writer is not shown it (and a paragraph may not say it).
		expect(sheet.runAdds).toBe(false);
		expect(text).not.toMatch(/in the simulation/);
		const kinds = sheet.relations.map((r) => r.kind);
		expect(kinds).toEqual(expect.arrayContaining(['order', 'destination']));
		// The spender (0x4444…) is not the contract call 2 calls (USDC): no "the same party".
		expect(kinds).not.toContain('same_party');
		// Nothing typed says what is left of the allowance after the run: no "remains".
		expect(kinds).not.toContain('remains');
		expect(sheet.term?.say.zh).toBe('授权');
		expect(sheet.glossary.map((g) => g.key)).toEqual(['allowance', 'unlimited']);
	});
	it('the card text says each call, "Call 2: …" / "调用 2：…"', () => {
		expect(card(batch, 'en')).toEqual(
			expect.arrayContaining([expect.stringMatching(/^Call 2: /), expect.stringMatching(/2 calls/)])
		);
		expect(card(batch, 'zh')).toEqual(expect.arrayContaining([expect.stringMatching(/^调用 2：/)]));
	});
});

describe('a paragraph that rests on the facts passes', () => {
	it.each([
		[
			'en',
			'You first approve 0x4444…4444 for unlimited USDC (an allowance lets it take this token from your account later), then send 1 USDC to 0x5555…5555.'
		],
		[
			'zh',
			'你先授权 0x4444…4444 动用无上限的 USDC（允许它之后从你的账户转走这种代币），再把 1 USDC 转给 0x5555…5555。'
		]
	] as const)('%s', (tag, text) => {
		expect(rules(text, batch, tag)).toEqual([]);
	});
});

describe('each check, fail closed', () => {
	const en = (text: string) => rules(text, batch, 'en');
	const zh = (text: string) => rules(text, batch, 'zh');
	it('a verdict or reassurance, direct or implied, in either language', () => {
		expect(
			en('You approve 0x4444…4444 for USDC, a standard practice that is safe to sign.')
		).toContain('plain_verdict');
		expect(
			en('You approve 0x4444…4444 for USDC; this is common and nothing to worry about.')
		).toContain('plain_verdict');
		expect(zh('你授权 0x4444…4444 动用 USDC，这是常见操作，可以放心签。')).toContain(
			'plain_verdict'
		);
		expect(zh('你授权 0x4444…4444 动用 USDC，风险低。')).toContain('plain_verdict');
	});
	it('openers, metaphors, exclamations, questions, filler, lectures', () => {
		expect(zh('简单来说，你授权 0x4444…4444 动用 USDC，就像把银行卡交给别人！')).toContain(
			'plain_tone'
		);
		expect(en('Basically, you approve 0x4444…4444 for USDC, like a key to your wallet.')).toContain(
			'plain_tone'
		);
		expect(en('You approve 0x4444…4444 for USDC. Why does it matter?')).toContain('plain_tone');
		expect(zh('需要注意的是，你授权 0x4444…4444 动用 USDC。')).toContain('plain_tone');
		expect(en('On the blockchain, you approve 0x4444…4444 for USDC.')).toContain('plain_tone');
		expect(zh('您授权 0x4444…4444 动用 USDC。')).toContain('plain_tone');
	});
	it('a number, a name, a count or a concept the facts do not give', () => {
		expect(en('You approve 0x4444…4444 for USDC, then send 2 USDC to 0x5555…5555.')).toContain(
			'plain_unsupported'
		);
		expect(en('You approve Uniswap for USDC, then send 1 USDC to 0x5555…5555.')).toContain(
			'plain_unsupported'
		);
		expect(zh('你先授权 0x4444…4444 动用 USDC，再把 1 USDC 分给三个地址。')).toContain(
			'plain_unsupported'
		);
		// A swap is not what this batch does.
		expect(en('You approve 0x4444…4444 for USDC and swap 1 USDC.')).toContain('plain_unsupported');
		// "Membership" is a guess at intent no fact states.
		expect(zh('你授权 0x4444…4444 动用 USDC，用来买会员。')).toContain('plain_unsupported');
	});
	it('a connective only with the typed relation it needs', () => {
		// Purpose and "used up" have no typed evidence today.
		expect(en('You approve 0x4444…4444 for USDC so that it can pay 0x5555…5555.')).toContain(
			'plain_relation'
		);
		expect(zh('你授权 0x4444…4444 动用 USDC，它随即用掉这笔额度。')).toContain('plain_relation');
		// "Stays in force" needs the card's later answer, which this batch has none of.
		expect(en('You approve 0x4444…4444 for USDC, which stays in force.')).toContain(
			'plain_relation'
		);
		// "The same contract" needs the spender to be the contract a later call calls.
		expect(
			en('You approve 0x4444…4444 for USDC, then the same contract receives 1 USDC.')
		).toContain('plain_relation');
		// "From then on" says when a change holds, not an order of calls (round 8).
		const order = (t: string) => rules(t, batch, 'en').filter((r) => r === 'plain_relation').length;
		expect(order('You approve 0x4444…4444 for USDC; from then on it may move it.')).toBe(0);
	});
	it('a full address, or one party said twice by address', () => {
		expect(en('You approve 0x4444444444444444444444444444444444444444 for USDC.')).toContain(
			'plain_address'
		);
		expect(en('You approve 0x4444…4444 for USDC and 0x4444…4444 may take it.')).toContain(
			'plain_address'
		);
	});
	it('the action’s own term kept, with plain words around it', () => {
		expect(zh('你让 0x4444…4444 可以转走你的 USDC，再把 1 USDC 转给 0x5555…5555。')).toContain(
			'plain_term'
		);
	});
	it('one gloss at most', () => {
		expect(
			zh(
				'你授权（允许对方之后转走这种代币）0x4444…4444 动用无上限（你现在和以后持有的都算）的 USDC。'
			)
		).toContain('plain_gloss');
	});
	it('length: two sentences at most, each within its ceiling', () => {
		expect(
			en('You approve 0x4444…4444 for USDC. Then you send 1 USDC. It runs in order.')
		).toContain('plain_length');
		const long = `You approve 0x4444…4444 for USDC ${'and then you send more of it again '.repeat(6)}.`;
		expect(en(long)).toContain('plain_length');
	});
});

describe('grades kept', () => {
	const okx = snapshot('okx-swap-fails');
	it('a failing run is said as failing', () => {
		expect(rules('You call uniswapV3SwapTo on DexRouter.', okx, 'en')).toContain('plain_grade');
		expect(
			rules(
				'You call uniswapV3SwapTo on DexRouter; in the simulation it fails with "Min return not reached".',
				okx,
				'en'
			)
		).not.toContain('plain_grade');
	});
	it('a raw argument is never an amount of a token', () => {
		expect(rules('You swap 128812731 USDT on DexRouter; it fails.', okx, 'en')).toEqual(
			expect.arrayContaining(['plain_raw'])
		);
	});
});

describe('the glossary', () => {
	it('shares its keys and a form with the UI glossary where that has the term', () => {
		for (const g of PLAIN_GLOSSARY) {
			const key = UI_KEY[g.key];
			if (!key) continue;
			for (const tag of ['en', 'zh'] as const) {
				const ui = GLOSSARIES[tag][key];
				expect(ui, `${g.key} ${tag}`).toBeTruthy();
				const forms = ui.forms.map((f) => f.toLowerCase());
				expect(
					g.forms[tag].some((f) => forms.includes(f.toLowerCase())),
					`${g.key} ${tag}: ${g.forms[tag]} vs ${ui.forms}`
				).toBe(true);
			}
		}
	});
});

describe('whom it addresses: the card’s perspective', () => {
	it('the reader is not the signer (Report.perspective Observer): never "you", in either language', () => {
		const observer = structuredClone(BATCH_APPROVE_SEND) as { value: Record<string, unknown> };
		observer.value.perspective = { kind: 'Observer' };
		const s = plainSheetOf(observer)!;
		expect(s.subject).toBe('observer');
		expect(s.facts.map((f) => f.text).join('\n')).not.toMatch(/\byou\b/);
		const of = (text: string, tag: 'en' | 'zh') =>
			plainProblems(text, s, card(observer, tag), tag).map((p) => p.rule);
		expect(
			of('You first approve 0x4444…4444 for unlimited USDC, then send 1 USDC to 0x5555…5555.', 'en')
		).toContain('plain_subject');
		expect(
			of('你先授权 0x4444…4444 动用无上限的 USDC，再把 1 USDC 转给 0x5555…5555。', 'zh')
		).toContain('plain_subject');
		expect(
			of(
				'The signer first approves 0x4444…4444 for unlimited USDC, then sends 1 USDC to 0x5555…5555.',
				'en'
			)
		).not.toContain('plain_subject');
	});
});

/**
 * Core round 25: the typed rows that relate a batch's parts (the recorded Disperse batch, with the
 * rows the core now adds: each change's call, the allowance used, what is left of it).
 */
describe('the relations core round 25 types', () => {
	const DISPERSE = '0xD152f549545093347A162Dce210e7293f1452150';
	const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
	const ME = '0xF977814e90dA44bFA03b6295A0616a897441aceC';
	const withRows = (used: boolean) => {
		type Rows = Record<string, unknown> & {
			overview: { changes: Record<string, unknown>[] };
			simulation: Record<string, unknown>;
		};
		const v = structuredClone(BATCH_DISPERSE) as unknown as { value: Rows };
		for (const c of v.value.overview.changes) c.calls = [2];
		v.value.simulation.allowance_uses = used
			? [
					{
						call: 2,
						token: USDC,
						owner: ME,
						spender: DISPERSE,
						through_permit2: false,
						amount_raw: '500000',
						source: { kind: 'Granted', call: 1 },
						symbol: 'USDC',
						decimals: 6,
						basis: { kind: 'Simulated', on: 'the state' }
					}
				]
			: [];
		v.value.simulation.allowances_left = [
			{
				token: USDC,
				owner: ME,
				spender: DISPERSE,
				through_permit2: false,
				amount_raw: used ? '0' : null,
				unlimited: false,
				expiration: null,
				unread: used ? null : { kind: 'NoAnswer' },
				set_in: 1,
				set_in_run: true,
				used,
				symbol: 'USDC',
				decimals: 6,
				basis: used
					? { kind: 'Simulated', on: 'the state' }
					: { kind: 'Inconclusive', reason: 'no answer' }
			}
		];
		return v;
	};
	it('says which call moves what, who took it with which allowance, and that none is left', () => {
		const s = plainSheetOf(withRows(true))!;
		const by = (k: string) => s.relations.filter((r) => r.kind === k).map((r) => r.text);
		// Worded neutrally (leaves / arrives in), never "lose / gain" (a verdict word to the checks).
		expect(by('in_call').join('\n')).toMatch(/USDC leaves your account during call 2/);
		expect(by('in_call').join('\n')).not.toMatch(/\b(?:lose|loses|gain|gains)\b/);
		expect(by('allowance_used')).toEqual([
			expect.stringMatching(
				/during call 2, .+ takes 0\.5 USDC from you, using the allowance granted in call 1/
			)
		]);
		expect(by('allowance_used_up')).toHaveLength(1);
		expect(by('allowance_left')).toEqual([expect.stringMatching(/zero: nothing is left/)]);
	});
	it('licenses "used up" and "with the allowance" only where the run types them', () => {
		const used = withRows(true);
		const unread = withRows(false);
		const text = 'Disperse takes the 0.5 USDC with the allowance and uses it up.';
		const relation = (v: unknown) =>
			plainProblems(text, plainSheetOf(v)!, card(v, 'en'), 'en')
				.filter((p) => p.rule === 'plain_relation')
				.map((p) => p.message);
		expect(relation(used)).toEqual([]);
		expect(relation(unread).join('\n')).toMatch(/used up|allowance used/);
		// Undetermined, never zero.
		const left = plainSheetOf(unread)!.relations.filter((r) => r.kind === 'allowance_left');
		expect(left.map((r) => r.text)).toEqual([expect.stringMatching(/not determined/)]);
	});
});

describe('a mined transaction, read by someone who did not send it (round 8)', () => {
	const mined = (file: string) =>
		JSON.parse(
			readFileSync(new URL(`../ui/result/mined/${file}.json`, import.meta.url), 'utf8')
		) as unknown;
	it('its facts are the sender’s, in the past where they are what it did, the run’s as the run says', () => {
		const s = plainSheetOf(mined('worked-before'))!;
		expect(s.subject).toBe('observer');
		expect(s.tense).toBe('past');
		const text = s.facts.map((f) => f.text).join('\n');
		expect(text).toMatch(/^P1: |a transaction the sender sent/m);
		expect(text).toMatch(/the sender gave 0\.00871 ETH/);
		expect(text).toMatch(/in the simulation, the sender sends out 0\.00871 ETH/);
		expect(text).not.toMatch(/\byou\b|\byour\b|the sender (?:send|give|sign)\b/);
		// It succeeded on chain: nothing to say about that, as of a run that succeeds.
		expect(text).not.toMatch(/on chain \(its receipt\)/);
	});
	it('the card the writer sees is in the same voice: never "You call"', () => {
		const said = card(mined('worked-before'), 'en').join('\n');
		expect(said).not.toMatch(/\bYou\b/);
		expect(said).toMatch(/This transaction calls/);
		expect(card(mined('worked-before'), 'zh').join('\n')).not.toMatch(/你/);
	});
	it('a failed receipt is a fact of its own, and is said', () => {
		const view = mined('utb-before');
		const s = plainSheetOf(view)!;
		expect(s.mined).toBe('Failed');
		expect(s.facts.map((f) => f.text)).toContain(
			'on chain (its receipt): the transaction failed (reverted)'
		);
		const said = (t: string) => rules(t, view, 'en');
		expect(
			said('The sender sent a transaction to 0x1b6257…59183D, which Elume could not identify.')
		).toContain('plain_grade');
		expect(
			said(
				'The sender sent a transaction to 0x1b6257…59183D, which Elume could not identify; it failed on chain.'
			)
		).not.toContain('plain_grade');
	});
	it('what it did is said in the past, never "you" (en); the Chinese writer is told, not checked', () => {
		const view = mined('worked-before');
		expect(rules('The sender sends 0.00871 ETH to 0xFEEEEE…0a7ffC.', view, 'en')).toContain(
			'plain_subject'
		);
		expect(rules('You sent 0.00871 ETH to 0xFEEEEE…0a7ffC.', view, 'en')).toContain(
			'plain_subject'
		);
		expect(rules('The sender sent 0.00871 ETH to 0xFEEEEE…0a7ffC.', view, 'en')).not.toContain(
			'plain_subject'
		);
		expect(rules('你已把 0.00871 ETH 转给 0xFEEEEE…0a7ffC。', view, 'zh')).toContain(
			'plain_subject'
		);
	});
});

describe('round 8b: what the checks read as a claim', () => {
	it('a sign-in’s site is named in the facts (it has a name, no address)', () => {
		expect(plainSheetOf(snapshot('siwe'))!.facts.map((f) => f.text)).toContain(
			'what you sign: SignIn; Site: app.example.com'
		);
	});
	it('"USDC moves from A to B" is a movement, not a permission; "全部进入" is all of it arriving, not unlimited', async () => {
		const { claimsOf } = await import('./repeats.ts');
		expect([
			...claimsOf(
				'In the simulation, ≈443.196 USDC moves from 0x2Cd1…aCCec2 to 0x1da3…6398a9.',
				'en'
			).concepts
		]).not.toContain('grants');
		expect([...claimsOf('Permit2 may move your USDT.', 'en').concepts]).toContain('grants');
		expect([...claimsOf('It lets 0xD8AE…67BC move all of it.', 'en').concepts]).toContain('grants');
		expect([
			...claimsOf('模拟中 ≈443.196 USDC 全部进入 0x1da3…6398a9。', 'zh').concepts
		]).not.toContain('unlimited');
		expect([...claimsOf('它可以转走你全部的 USDC。', 'zh').concepts]).toContain('unlimited');
	});
});

describe('zh-TW: the same checks in Taiwan Chinese', () => {
	const tw = (text: string) => rules(text, batch, 'zh-TW');
	it('a paragraph that rests on the facts passes, and keeps the term 授權', () => {
		expect(sheet.term?.say['zh-TW']).toBe('授權');
		expect(
			tw(
				'你先授權 0x4444…4444 動用無上限的 USDC（讓它之後可以從你這裡轉走這種代幣），再把 1 USDC 轉給 0x5555…5555。'
			)
		).toEqual([]);
		expect(tw('你先讓 0x4444…4444 動用無上限的 USDC，再把 1 USDC 轉給 0x5555…5555。')).toContain(
			'plain_term'
		);
	});
	it('a verdict or reassurance, the tone, a count, a connective', () => {
		expect(tw('你授權 0x4444…4444 動用 USDC，這很常見，可以放心簽。')).toContain('plain_verdict');
		expect(tw('你授權 0x4444…4444 動用 USDC，風險不大。')).toContain('plain_verdict');
		expect(tw('簡單來說，你授權 0x4444…4444 動用 USDC，就像把提款卡交給別人！')).toContain(
			'plain_tone'
		);
		expect(tw('需要注意的是，你授權 0x4444…4444 動用 USDC。')).toContain('plain_tone');
		expect(tw('您授權 0x4444…4444 動用 USDC。')).toContain('plain_tone');
		expect(tw('你先授權 0x4444…4444 動用 USDC，再把 1 USDC 分給三個地址。')).toContain(
			'plain_unsupported'
		);
		expect(tw('你授權 0x4444…4444 動用 USDC，用來買會員。')).toContain('plain_unsupported');
		expect(tw('你授權 0x4444…4444 動用 USDC，它隨即用掉這筆額度。')).toContain('plain_relation');
	});
});
