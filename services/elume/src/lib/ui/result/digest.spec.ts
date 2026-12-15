/**
 * Contract 7's digests over every showcase recording, in both languages:
 * every label and word has its words, values are things (no core sentence),
 * a row's grade is its datum's own; the typed revert gives the error's name;
 * the compare values are written out from typed data (network as name · id,
 * the amount from the request's wei), never the core's sentence.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import { chainIdOfFacts } from '../identity/logos.svelte.ts';
import { compareDigestsOf, compareOf } from '../details/model.ts';
import { PARTY_WORDS } from './party-words.ts';
import {
	LAYER_WORDS,
	SteadyHeadlines,
	inspectionKey,
	layerFormatOf,
	stepHasContent,
	stepHeadline
} from './headlines.ts';
import { layersOf } from './layers.ts';
import {
	digestOf,
	partiesOf,
	pendingSteps,
	placeByGrade,
	profileGroups,
	shownAmount,
	units,
	viewChoices,
	type Digest,
	type DigestRow
} from './digest.ts';

const dir = 'src/lib/ui/showcase/snapshots';
const CASES = fs
	.readdirSync(dir)
	.filter((f) => f.endsWith('.json'))
	.map((f) => ({
		id: f.slice(0, -5),
		report: JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).report?.value as Report
	}))
	.filter((c) => c.report?.gist);
const byId = (id: string) => structuredClone(CASES.find((c) => c.id === id)!.report);

const ctxOf = (report: Report, extra = {}) => ({
	chainId: chainIdOfFacts(report.facts),
	chosen: false,
	chains: [],
	dataHost: 'ethereum-data.getvela.app',
	...extra
});
const rows = (d: Digest): DigestRow[] => Object.values(d).flatMap((g) => g.flatMap((x) => x.rows));

describe('step digests', () => {
	it('reads every recording', () => {
		expect(CASES.length).toBeGreaterThan(10);
	});

	for (const { id, report } of CASES) {
		it(`${id}: every label and word is worded in zh and en; values are things`, () => {
			const d = digestOf(report, ctxOf(report));
			for (const code of ['zh', 'en'] as const) {
				const w = LAYER_WORDS[code].digest;
				for (const r of rows(d)) {
					if ('word' in r.label) expect(w.label[r.label.word], r.label.word).toBeTruthy();
					else if ('claimant' in r.label) expect(r.label.claimant.length).toBeGreaterThan(0);
					else if ('owner' in r.label) expect(r.label.owner.address).toMatch(/^0x[0-9a-fA-F]{40}$/);
					else expect(r.label.party.length).toBeGreaterThan(0);
					for (const v of r.values) {
						if (v.kind === 'word') expect(w.word[v.word], v.word).toBeTruthy();
						// A code value is an identifier, never a sentence.
						if (v.kind === 'code') expect(v.text).not.toMatch(/\s\w+\s\w+\s/);
					}
				}
			}
			// One group per contract.
			const contracts = d.facts.filter((g) => g.kind === 'contract').map((g) => g.address);
			expect(new Set(contracts.map((a) => a?.toLowerCase())).size).toBe(contracts.length);
			// The function's signature once, as the row's value; its arguments under it.
			for (const g of d.facts.filter((x) => x.kind === 'function')) {
				expect(g.rows).toHaveLength(1);
				expect(g.rows[0].values[0].kind).toBe('code');
			}
		});
	}

	it('the request: network, the sender as you, the target, the amount from wei', () => {
		const report = byId('send-eth');
		const facts = digestOf(report, ctxOf(report)).facts;
		const req = facts.find((g) => g.kind === 'request')!.rows;
		expect(req.map((r) => r.id)).toEqual(['network', 'from', 'to', 'amount']);
		expect(req[0].values[0]).toEqual({ kind: 'network', id: '1', name: 'Ethereum' });
		expect(req[1].values[0]).toMatchObject({ kind: 'address', you: true });
		expect(req[3].values[0]).toMatchObject({ kind: 'amount', text: '0.0670312065', exact: true });
		expect(req[3].grade).toBe('fact');
	});

	it('a call by a channel’s ABI: ① keeps the selector, ④ the signature with every argument', () => {
		const report = byId('approve-permit2');
		const d = digestOf(report, ctxOf(report));
		expect(d.facts.map((g) => g.kind)).toEqual(['request', 'contract', 'function']);
		expect(d.facts[2].rows[0]).toMatchObject({
			label: { word: 'selector' },
			values: [{ kind: 'code', text: '0x095ea7b3' }],
			grade: 'fact'
		});
		const fn = d.interpretation[0].rows.find((r) => r.id.endsWith(':function'))!;
		expect(fn.values[0]).toEqual({ kind: 'code', text: 'approve(address,uint256)' });
		expect(fn.values[1]).toMatchObject({ kind: 'word', word: 'byChannel' });
		expect(fn.args?.map((a) => a.name)).toEqual(['_spender', '_value']);
		// The ABI is a channel's (Sourcify), not reproduced: an interpretation, not a fact.
		expect(fn.grade).toBe('interpretation');
	});

	it('a call by sources reproduced here: the function in ①, as a fact, with what it rests on', () => {
		const report = byId('approve-permit2');
		for (const c of report.contracts) if (c.call) c.call.standing = { kind: 'Reproduced' };
		for (const i of report.gist.items)
			if (i.decoded_call) i.decoded_call.abi = { kind: 'Reproduced' } as never;
		const d = digestOf(report, ctxOf(report));
		const fn = d.facts.find((g) => g.kind === 'function')!.rows[0];
		expect(fn.grade).toBe('fact');
		expect(fn.values[1]).toEqual({ kind: 'word', word: 'byReproduced', channel: null });
		expect(rows({ ...d, facts: [] }).some((r) => r.id.endsWith(':fnName'))).toBe(false);
	});

	it('a typed revert: the custom error by its name; the raw selector only without one', () => {
		const report = byId('approve-permit2');
		const decoded = { name: 'NothingToClaim', signature: 'NothingToClaim()' };
		const sim = report.simulation as unknown as { outcome: unknown };
		sim.outcome = {
			kind: 'Reverts',
			call: 1,
			revert: { kind: 'CustomError', decoded },
			text: 'NothingToClaim'
		};
		const outcome = digestOf(report, ctxOf(report)).simulation[0].rows[0];
		expect(outcome.values).toEqual([
			{ kind: 'word', word: 'reverts' },
			{ kind: 'code', text: 'NothingToClaim()' }
		]);
		expect(outcome.grade).toBe('simulation');
		// Decoded with a channel's ABI: the row rests on that claim too, and is graded by it.
		sim.outcome = {
			kind: 'Reverts',
			call: 1,
			revert: {
				kind: 'CustomError',
				decoded: { ...decoded, basis: { kind: 'Claim', source: 's' } }
			},
			text: 'NothingToClaim'
		};
		expect(digestOf(report, ctxOf(report)).simulation[0].rows[0].grade).toBe('interpretation');
		sim.outcome = {
			kind: 'Reverts',
			call: 1,
			revert: { kind: 'CustomError', decoded: null },
			text: 'NothingToClaim'
		};
		expect(digestOf(report, ctxOf(report)).simulation[0].rows[0].values[1]).toEqual({
			kind: 'code',
			text: 'NothingToClaim'
		});
	});

	it('the run’s outcome and gas, typed; the compiler its sources name', () => {
		const report = byId('approve-permit2');
		const d = digestOf(report, ctxOf(report));
		const run = d.simulation[0].rows;
		expect(run[0].values).toEqual([{ kind: 'word', word: 'succeeds' }]);
		expect(run.find((r) => r.id === 'gas')?.values).toEqual([{ kind: 'number', text: '48837' }]);
		// Sourcify's word on the sources (not reproduced here): its claim, in ③.
		const compiler = rows(d).find((r) => r.id.endsWith(':compiler'))!;
		// Out of its contract's group (a channel's claim, step ③): whose it is first, then the value.
		expect(compiler.values[0].kind).toBe('address');
		expect(compiler.values.slice(1)).toEqual([{ kind: 'code', text: '0.4.18+commit.9cf6e910' }]);
		expect(d.declarations[0].rows).toContain(compiler);
		// The descriptor's rendering is graded by its own basis (a claim).
		const seven = rows(d).find((r) => r.id === 'erc7730')!;
		expect(seven.grade).toBe('interpretation');
	});

	it('sources reproduced here name the channel they came from', () => {
		const report = byId('approve-permit2');
		const card = report.contracts.find((c) => c.card)!.card!;
		(card as { source: unknown }).source = { kind: 'Reproduced', channel: 'Sourcify' };
		card.source_basis = { kind: 'Verified', how: 'compiled here' } as never;
		const d = digestOf(report, ctxOf(report));
		const source = rows(d).find((r) => r.id.endsWith(':source'))!;
		expect(source.values).toEqual([{ kind: 'word', word: 'reproduced', channel: 'Sourcify' }]);
		expect(source.grade).toBe('fact');
		const sourcify = d.declarations[0].rows.find(
			(r) => 'party' in r.label && r.label.party === 'Sourcify'
		)!;
		expect(sourcify.values[1]).toEqual({ kind: 'word', word: 'sourceServedReproduced' });
	});

	it('the network’s name from the report’s typed chain; a directory’s name is its claim', () => {
		const report = byId('venus-update-delegate-2025');
		const d = digestOf(report, ctxOf(report));
		const net = d.facts[0].rows[0];
		expect(net.values[0]).toEqual({ kind: 'network', id: '56', name: 'BNB Smart Chain Mainnet' });
		expect(net.grade).toBe('fact');
		expect(d.declarations[0].rows.some((r) => r.id === 'chain-directory')).toBe(true);
	});

	it('the run: the signer’s changes signed, with their tokens', () => {
		const report = byId('uniswap-swap');
		const run = digestOf(report, ctxOf(report)).simulation[0].rows;
		const changes = run.find((r) => r.id === 'changes')!;
		expect(changes.values.every((v) => v.kind === 'amount' && v.signed)).toBe(true);
		// From the typed changes (`Overview.changes`), not the older reports' prose (`observed`),
		// which would satisfy the line above too: each carries the core's typed amount.
		expect(changes.values.every((v) => v.kind === 'amount' && !!v.amount)).toBe(true);
		expect(changes.grade).toBe('simulation');
	});

	/** A typed change of the run (`BalanceChange`). */
	const change = (
		account: string,
		is_signer: boolean,
		out: boolean,
		amount: object,
		basis?: object
	) => ({
		account,
		is_signer,
		asset: {
			decimals: 6,
			from_list: false,
			symbol: 'USDC',
			address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
			native: false,
			token_id: null,
			symbol_is_claim: false,
			from_directory: false,
			identity: null
		},
		sign: { kind: out ? 'Out' : 'In' },
		amount: {
			near: null,
			text: '100',
			unlimited: false,
			at_most: false,
			at_least: false,
			raw: false,
			increase: false,
			value: '100',
			simulated: true,
			...amount
		},
		token_id: null,
		basis: basis ?? { kind: 'Simulated', on: 'x' },
		source: { section: { kind: 'SimulationObserved' }, title: 'USDC', within: null, nth: null }
	});
	const OWNER = '0x1111111111111111111111111111111111111111';
	const TO = '0x2222222222222222222222222222222222222222';

	it('other accounts’ changes are never “your assets”: each account in its own row, named', () => {
		// transferFrom by the signer as spender: the owner's 100 USDC go to another account.
		const report = byId('send-usdc');
		(report.overview as unknown as { changes: unknown[] }).changes = [
			change(OWNER, false, true, {}),
			change(TO, false, false, {})
		];
		const run = digestOf(report, ctxOf(report)).simulation[0].rows;
		const mine = run.find((r) => r.id === 'changes')!;
		expect(mine.values).toEqual([{ kind: 'word', word: 'noChange' }]);
		const others = run.filter((r) => 'word' in r.label && r.label.word === 'otherChanges');
		expect(others.map((r) => r.values[0])).toEqual([
			expect.objectContaining({ kind: 'address', address: OWNER }),
			expect.objectContaining({ kind: 'address', address: TO })
		]);
		expect(others.map((r) => (r.values[1] as { sign?: string }).sign)).toEqual(['−', '+']);
		for (const code of ['zh', 'en'] as const)
			expect(LAYER_WORDS[code].digest.label.otherChanges).toBeTruthy();
	});

	it('a change’s amount by the shared formatter: raw units, at least, the exact value', () => {
		const report = byId('send-usdc');
		const signer = report.overview!.changes[0].account;
		(report.overview as unknown as { changes: unknown[] }).changes = [
			change(signer, true, true, { raw: true, value: '1000000', text: '1000000', at_least: true }),
			change(signer, true, false, { value: '99.999999', text: '100' })
		];
		const v = digestOf(report, ctxOf(report)).simulation[0].rows.find((r) => r.id === 'changes')!
			.values as Extract<import('./digest.ts').DigestValue, { kind: 'amount' }>[];
		expect(shownAmount(v[0], 'zh-CN', 'zh')).toBe('−至少 1,000,000（原始单位）');
		expect(shownAmount(v[0], 'en', 'en')).toBe('−at least 1,000,000 (raw units)');
		expect(shownAmount(v[1], 'en', 'en')).toBe('+99.999999');
	});

	it('an inconclusive basis has no grade: never the simulation’s by default', () => {
		const report = byId('send-usdc');
		const signer = report.overview!.changes[0].account;
		const inconclusive = { kind: 'Inconclusive', reason: 'x' };
		(report.overview as unknown as { changes: unknown[] }).changes = [
			change(signer, true, true, {}, inconclusive)
		];
		const sim = report.simulation as unknown as Record<string, unknown>;
		sim.attempted = [
			{
				call: 0,
				token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
				from: OWNER,
				to: TO,
				amount_raw: '100',
				transfer_completed: false,
				basis: inconclusive
			}
		];
		sim.event_differences = [
			{
				token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
				event_amount: '1',
				balance_change: '2',
				difference: '1',
				rounding: false,
				basis: inconclusive
			}
		];
		const run = digestOf(report, ctxOf(report)).simulation[0].rows;
		for (const id of ['changes', 'attempted:0', 'eventDiff:0'])
			expect(run.find((r) => r.id === id)?.grade, id).toBeNull();
	});

	it('declarations: one row per third party, a claim never marked a fact', () => {
		const report = byId('approve-permit2');
		const claims = digestOf(report, ctxOf(report)).declarations[0].rows;
		const sourcify = claims.find((r) => 'party' in r.label && r.label.party === 'Sourcify')!;
		expect(sourcify.grade).toBe('interpretation');
		expect(claims.filter((r) => 'party' in r.label && r.label.party === 'Sourcify')).toHaveLength(
			1
		);
		expect(claims.some((r) => 'word' in r.label && r.label.word === 'erc7730')).toBe(true);
	});

	it('a chosen network says so and carries no grade of the request', () => {
		const report = byId('send-eth');
		const d = digestOf(report, ctxOf(report, { chosen: true }));
		const net = d.facts[0].rows[0];
		expect(net.values).toContainEqual({ kind: 'word', word: 'chosen' });
		expect(net.grade).toBeNull();
	});

	it('a step still checking is pending', () => {
		const report = byId('uniswap-swap');
		report.simulation!.status = { kind: 'Pending', step: 'Simulating…' };
		report.readable[0].status = { kind: 'Pending', step: 'Loading…' };
		const p = pendingSteps(report);
		expect(p.has('simulation')).toBe(true);
		expect(p.has('declarations')).toBe(true);
		expect(p.has('facts')).toBe(false);
	});
});

describe('compare with the wallet', () => {
	it('a network as name · id; the amount written from wei, not the core’s sentence', () => {
		const report = byId('send-eth');
		const rows = compareOf(report);
		expect(rows.find((r) => r.key === 'network')?.value).toBe('Ethereum · 1');
		expect(rows.find((r) => r.key === 'value')?.value).toBe('0.0670312065 ETH');
	});

	it('a chosen network by the view’s name; zero of its coin', () => {
		const report = byId('approve-permit2');
		// The request names no chain.
		report.request!.chain_id = null;
		const rows = compareOf(report, '5042002', [
			{ id: 5042002n, name: 'Arc Network Testnet', native_symbol: 'USDC' }
		]);
		expect(rows.find((r) => r.key === 'network')?.value).toBe('Arc Network Testnet · 5042002');
		expect(rows.find((r) => r.key === 'value')?.value).toBe('0 USDC');
		expect(rows.find((r) => r.key === 'calldata')?.bytes).toBe(68);
	});

	it('a value written out in the chain’s typed decimals, every digit; without them, in wei', () => {
		const report = byId('approve-permit2');
		report.request!.chain_id = null;
		report.request!.value_wei = '1500000';
		const arc = { id: 5042002n, name: 'Arc Network Testnet', native_symbol: 'USDC' };
		expect(
			compareOf(report, '5042002', [{ ...arc, native_decimals: 6 }]).find((r) => r.key === 'value')
				?.value
		).toBe('1.5 USDC');
		expect(compareOf(report, '5042002', [arc]).find((r) => r.key === 'value')?.value).toBe(
			'1500000 wei'
		);
	});

	it('a request that could name a chain and does not says so; a message names none', () => {
		const bybit = byId('bybit-2025');
		expect(compareOf(bybit).find((r) => r.key === 'network')?.value).toBe('not set');
		expect(compareOf(byId('siwe')).some((r) => r.key === 'network')).toBe(false);
	});
});

describe('a row sits in the step its grade says', () => {
	for (const { id, report } of CASES)
		it(`${id}: no fact in ④, no interpretation in ①`, () => {
			const d = digestOf(report, ctxOf(report));
			const four = d.interpretation.flatMap((g) => g.rows);
			const one = d.facts.flatMap((g) => g.rows);
			expect(four.filter((r) => r.grade === 'fact').map((r) => r.id)).toEqual([]);
			expect(one.filter((r) => r.grade === 'interpretation').map((r) => r.id)).toEqual([]);
		});

	it('a fact found in ④ goes to its group in ①; a claim in ① to ③, an inference to ④', () => {
		const row = (id: string, grade: 'fact' | 'interpretation', extra = {}) => ({
			id,
			label: { word: 'code' as const },
			values: [],
			grade,
			...extra
		});
		const placed = placeByGrade({
			facts: [
				{
					id: 'contract:0xa',
					kind: 'contract',
					address: '0xa',
					rows: [
						row('claimed', 'interpretation', { claim: true }),
						row('guessed', 'interpretation')
					]
				}
			],
			simulation: [],
			declarations: [],
			interpretation: [
				{ id: 'inferred', kind: 'inferred', rows: [row('named', 'fact', { home: 'contract:0xa' })] }
			]
		});
		expect(placed.facts[0].rows.map((r) => r.id)).toEqual(['named']);
		expect(placed.declarations[0].rows.map((r) => r.id)).toEqual(['claimed']);
		expect(placed.interpretation[0].rows.map((r) => r.id)).toEqual(['guessed']);
	});
});

describe('parties: the core’s tags and profiles', () => {
	const withContext = () => {
		const report = byId('approve-permit2');
		const card = report.contracts[0].card!;
		(card as { context: unknown }).context = {
			profile: {
				address: card.address,
				chain: 1n,
				role: { kind: 'Named' },
				deployer_of: null,
				at_block: 21000000n,
				is_contract: true,
				code_size: 2048n,
				delegated_to: null,
				nonce: 1n,
				balance: '1500000000000000000',
				name: null,
				creation: {
					transaction: `0x${'ab'.repeat(32)}`,
					block: 20999000n,
					time: null,
					time_utc: '2024-10-01 00:00:00 UTC',
					sender: '0x1111111111111111111111111111111111111111',
					called: null,
					creator: null,
					named_by: 'Sourcify'
				},
				age: { days: 8n, blocks: 1000n, at_block: 21000000n, at_time: 0n },
				deployer: '0x1111111111111111111111111111111111111111',
				transactions: 50n,
				transactions_at_least: true,
				first_transaction: null,
				tokens: [
					{
						token: '0x2222222222222222222222222222222222222222',
						symbol: 'USDC',
						decimals: 6,
						raw: '1234500'
					}
				],
				more_tokens: false,
				explorer_mark: null,
				goplus: { kind: 'NoData' },
				rows: [
					{ field: { kind: 'Code' }, label: 'Code', text: '', basis: { kind: 'Rpc', rpc: 'x' } },
					{
						field: { kind: 'Tokens' },
						label: 'Tokens',
						text: '',
						basis: { kind: 'Claim', source: 'Blockscout' }
					},
					{
						field: { kind: 'GoPlus' },
						label: 'GoPlus',
						text: '',
						basis: { kind: 'Claim', source: 'GoPlus' }
					}
				],
				gaps: [
					{
						field: { kind: 'Name' },
						why: 'Blockscout gives it no name',
						reason: { kind: 'NoRecord' }
					}
				],
				differences: []
			},
			deployer: null,
			lists: {
				address: card.address,
				chain: 1n,
				hits: [
					{
						list: 'ofac',
						title: 'OFAC sanctions',
						publisher: '0xB10C',
						kind: { kind: 'BlockList' },
						entry: { label: '', symbol: null, decimals: null, note: null },
						fetched_at: null,
						statement: 'x',
						basis: { kind: 'Claim', source: '0xB10C' }
					}
				],
				not_loaded: [
					{
						list: 'scamsniffer',
						title: 'ScamSniffer',
						kind: { kind: 'BlockList' },
						why: 'HTTP 500'
					}
				],
				asked: ['ofac'],
				coverage: { kind: 'Listed' },
				summary: ''
			},
			list_differences: [],
			tags: [
				{ kind: 'OnBlockList', list: 'OFAC sanctions', publisher: '0xB10C' },
				{ kind: 'Contract' },
				{ kind: 'DeployedDaysBefore', days: 8n, block: 21000000n },
				{ kind: 'SourceByChannel', channel: 'Sourcify' }
			]
		};
		return report;
	};

	it('every tag in the core’s order, worded in zh and en', () => {
		const report = withContext();
		const [p] = partiesOf(report, { chainId: '1' });
		expect(p.tags.map((t) => t.kind)).toEqual([
			'OnBlockList',
			'Contract',
			'DeployedDaysBefore',
			'SourceByChannel'
		]);
		expect(PARTY_WORDS.zh.tag(p.tags[0])).toBe('在 OFAC 制裁名单上');
		expect(PARTY_WORDS.en.tag(p.tags[0])).toBe('on the OFAC sanctions list');
		expect(PARTY_WORDS.zh.tag(p.tags[2])).toBe('8 天前部署');
		expect(PARTY_WORDS.en.tag(p.tags[2])).toBe('deployed 8 days ago');
	});

	it('the profile in Onay’s order, each line graded, each gap with its reason', () => {
		const [p] = partiesOf(withContext(), { chainId: '1' });
		const lines = p.profile!.lines;
		expect(lines.map((l) => l.key)).toEqual([
			'kind',
			'age',
			'deployer',
			'activity',
			'balance',
			'holdings',
			'name',
			'goplus'
		]);
		expect(lines[0]).toMatchObject({ grade: 'fact' });
		expect(lines.find((l) => l.key === 'holdings')).toMatchObject({
			grade: 'interpretation',
			claimBy: 'Blockscout',
			values: [{ kind: 'amount', text: '1.2345', symbol: 'USDC' }]
		});
		expect(lines.find((l) => l.key === 'balance')!.values[0]).toMatchObject({
			text: '1.5',
			symbol: 'ETH'
		});
		expect(lines.find((l) => l.key === 'name')).toMatchObject({
			values: [],
			gap: 'NoRecord'
		});
		expect(lines.find((l) => l.key === 'goplus')!.values).toEqual([
			{ kind: 'word', word: 'goplusNoData' }
		]);
		expect(p.lists!.values[0]).toMatchObject({
			kind: 'list',
			list: 'BlockList',
			title: 'OFAC sanctions'
		});
		expect(p.lists!.values[1]).toEqual({
			kind: 'notLoaded',
			lists: [{ title: 'ScamSniffer', why: 'HTTP 500' }]
		});
		// Every word worded.
		for (const code of ['zh', 'en'] as const)
			for (const l of [...lines, p.lists!]) {
				expect(PARTY_WORDS[code].label[l.key]).toBeTruthy();
				for (const v of l.values)
					if (v.kind === 'word') expect(PARTY_WORDS[code].word[v.word]).toBeTruthy();
			}
	});

	it('no profile: the card’s typed reason, never “none”', () => {
		const report = byId('approve-permit2');
		const card = report.contracts[0].card!;
		(card as { context: unknown }).context = {
			profile: null,
			deployer: null,
			lists: null,
			list_differences: [],
			tags: [{ kind: 'Contract' }]
		};
		card.profile = {
			status: {
				kind: 'NotAsked',
				why: 'Elume knows no explorer for this chain',
				reason: { kind: 'ChainNotCovered' }
			}
		} as never;
		const [p] = partiesOf(report, { chainId: '1' });
		// The typed reason (round 19), worded by the interface; the prose is the raw rows'.
		expect(p.noProfile).toEqual({ why: 'ChainNotCovered', pending: false });
	});

	it('every recording: each party’s tags are its card’s, in the core’s order, worded', () => {
		for (const { report } of CASES) {
			const cards = [
				...report.contracts.flatMap((c) => [c.card, c.delegate_card]),
				...(report.accounts ?? [])
			].filter((c) => !!c);
			for (const p of partiesOf(report, { chainId: '1' })) {
				const card = cards.find((c) => c!.address.toLowerCase() === p.address.toLowerCase())!;
				expect(p.tags).toEqual(card.context?.tags ?? []);
				for (const code of ['zh', 'en'] as const)
					for (const t of p.tags) expect(PARTY_WORDS[code].tag(t)).toBeTruthy();
			}
		}
	});

	it('holdings: list-known tokens first, those on no list under one line, a look-alike says what was compared', () => {
		const report = withContext();
		const ctx = (report.contracts[0].card as { context: { profile: { tokens: unknown[] } } })
			.context;
		const tok = (n: string, symbol: string, markers: unknown[]) => ({
			token: `0x${n.repeat(40)}`,
			symbol,
			decimals: 6,
			raw: '1000000',
			markers
		});
		ctx.profile.tokens = [
			tok('3', 'JUNK', [{ kind: 'OnNoList', lists: ['Uniswap Labs Default'] }]),
			tok('4', 'USDC', [
				{ kind: 'OnNoList', lists: ['Uniswap Labs Default'] },
				{
					kind: 'LikeListed',
					held_symbol: 'USDC',
					listed_symbol: 'USDC',
					listed_token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
					list: 'Uniswap',
					likeness: { kind: 'Same' }
				}
			]),
			tok('5', 'DAI', [])
		];
		const [p] = partiesOf(report, { chainId: '1' });
		const values = p.profile!.lines.find((l) => l.key === 'holdings')!.values;
		expect(values[0]).toMatchObject({ kind: 'amount', symbol: 'DAI' });
		const unlisted = values[1] as Extract<(typeof values)[number], { kind: 'unlisted' }>;
		expect(unlisted.kind).toBe('unlisted');
		expect(unlisted.tokens.map((t) => (t as { symbol: string }).symbol)).toEqual(['JUNK', 'USDC']);
		const like = (
			unlisted.tokens[1] as { like: Parameters<(typeof PARTY_WORDS)['zh']['likeListed']>[0] }
		).like;
		expect(PARTY_WORDS.zh.likeListed(like)).toBe('符号与 Uniswap 名单上的 USDC 相同，地址不同');
		expect(PARTY_WORDS.zh.unlisted(2)).toBe('另有 2 个不在任何名单上的代币');
		for (const code of ['zh', 'en'] as const)
			for (const k of ['Same', 'CaseDiffers', 'HiddenCharacters', 'LookAlike'])
				expect(
					PARTY_WORDS[code].likeListed({ ...like, likeness: { kind: k } as never })
				).not.toMatch(/scam|fake|danger|safe|骗|假|危险|安全/i);
	});

	it('a typed detail is worded in the locale; a fixed one by its title, only when the core’s words match', async () => {
		const { detailOf, detailText } = await import('./details.ts');
		expect(
			detailText(
				{ kind: 'TypedDataOtherChain', request_chain: 1n as never, domain_chain: 137n as never },
				'zh',
				'zh-CN'
			)
		).toContain('链 137');
		expect(detailText({ kind: 'InitCode', bytes: 88 }, 'zh', 'zh-CN')).toBe(
			'创建合约的初始化代码，共 88 字节。'
		);
		const en =
			'The code that runs is stored in the proxy, so whoever controls it can switch it to other code at any time. What follows describes it as it is now.';
		// Said as it is: the proxy stores the implementation's address (the core's English says "the
		// code … is stored in the proxy", a request to the core).
		expect(detailOf('Upgradeable proxy', en, null, 'zh', 'zh-CN')).toMatch(/^代理合约里存着/);
		expect(detailOf('Upgradeable proxy', `${en} Changed.`, null, 'zh', 'zh-CN')).toBeNull();
		expect(detailOf('Upgradeable proxy', en, null, 'en', 'en')).toBeNull();
	});

	it('round 21b’s typed details are worded in both locales, every nonce standing its own', async () => {
		const { detailText, detailOf } = await import('./details.ts');
		const all = [
			{ kind: 'DelegationAssumed', delegate: `0x${'12'.repeat(20)}` },
			{ kind: 'OtherEvents', logs: 2 },
			{ kind: 'RegistryUnread', reason: 'HTTP 503' },
			{ kind: 'AuthorizationAllChains', delegate: `0x${'12'.repeat(20)}` },
			...['AlreadyUsed', 'UsableNow', 'UsableInOwnTransaction', 'LaterNonce', 'NotDetermined'].map(
				(k) => ({
					kind: 'AuthorizationNonce',
					signed: '5',
					current: 4,
					standing: { kind: k },
					block: 9
				})
			)
		];
		for (const code of ['zh', 'en'] as const) {
			const said = all.map((d) => detailText(d as never, code, code === 'zh' ? 'zh-CN' : 'en'));
			for (const t of said) expect(t).toMatch(/\S/);
			expect(new Set(said).size).toBe(all.length);
		}
		expect(detailText({ kind: 'OtherEvents', logs: 1 } as never, 'en', 'en')).toBe(
			'1 log is no standard token event; what it may report is not shown.'
		);
		expect(
			detailOf(
				'Implementation: No verified sources',
				'No channel that answered has sources for this code, so what it does cannot be read.',
				null,
				'zh',
				'zh-CN'
			)
		).toMatch(/^答复的渠道/);
	});

	it('a balance or a holding without typed decimals: its raw units, said so (never 18 assumed)', () => {
		const report = withContext();
		(report as { chain: unknown }).chain = null;
		const ctx = (report.contracts[0].card as { context: { profile: { tokens: unknown[] } } })
			.context;
		ctx.profile.tokens = [
			{
				token: '0x2222222222222222222222222222222222222222',
				symbol: 'XYZ',
				decimals: null,
				raw: '7'
			}
		];
		const [p] = partiesOf(report, { chainId: '999999' });
		expect(p.profile!.lines.find((l) => l.key === 'balance')!.values[0]).toEqual({
			kind: 'amount',
			text: '1500000000000000000',
			symbol: null,
			token: null,
			raw: true
		});
		expect(p.profile!.lines.find((l) => l.key === 'holdings')!.values[0]).toMatchObject({
			text: '7',
			raw: true
		});
		// With the chain's typed decimals (the view's list), the coin is written out.
		const [q] = partiesOf(report, {
			chainId: '999999',
			chains: [{ id: '999999', name: 'X', native_symbol: 'XC', native_decimals: 18 }]
		});
		expect(q.profile!.lines.find((l) => l.key === 'balance')!.values[0]).toEqual({
			kind: 'amount',
			text: '1.5',
			symbol: 'XC',
			token: null
		});
	});

	it('a profile’s provider lines grouped: who and when said once per provider', () => {
		const answered = { at: null, after: '100' };
		const groups = profileGroups([
			{ key: 'kind', values: [], grade: 'fact' },
			{
				key: 'activity',
				values: [],
				grade: 'interpretation',
				claimBy: 'Blockscout',
				claimHost: 'b',
				answered
			},
			{
				key: 'holdings',
				values: [],
				grade: 'interpretation',
				claimBy: 'Blockscout',
				claimHost: 'b',
				answered
			},
			{
				key: 'goplus',
				values: [],
				grade: 'interpretation',
				claimBy: 'GoPlus',
				claimHost: 'g',
				answered
			},
			{ key: 'balance', values: [], grade: 'fact' }
		]);
		expect(groups.map((g) => [g.by, g.lines.map((l) => l.key), g.answered])).toEqual([
			[null, ['kind', 'balance'], null],
			['Blockscout', ['activity', 'holdings'], answered],
			['GoPlus', ['goplus'], answered]
		]);
	});

	it('no profile and no reason: no profile group at all (never “the core gives no reason”)', () => {
		const report = byId('approve-permit2');
		const card = report.contracts[0].card!;
		(card as { context: unknown }).context = {
			profile: null,
			deployer: null,
			lists: null,
			list_differences: [],
			tags: [{ kind: 'Contract' }]
		};
		card.profile = null as never;
		expect(partiesOf(report, { chainId: '1' })[0].noProfile).toBeNull();
	});

	it('the lists asked, by their titles; a party answered after a past block is pinned', () => {
		const report = withContext();
		const [p] = partiesOf(report, { chainId: '1' });
		const lists = (report as { lists?: { lists?: { id: string; title: string }[] } }).lists?.lists;
		expect(p.asked).toEqual(['ofac'].map((id) => lists?.find((l) => l.id === id)?.title ?? id));
		// Without rows answered after a block (a live inspection of the current state): not pinned.
		const live = { ...report, layers: null } as unknown as Report;
		expect(partiesOf(live, { chainId: '1' })[0].pinned).toBe(false);
		expect(
			PARTY_WORDS.zh.tag({ kind: 'OnNoList' }, { asked: ['OFAC sanctions', 'ScamSniffer'] })
		).toBe('不在所查的 2 份名单上：OFAC 制裁名单、ScamSniffer');
		expect(PARTY_WORDS.en.tag({ kind: 'OnNoList' }, { asked: ['A', 'B'] })).toBe(
			'on none of the 2 lists checked: A, B'
		);
		const bybit = byId('bybit-2025');
		expect(partiesOf(bybit, { chainId: '1' }).some((x) => x.pinned)).toBe(true);
	});

	it('units: every digit, no rounding', () => {
		expect(units('1234500', 6)).toBe('1.2345');
		expect(units('5', 18)).toBe('0.000000000000000005');
		expect(units('100', 0)).toBe('100');
	});
});

describe('call views and digests', () => {
	const views = (descriptor: string) =>
		({
			call: 0,
			label: 'Called contract',
			to: null,
			descriptor:
				descriptor === 'none'
					? { kind: 'NoDescriptor', why: 'x' }
					: { kind: 'Registry', section: 0, path: 'p', owner: null, attested: false },
			abi: {
				decoded: { signature: 'f()', standing: { kind: 'Reproduced' }, rows: [], nested: null },
				provenance: {},
				sentence: 's',
				basis: { kind: 'Verified', how: '' }
			},
			raw: {
				selector: '0x12345678',
				length: 4,
				hex: '0x12345678',
				calldata_digest: null,
				basis: { kind: 'Verified', how: '' }
			}
		}) as never;
	it('the descriptor first when there is one; else the ABI', () => {
		expect(viewChoices(views('registry')).first).toBe('descriptor');
		const c = viewChoices(views('none'));
		expect(c.first).toBe('abi');
		expect(c.present.descriptor).toBe(false);
	});

	it('step ⑤: the digests by term, the hashes they restate said once', () => {
		const report = byId('permit2-signature');
		const facts = [...report.facts, ...(report.signature?.facts ?? [])];
		const sep = facts.find((f) => f.label === 'Domain separator')?.value;
		(report as { digests: unknown }).digests = {
			rows: [
				{
					term: 'Domain Hash',
					digest: sep ?? `0x${'1'.repeat(64)}`,
					covers: '',
					call: null,
					basis: { kind: 'Verified', how: '' }
				},
				{
					term: 'EIP-712 Digest',
					digest: `0x${'2'.repeat(64)}`,
					covers: '',
					call: null,
					basis: { kind: 'Verified', how: '' }
				}
			],
			gaps: [{ term: 'Message Hash', covers: '', why: 'no message' }]
		};
		const d = compareDigestsOf(report);
		expect(d.rows.map((r) => r.term)).toEqual(['domain', 'eip712']);
		expect(d.gaps).toEqual([{ term: 'message', name: 'Message Hash', why: 'no message' }]);
		if (sep) expect(compareOf(report).some((r) => r.key === 'separator')).toBe(false);
		for (const code of ['zh', 'en'] as const)
			for (const r of d.rows) {
				expect(PARTY_WORDS[code].compare.term[r.term]).toBeTruthy();
				expect(PARTY_WORDS[code].compare.hint[r.term]).toBeTruthy();
			}
	});
});

describe('step heads', () => {
	it('the headlines’ native coin is the chain’s, never a hard-coded ETH', () => {
		const report = byId('venus-update-delegate-2025');
		expect(layerFormatOf(report, '56', [], 'en', 'en').native).toBe('BNB');
		const bare = { ...report, chain: null } as unknown as Report;
		const arc = [{ id: '5042002', name: 'Arc', native_symbol: 'USDC' }];
		expect(layerFormatOf(bare, '5042002', arc, 'en', 'en').native).toBe('USDC');
	});

	it('a step with content keeps its line while parts are still checked; “checking” only when empty', () => {
		const report = byId('uniswap-swap');
		const L = layersOf(report);
		const d = digestOf(report, ctxOf(report));
		const w = LAYER_WORDS.zh;
		const f = layerFormatOf(report, '1', [], 'zh', 'zh-CN');
		expect(stepHasContent('facts', L.facts, d.facts)).toBe(true);
		const line = stepHeadline('facts', L.facts, d.facts, false, report, w, f);
		expect(stepHeadline('facts', L.facts, d.facts, true, report, w, f)).toBe(line);
		expect(line).not.toBe(w.checking);
		// A run still pending: only its placeholder, so "checking".
		const pendingRun = [
			{
				id: 'run',
				kind: 'run' as const,
				rows: [
					{
						id: 'outcome',
						label: { word: 'outcome' as const },
						values: [],
						grade: null,
						pending: true
					}
				]
			}
		];
		expect(stepHeadline('simulation', L.simulation, pendingRun, true, report, w, f)).toBe(
			w.checking
		);
	});

	it('once a step has shown a result for an inspection, it never flickers back to “checking”', async () => {
		const report = byId('uniswap-swap');
		const L = layersOf(report);
		const d = digestOf(report, ctxOf(report));
		const w = LAYER_WORDS.zh;
		const f = layerFormatOf(report, '1', [], 'zh', 'zh-CN');
		const pendingRun = [
			{
				id: 'run',
				kind: 'run' as const,
				rows: [
					{
						id: 'outcome',
						label: { word: 'outcome' as const },
						values: [],
						grade: null,
						pending: true
					}
				]
			}
		];
		const steady = new SteadyHeadlines();
		const one = inspectionKey(report, { input: 'a', chain: '1', at_block: '' });
		// Nothing yet: the placeholder.
		expect(steady.of(one, 'simulation', L.simulation, pendingRun, true, report, w, f)).toEqual({
			text: w.checking,
			placeholder: true
		});
		// The run's result arrives…
		const shown = steady.of(one, 'simulation', L.simulation, d.simulation, false, report, w, f);
		expect(shown.text).not.toBe(w.checking);
		// …then a later part is checked and the step's digest is a placeholder again: the result stays.
		expect(steady.of(one, 'simulation', L.simulation, pendingRun, true, report, w, f)).toEqual(
			shown
		);
		// The same request posted again (an embed) is another run: it starts afresh (review 6, 16).
		const again = inspectionKey(report, { input: 'a', chain: '1', at_block: '' }, 1);
		expect(again).not.toBe(inspectionKey(report, { input: 'a', chain: '1', at_block: '' }, 0));
		const { InspectEvent } = await import('#lib/core/inspect.ts');
		const { inspectionRun } = await import('#lib/core/runs.ts');
		const before = inspectionRun();
		InspectEvent.inspect();
		expect(inspectionRun()).toBe(before + 1);
		expect(inspectionKey(report, { input: 'a', chain: '1', at_block: '' })).not.toBe(one);
		// Another inspection (another request, chain or block) starts afresh.
		const two = inspectionKey(report, { input: 'a', chain: '1', at_block: '123' });
		expect(two).not.toBe(one);
		expect(steady.of(two, 'simulation', L.simulation, pendingRun, true, report, w, f).text).toBe(
			w.checking
		);
		// So does another locale (its words, not the last one's).
		const en = LAYER_WORDS.en;
		steady.of(two, 'facts', L.facts, d.facts, false, report, w, f);
		expect(steady.of(two, 'simulation', L.simulation, pendingRun, true, report, en, f).text).toBe(
			en.checking
		);
	});
});

describe('typed arguments and digests the core added (round 20)', () => {
	it('every argument note is read by its kind; the low bits being the sender is its own note', async () => {
		const { argNoteOf } = await import('./digest.ts');
		expect(argNoteOf({ kind: 'TheSender' })).toEqual({ you: true });
		expect(argNoteOf({ kind: 'LowBitsAreTheSender' })).toEqual({ lowBitsSender: true });
		expect(argNoteOf({ kind: 'Named', name: 'USDC' })).toEqual({ named: 'USDC' });
		expect(argNoteOf({ kind: 'UtcTime', text_utc: 't' })).toEqual({ utc: 't' });
		expect(argNoteOf({ kind: 'Bytes32', short: '0x12…' })).toEqual({});
		expect(argNoteOf(null)).toEqual({});
		for (const code of ['zh', 'en'] as const)
			expect(LAYER_WORDS[code].digest.lowBitsSender).toBeTruthy();
	});

	it('a user operation’s hash is a digest term of step ⑤, worded in both locales', () => {
		const report = {
			digests: {
				rows: [
					{
						term: 'userOpHash',
						digest: `0x${'ab'.repeat(32)}`,
						covers: 'x',
						call: null,
						basis: { kind: 'Verified', how: '' }
					}
				],
				gaps: [{ term: 'userOpHash', covers: 'the user operation', why: 'w' }]
			}
		} as unknown as Report;
		const d = compareDigestsOf(report);
		expect(d.rows.map((r) => r.term)).toEqual(['userOpHash']);
		expect(d.gaps.map((g) => g.term)).toEqual(['userOpHash']);
		for (const code of ['zh', 'en'] as const) {
			expect(PARTY_WORDS[code].compare.term.userOpHash).toBeTruthy();
			expect(PARTY_WORDS[code].compare.hint.userOpHash).toBeTruthy();
		}
	});
});

describe('step ④ says whose a row is (bybit: "源码 未找到" after another contract’s name)', () => {
	it('every row out of its contract’s group names its address first', () => {
		const report = byId('bybit-2025');
		const d = digestOf(report, ctxOf(report));
		const rows = d.interpretation.flatMap((g) => g.rows);
		const source = rows.find((r) => r.id.endsWith(':source'));
		expect(source?.values[0]).toMatchObject({ kind: 'address' });
		for (const r of rows.filter((x) => 'word' in x.label && x.label.word === 'contractName'))
			expect(r.values[0].kind, r.id).toBe('address');
	});
});

describe('a provider’s error text is third-party text (venus: “You’ve reached the usage limit…”)', () => {
	it('is quoted and attributed to the nodes, never Elume’s own sentence', async () => {
		const { detailText } = await import('./details.ts');
		const d = {
			kind: 'EarlierInBlock',
			applied: false,
			transactions: 69,
			accounts: null,
			storage_slots: null,
			block: 59740608n,
			why_not: 'public RPC (public.1rpc.io): error -32001: You’ve reached the usage limit'
		} as never;
		expect(detailText(d, 'zh', 'zh-CN')).toMatch(/节点返回（原文）：“public RPC .*usage limit”$/);
		expect(detailText(d, 'en', 'en')).toMatch(/The nodes answered \(verbatim\): “public RPC .*”$/);
	});
});

describe('step ②’s attempted transfers (utb, okx): typed units, exact amounts, the symbol’s claim', () => {
	const attempted = (id: string) => {
		const report = byId(id);
		return digestOf(report, ctxOf(report))
			.simulation.flatMap((g) => g.rows)
			.filter((r) => r.id.startsWith('attempted:'))
			.map((r) => r.values[0] as Extract<(typeof r.values)[number], { kind: 'amount' }>);
	};
	it('utb: in CRO by the movement’s own decimals, not raw units', () => {
		const a = attempted('utb-swap-fails');
		expect(a.length).toBeGreaterThan(0);
		const shown = a.map((v) => `${shownAmount(v, 'en', 'en')} ${v.symbol}`);
		expect(shown).toContain('3.581875 CRO');
		expect(shown).toContain('282.968125 CRO');
		expect(shown.join(' ')).not.toMatch(/raw units/);
	});
	it('okx: exact, every significant decimal (three different amounts read different)', () => {
		const shown = attempted('okx-swap-fails').map((v) => shownAmount(v, 'en', 'en'));
		for (const x of ['127.937849', '127.937722']) expect(shown, x).toContain(x);
		expect(shown.join(' ')).not.toMatch(/127\.937[78](?!\d)/);
	});
});
