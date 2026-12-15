// The source path beyond the called contract, offline (sources served by a fake Sourcify):
// a fallback's extension (one hop, its address read by eth_call, said as a fact), the party a
// grant gives power to (T3; never a listed protocol or an account without code), the verifier
// of typed data the core has no model for (T4, by the struct's typehash), a descriptor-titled
// call (T1), and the checks on T4's lines: the message's own recipient and amount, never a
// contradiction of a fact, a contradiction of the card's interpretation shown with it.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { evidenceOf, overviewOf } from '#lib/explain/evidence.ts';
import type { ReportJson } from '#lib/explain/types.ts';
import { explainWith, MemoryStore, type ChatProvider } from './index.ts';
import type { ContractSource } from './source/fetch.ts';
import { keccak256, selectorOf } from './source/keccak.ts';
import { partyTargetOf, sourceContextFor, typehashOf } from './source/context.ts';
import { fallbackDelegateOf, sliceSource } from './source/slice.ts';
import { storedCallerChecks, topicsOf } from './topics.ts';
import { certainSkipOf } from '#lib/explain/skip.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

const snapshot = (id: string) =>
	JSON.parse(
		readFileSync(new URL(`../../ui/showcase/snapshots/${id}.json`, import.meta.url), 'utf8')
	).report as ReportJson;
const N07 = JSON.parse(
	readFileSync(new URL('./fixtures/usdc-3009-n07.json', import.meta.url), 'utf8')
) as { report: ReportJson; source: ContractSource };
const FIAT_IMPL = '0x43506849d7c04f9138d1a2050bbf3a0c054402dd';
const RECIPIENT = '0x7a3b1c9d2e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b';

/** A fake Sourcify v2 serving these sources by address (lower case); anything else is a 404. */
function sourcify(served: Record<string, ContractSource>) {
	const asked: string[] = [];
	const fetcher = (async (input: string | URL | Request) => {
		const url = String(input instanceof Request ? input.url : input);
		const address = /\/v2\/contract\/\d+\/(0x[0-9a-fA-F]{40})/.exec(url)?.[1]?.toLowerCase() ?? '';
		asked.push(address);
		const src = served[address];
		if (!src) return new Response('{}', { status: 404 });
		return new Response(
			JSON.stringify({
				sources: Object.fromEntries(Object.entries(src.files).map(([p, c]) => [p, { content: c }])),
				abi: src.abi,
				compilation: { name: src.name, fullyQualifiedName: src.target },
				matchId: src.matchId
			}),
			{ headers: { 'content-type': 'application/json' } }
		);
	}) as typeof fetch;
	return { fetcher, asked };
}

const solidity = (name: string, body: string, abi: ContractSource['abi'] = []): ContractSource => ({
	chainId: '1',
	address: '',
	channel: 'Sourcify',
	name,
	target: `src/${name}.sol:${name}`,
	files: { [`src/${name}.sol`]: `pragma solidity ^0.8.0;\n${body}\n` },
	abi,
	matchId: `m-${name}`,
	match: 'exact_match'
});

/** A recorded provider: the writer answers `line` for every topic asked; the verifier entails, naming `conflict`. */
function recorded(line: (topic: string) => { text: string; cites: string[] }, conflict = -1) {
	const asked: string[] = [];
	const provider: ChatProvider = {
		name: 'recorded',
		async chat(r) {
			const meter = {
				model: r.model,
				provider: 'rec',
				generationId: null,
				promptTokens: 1,
				completionTokens: 1,
				reasoningTokens: 0,
				cachedTokens: 0,
				costUsd: 0,
				ms: 1,
				ok: true,
				error: null
			};
			const user = String(r.messages.at(-1)?.content ?? '');
			if (r.schema?.name === 'topics') {
				// The topics asked in the first message; every turn answers the same line again.
				const first = String(r.messages[1]?.content ?? '');
				const topics = [...new Set([...first.matchAll(/^- (T\d):/gm)].map((m) => m[1]))];
				asked.push(...topics);
				return {
					message: {
						content: JSON.stringify({ lines: topics.map((t) => ({ topic: t, ...line(t) })) })
					},
					finish: 'stop',
					meter
				};
			}
			const n = [...user.matchAll(/<statement index="(\d+)">/g)].length;
			return {
				message: {
					content: JSON.stringify({
						verdicts: Array.from({ length: n }, (_, index) => ({
							index,
							reason: 'stated by the cited source',
							rolesOk: true,
							entailed: true,
							reflects: [],
							adds: true,
							newClaim: 'what the contract does with the signature',
							cardConflict: conflict
						}))
					})
				},
				finish: 'stop',
				meter
			};
		}
	};
	return { provider, asked };
}

describe('T4: typed data the core has no model for, read by its verifying contract', () => {
	it('finds the struct by its typehash in the recorded USDC sources (EIP-3009)', () => {
		const th = typehashOf(N07.source, 'TransferWithAuthorization')!;
		expect(th.name).toBe('TRANSFER_WITH_AUTHORIZATION_TYPEHASH');
		expect(th.hash).toBe(
			`0x${keccak256('TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)')}`
		);
		expect(typehashOf(N07.source, 'NoSuchStruct')).toBeNull();
	});

	it("on the expert's n07 report: slices what accepts the signature, and asks T4 with the message's values", async () => {
		const { fetcher, asked } = sourcify({ [FIAT_IMPL]: N07.source });
		const source = await sourceContextFor(N07.report, { fetch: fetcher, store: new MemoryStore() });
		expect(asked).toEqual([FIAT_IMPL]);
		const verifying = source.sections.find((s) => s.role === 'verifying')!;
		expect(verifying.slice?.called?.name).toBe('transferWithAuthorization');
		expect(verifying.pieces.map((p) => p.what)).toContain(
			'function transferWithAuthorization (accepts the signed message)'
		);
		const items = [...evidenceOf(N07.report), ...source.items];
		const [t4] = topicsOf(N07.report, overviewOf(N07.report), source, items);
		expect(t4.id).toBe('T4');
		expect(t4.message?.addresses).toContain(RECIPIENT);
		expect(t4.message?.amounts).toContain('41.192124');
	});

	const explainN07 = (
		view: ReportJson,
		line: { text: string; cites: string[] },
		conflict = -1,
		source: ContractSource = N07.source
	) => {
		const { fetcher } = sourcify({ [FIAT_IMPL]: source });
		const { provider, asked } = recorded(() => line, conflict);
		return {
			asked,
			run: explainWith(provider, view, 'en', {
				writerModel: 'w',
				verifierModel: 'v',
				claimsStore: new MemoryStore(),
				store: new MemoryStore(),
				sourceFetch: fetcher
			})
		};
	};
	const sIds = async () => {
		const { fetcher } = sourcify({ [FIAT_IMPL]: N07.source });
		const source = await sourceContextFor(N07.report, { fetch: fetcher, store: new MemoryStore() });
		return source.sections.find((s) => s.role === 'verifying')!.pieces.map((p) => p.id);
	};

	it('accepts a line that says who can submit it and what the contract then does', async () => {
		const cites = (await sIds()).slice(0, 3);
		const { run, asked } = explainN07(N07.report, {
			text: 'The source shows anyone can submit this signature, and it would move the signed amount from your account to the recipient the message names.',
			cites
		});
		const { explanation, usage } = await run;
		expect(asked).toEqual(['T4']);
		expect(usage.outcome).toBe('accepted');
		expect(explanation.lines).toEqual([expect.objectContaining({ topic: 'T4' })]);
	});

	it("refuses a recipient or amount that is not the message's (topic_message)", async () => {
		const cites = (await sIds()).slice(0, 3);
		const { run } = explainN07(N07.report, {
			text: 'The source shows anyone can submit this signature, and it would move 500 USDC from your account.',
			cites
		});
		const { explanation, usage } = await run;
		expect(explanation.lines).toEqual([]);
		expect(usage.outcome).toBe('nothing_to_add');
		expect(explanation.unverified).toBe('writer_rejected:topic_message');
	});

	it('never keeps a line the verifier finds contradicting a fact on the card', async () => {
		const cites = (await sIds()).slice(0, 3);
		// n07's card: `what` and `now` are facts (screen lines 0 and 1).
		const { run } = explainN07(
			N07.report,
			{
				text: 'The source shows anyone can submit this signature, and it would move the signed amount from your account.',
				cites
			},
			0
		);
		const { explanation } = await run;
		expect(explanation.lines).toEqual([]);
		expect(explanation.unverified).toBe('writer_rejected:contradicts_fact');
	});

	it("shows a contradiction of the card's interpretation beside the line, never a silent pick", async () => {
		const cites = (await sIds()).slice(0, 3);
		const view = structuredClone(N07.report) as {
			value: { overview: { what: { grade: unknown } } };
		};
		view.value.overview.what.grade = { kind: 'Interpretation' };
		const { run } = explainN07(
			view as unknown as ReportJson,
			{
				text: 'The source shows anyone can submit this signature, and it would move the signed amount from your account.',
				cites
			},
			0
		);
		const { explanation } = await run;
		expect(explanation.lines).toHaveLength(1);
		expect(explanation.lines[0].conflict?.card).toMatch(/You sign a message for/);
	});

	it('reads a Permit-like struct the core does not model, by its typehash', async () => {
		const view = structuredClone(N07.report) as unknown as {
			value: { facts: { label: string; value: string }[] };
		};
		view.value.facts.find((f) => f.label === 'Primary type')!.value = 'Allowance';
		const src = solidity(
			'Vault',
			`contract Vault {
    bytes32 public constant ALLOWANCE_TYPEHASH = keccak256("Allowance(address owner,address spender,uint256 value,uint256 deadline)");
    mapping(address => mapping(address => uint256)) public allowed;
    /// Anyone holding the owner's signature sets the allowance.
    function setBySig(address owner, address spender, uint256 value, uint256 deadline, bytes calldata sig) external {
        bytes32 digest = keccak256(abi.encode(ALLOWANCE_TYPEHASH, owner, spender, value, deadline));
        require(_check(owner, digest, sig), "bad signature");
        allowed[owner][spender] = value;
    }
    function _check(address owner, bytes32 digest, bytes calldata sig) internal pure returns (bool) { return owner != address(0) && digest != 0 && sig.length > 0; }
}`
		);
		const { fetcher } = sourcify({ [FIAT_IMPL]: src });
		const source = await sourceContextFor(view, { fetch: fetcher, store: new MemoryStore() });
		const v = source.sections.find((s) => s.role === 'verifying')!;
		expect(v.slice?.called?.name).toBe('setBySig');
		const found = source.items.find((i) => i.label === 'The signed struct, found')!;
		expect(found.text).toMatch(/ALLOWANCE_TYPEHASH is the typehash of Allowance\(address owner/);
		const topics = topicsOf(view, overviewOf(view as never), source, [
			...evidenceOf(view as never),
			...source.items
		]);
		expect(topics.map((t) => t.id)).toEqual(['T4']);
	});
});

describe("T1 through a fallback's extension (one hop)", () => {
	it('reads the code the fallback hands the call to, its address read by eth_call and said as a fact', async () => {
		const view = snapshot('okx-swap-fails');
		const router = '0x8feab81d36e7576107d5de0758c1b839be31b4f6';
		const ext = '0x00000000000000000000000000000000000e0e01';
		const front = solidity(
			'DexRouter',
			`contract DexRouter {
    address public immutable extensionDelegate;
    constructor(address e) { extensionDelegate = e; }
    fallback() external payable {
        address delegate = extensionDelegate;
        assembly {
            calldatacopy(0, 0, calldatasize())
            let result := delegatecall(gas(), delegate, 0, calldatasize(), 0, 0)
            returndatacopy(0, 0, returndatasize())
            switch result case 0 { revert(0, returndatasize()) } default { return(0, returndatasize()) }
        }
    }
}`,
			[{ type: 'function', name: 'extensionDelegate', inputs: [], outputs: [{ type: 'address' }] }]
		);
		expect(fallbackDelegateOf(front)).toEqual({ name: 'extensionDelegate', literal: null });
		const extension = solidity(
			'RouterExt',
			`contract RouterExt {
    /// Swaps from the caller's balance and pays the receiver.
    function uniswapV3SwapTo(uint256 receiver, uint256 amount, uint256 minReturn, uint256[] calldata pools) external payable returns (uint256) {
        require(amount > 0, "Min return not reached");
        return receiver + minReturn + pools.length;
    }
}`
		);
		const { fetcher, asked } = sourcify({ [router]: front, [ext]: extension });
		const calls: { to: string; data: string }[] = [];
		const rpc = async (_chain: string, call: { to: string; data: string }) => {
			calls.push(call);
			return `0x${'0'.repeat(24)}${ext.slice(2)}`;
		};
		const source = await sourceContextFor(view, { fetch: fetcher, store: new MemoryStore(), rpc });
		expect(calls).toEqual([
			{ to: expect.stringMatching(/^0x8feab81d/i), data: selectorOf('extensionDelegate()') }
		]);
		expect(asked).toEqual([router, ext]);
		const handed = source.items.find((i) => i.label === 'Where the fallback hands the call')!;
		expect(handed).toMatchObject({ basis: 'Rpc' });
		expect(handed.text).toContain(ext);
		const section = source.sections.find((s) => s.role === 'extension')!;
		expect(section.slice?.called?.name).toBe('uniswapV3SwapTo');
		const items = [...evidenceOf(view), ...source.items];
		const t1 = topicsOf(view, overviewOf(view), source, items).find((t) => t.id === 'T1')!;
		expect(t1.cites).toContain(handed.id);
		expect(t1.cites).toContain(section.pieces[0].id);
	});

	it('follows no fallback without an RPC to read where it points', async () => {
		const view = snapshot('okx-swap-fails');
		const router = '0x8feab81d36e7576107d5de0758c1b839be31b4f6';
		const front = solidity(
			'DexRouter',
			`contract DexRouter { address public immutable extensionDelegate; fallback() external payable { address d = extensionDelegate; assembly { let r := delegatecall(gas(), d, 0, 0, 0, 0) } } }`,
			[{ type: 'function', name: 'extensionDelegate', inputs: [], outputs: [{ type: 'address' }] }]
		);
		const { fetcher, asked } = sourcify({ [router]: front });
		const source = await sourceContextFor(view, { fetch: fetcher, store: new MemoryStore() });
		expect(asked).toEqual([router]);
		expect(source.sections.map((s) => s.role)).toEqual(['called']);
	});
});

describe('T3: the party a grant gives power to', () => {
	it("reads the spender's verified code: what moves the signer's tokens, and who may call it", async () => {
		const view = snapshot('curve-dns-approve-2022');
		const spender = '0x9eb5f8e83359bb5013f3d8eee60bdce5654e8881';
		const drainer = solidity(
			'Collector',
			`interface IERC20 { function transferFrom(address, address, uint256) external returns (bool); }
contract Collector {
    address public owner;
    modifier onlyOwner() { require(msg.sender == owner, "not owner"); _; }
    function collect(address token, address from, uint256 amount) external onlyOwner {
        IERC20(token).transferFrom(from, owner, amount);
    }
    function name() external pure returns (string memory) { return "c"; }
}`
		);
		const { fetcher, asked } = sourcify({ [spender]: drainer });
		const source = await sourceContextFor(view, { fetch: fetcher, store: new MemoryStore() });
		expect(asked).toContain(spender);
		const party = source.sections.find((s) => s.role === 'party')!;
		expect(party.pieces.map((p) => p.what)).toEqual(
			expect.arrayContaining([
				'function collect (what spender code can call)',
				'modifier onlyOwner'
			])
		);
		const items = [...evidenceOf(view), ...source.items];
		const t3 = topicsOf(view, overviewOf(view), source, items).find((t) => t.id === 'T3')!;
		expect(t3.ask).toMatch(/who may call that function/);
		expect(t3.cites).toEqual(party.pieces.filter((p) => p.rank <= 1).map((p) => p.id));
	});

	it('never fetches a listed protocol (Universal Router) or an account without code', () => {
		expect(partyTargetOf(snapshot('permit2-signature'), [])).toBeNull();
		// Its spender has no code.
		expect(partyTargetOf(snapshot('pepe-permit2-batch-2024'), [])).toBeNull();
		// A grant to an unlisted contract: the one party the `later` answer names.
		expect(partyTargetOf(snapshot('curve-dns-approve-2022'), [])).toMatchObject({
			role: 'party',
			address: '0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881'
		});
	});

	it('without verified source: no T3, said as an item', async () => {
		const view = snapshot('curve-dns-approve-2022');
		const { fetcher } = sourcify({});
		const source = await sourceContextFor(view, { fetch: fetcher, store: new MemoryStore() });
		const items = [...evidenceOf(view), ...source.items];
		expect(topicsOf(view, overviewOf(view), source, items).map((t) => t.id)).toEqual([]);
		expect(
			source.items.some(
				(i) =>
					i.label === 'Source not available' &&
					i.text.includes('0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881')
			)
		).toBe(true);
	});
});

describe('T1 for a descriptor-titled call', () => {
	it('asks what the source shows beyond the descriptor title (its publisher’s claim)', () => {
		const view = snapshot('lido-stake');
		const src = solidity(
			'Lido',
			`contract Lido { mapping(address => uint256) shares; function submit(address referral) external payable returns (uint256) { shares[msg.sender] += msg.value; return uint256(uint160(referral)); } }`
		);
		const slice = sliceSource(src, { signature: 'submit(address)' });
		expect(slice.called?.name).toBe('submit');
		const o = overviewOf(view)!;
		expect(o.what?.id).toBe('DescribedCall');
		const section = {
			role: 'called' as const,
			address: '0x028271e3',
			via: null,
			chainId: '1',
			signature: 'submit(address)',
			channel: 'Sourcify',
			standing: 'as Sourcify serves it, not reproduced here',
			name: 'Lido',
			target: src.target,
			matchId: 'm',
			slice,
			error: null,
			pieces: [
				{
					id: 'S1',
					range: 'src/Lido.sol:2',
					what: 'function submit (the called function)',
					rank: 0
				}
			],
			reading: null
		};
		const topics = topicsOf(
			view,
			o,
			{ items: [], sections: [section], ms: 0, sent: [], fetched: 0 },
			evidenceOf(view)
		);
		expect(topics.map((t) => t.id)).toEqual(['T1']);
		expect(topics[0].ask).toMatch(/descriptor's title .* publisher's claim/);
	});
});

describe('T3 for code that will run AS the account (the recorded Bybit case)', () => {
	const SWEEPER = '0xbdd077f651ebe7f7b3ce16fe5f2b025be2969516';
	const sweeper = JSON.parse(
		readFileSync(new URL('./fixtures/bybit-sweeper.json', import.meta.url), 'utf8')
	) as ContractSource;
	const view = snapshot('bybit-2025');
	const context = async () => {
		const { fetcher } = sourcify({ [SWEEPER]: sweeper });
		return sourceContextFor(view, { fetch: fetcher, store: new MemoryStore() });
	};

	it("asks whose assets move (the Safe's), with the caller fixed in the code", async () => {
		const source = await context();
		const party = source.sections.find((s) => s.role === 'party')!;
		expect(party.runsAs).toEqual({
			account: '0x1Db92e2EeBC8E0c075a02BeA49a2935BcD2dFCF4',
			kind: 'Safe'
		});
		const items = [...evidenceOf(view), ...source.items];
		const t3 = topicsOf(view, overviewOf(view), source, items).find((t) => t.id === 'T3')!;
		// Sweeper's `owner` is a constant: the same whichever account runs the code.
		expect(t3.runsAs).toEqual({ account: 'the Safe', ownerFromStorage: false });
		expect(t3.ask).toMatch(/will run AS the Safe/);
		expect(t3.ask).toMatch(/one address fixed in the code/);
	});

	it("tells a stored owner (the account's own storage) from one fixed in the code", () => {
		expect(
			storedCallerChecks(['address constant owner = 0x01;', 'require(owner == msg.sender);'])
		).toBe(false);
		expect(storedCallerChecks(['address public owner;', 'require(msg.sender == owner);'])).toBe(
			true
		);
		expect(storedCallerChecks(['function f() external {}'])).toBe(false);
	});

	const run = async (text: string) => {
		const ids = (await context()).sections.find((s) => s.role === 'party')!.pieces.map((p) => p.id);
		const { fetcher } = sourcify({ [SWEEPER]: sweeper });
		const { provider } = recorded(() => ({ text, cites: ids.slice(0, 3) }));
		return explainWith(provider, view, 'en', {
			writerModel: 'w',
			verifierModel: 'v',
			claimsStore: new MemoryStore(),
			store: new MemoryStore(),
			sourceFetch: fetcher
		});
	};

	it('refuses "the ETH and tokens it holds": never the code holder\'s own (topic_whose)', async () => {
		const { explanation } = await run(
			'The source shows sweepETH and sweepERC20 move the ETH and tokens it holds, and only its owner may call them.'
		);
		expect(explanation.lines).toEqual([]);
		expect(explanation.unverified).toBe('writer_rejected:topic_whose');
	});

	it("accepts the Safe's assets, callable only by an address fixed in the code", async () => {
		const { explanation, usage } = await run(
			"The source shows sweepETH and sweepERC20 would move the Safe's ETH and tokens, and only one address fixed in the code may call them."
		);
		expect(usage.outcome).toBe('accepted');
		expect(explanation.lines).toEqual([expect.objectContaining({ topic: 'T3' })]);
	});

	/**
	 * Round 8: the reading was lost in about 2 runs in 7. Each turn's line and the verifier's
	 * answer about it are given; the writer's requests are kept.
	 */
	const scripted = (
		turns: ((s: string[]) => { text: string; cites: string[] })[],
		verdict: (cites: string[]) => { reflects: string[]; newClaim: string; adds?: boolean }
	) => {
		const writes: string[] = [];
		let turn = 0;
		const provider: ChatProvider = {
			name: 'scripted',
			async chat(r) {
				const meter = {
					model: r.model,
					provider: 'rec',
					generationId: null,
					promptTokens: 1,
					completionTokens: 1,
					reasoningTokens: 0,
					cachedTokens: 0,
					costUsd: 0,
					ms: 1,
					ok: true,
					error: null
				};
				const user = String(r.messages.at(-1)?.content ?? '');
				if (r.schema?.name === 'topics') {
					writes.push(String(r.messages[1]?.content ?? ''));
					const s = [...String(r.messages[1]?.content ?? '').matchAll(/Cite: ([S\d, ]+)/g)]
						.flatMap((m) => m[1].split(/,\s*/))
						.filter(Boolean);
					const line = turns[Math.min(turn++, turns.length - 1)](s);
					return {
						message: { content: JSON.stringify({ lines: [{ topic: 'T3', ...line }] }) },
						finish: 'stop',
						meter
					};
				}
				const blocks = [
					...user.matchAll(/<statement index="(\d+)">[\s\S]*?(?=<statement index=|$)/g)
				];
				return {
					message: {
						content: JSON.stringify({
							verdicts: blocks.map((b, index) => {
								const cites = [...b[0].matchAll(/"id":"([ES]\d+)"/g)].map((m) => m[1]);
								return {
									index,
									reason: 'stated',
									rolesOk: true,
									entailed: true,
									adds: true,
									cardConflict: -1,
									...verdict(cites)
								};
							})
						})
					},
					finish: 'stop',
					meter
				};
			}
		};
		return { provider, writes };
	};
	const explainScripted = async (p: ChatProvider) => {
		const { fetcher } = sourcify({ [SWEEPER]: sweeper });
		return explainWith(p, view, 'en', {
			writerModel: 'w',
			verifierModel: 'v',
			claimsStore: new MemoryStore(),
			store: new MemoryStore(),
			sourceFetch: fetcher
		});
	};
	const SWEEP =
		"The source shows sweepETH and sweepERC20 move the Safe's ETH and tokens to any address, callable only by one address fixed in the code.";
	// E77 "The Safe's implementation changes" is one of the card's items; E79 is not.
	const onlyCard = (cites: string[]) => cites.filter((c) => c === 'E77' || c === 'E75');

	it('under a card, the writer is not told to lead with the control change (the card says it)', async () => {
		const { provider, writes } = scripted([(s) => ({ text: SWEEP, cites: s.slice(0, 3) })], () => ({
			reflects: [],
			newClaim: 'what sweepETH and sweepERC20 do'
		}));
		const { explanation } = await explainScripted(provider);
		expect(writes[0]).toMatch(/will run AS the Safe/);
		expect(writes[0]).not.toMatch(/The run changes control/);
		expect(explanation.lines).toEqual([expect.objectContaining({ topic: 'T3' })]);
	});

	it("a line with a claim the card lacks, cited only by the card's items, is sent back to cite its source, then kept", async () => {
		const { provider, writes } = scripted(
			[
				() => ({ text: SWEEP, cites: ['E77', 'E79'] }),
				(s) => ({ text: SWEEP, cites: s.slice(0, 3) })
			],
			(cites) => ({ reflects: onlyCard(cites), newClaim: 'what sweepETH and sweepERC20 do' })
		);
		const { explanation, usage } = await explainScripted(provider);
		expect(writes).toHaveLength(2);
		expect(usage.outcome).toBe('accepted');
		expect(explanation.lines).toEqual([expect.objectContaining({ topic: 'T3' })]);
	});

	it('still leaves out a line that says the card again: only the card conveyed and no new claim, or "adds" false', async () => {
		const restating =
			"In a test run, the Safe's implementation is replaced, so from then on that code decides who controls the Safe's ETH and tokens.";
		for (const [cites, v] of [
			// Its cites beyond the card carry nothing it says, and no claim the card lacks.
			[['E77', 'E79'], { reflects: ['E77'], newClaim: '' }],
			// The verifier: everything it says is on the screen.
			[['E77', 'E79'], { reflects: ['E77', 'E79'], newClaim: 'x', adds: false }]
		] as const) {
			const { provider } = scripted([() => ({ text: restating, cites: [...cites] })], () => ({
				...v,
				reflects: [...v.reflects]
			}));
			const { explanation, usage } = await explainScripted(provider);
			expect(explanation.lines, JSON.stringify(v)).toEqual([]);
			expect(usage.topics?.[0].reason, JSON.stringify(v)).toMatch(
				/adds nothing to the card|restates the card/
			);
		}
	});

	it('holds a reading of code that runs as the Safe to its own ceiling (30 words), the one its writer is told', async () => {
		const long =
			"The source shows sweepETH and sweepERC20 move the Safe's ETH and tokens to an address the caller picks, callable only by one address fixed in the code.";
		expect(long.split(/\s+/)).toHaveLength(27);
		const { provider, writes } = scripted([(s) => ({ text: long, cites: s.slice(0, 3) })], () => ({
			reflects: [],
			newClaim: 'what sweepETH and sweepERC20 do'
		}));
		const { explanation } = await explainScripted(provider);
		expect(writes[0]).toMatch(/at most 30 words/);
		expect(explanation.lines).toEqual([expect.objectContaining({ topic: 'T3' })]);
		// Beyond it: refused for its length.
		const longer = `${long.replace(/\.$/, '')}, from the Safe itself, at any time it chooses.`;
		const again = scripted([(s) => ({ text: longer, cites: s.slice(0, 3) })], () => ({
			reflects: [],
			newClaim: 'x'
		}));
		const refused = await explainScripted(again.provider);
		expect(refused.explanation.lines).toEqual([]);
		expect(refused.usage.topics?.[0].reason).toMatch(/plain_length/);
	});
});

describe("the core's round 22 readings of typed data", () => {
	const as = (id: string) => {
		const v = structuredClone(N07.report) as unknown as {
			value: { overview: { what: { id: unknown } } };
		};
		v.value.overview.what.id = { kind: id };
		return v as unknown as ReportJson;
	};
	it('an EIP-3009 authorization the core models (AuthorizeTransfer) is a certain skip, no T4: the card says it', () => {
		// Typed data the core models: the card reads it in full, so no supplement line (said).
		expect(certainSkipOf(as('AuthorizeTransfer'))).toMatchObject({ kind: 'said' });
		expect(certainSkipOf(as('ApproveSafeMessage'))).toMatchObject({ kind: 'said' });
	});
	it('typed data the core has no model for (SignForContract), or only a descriptor (DescribedMessage), asks T4', async () => {
		for (const id of ['SignForContract', 'DescribedMessage']) {
			const view = as(id);
			expect(certainSkipOf(view), id).toBeNull();
			const { fetcher } = sourcify({ [FIAT_IMPL]: N07.source });
			const source = await sourceContextFor(view, { fetch: fetcher, store: new MemoryStore() });
			const items = [...evidenceOf(view), ...source.items];
			expect(
				topicsOf(view, overviewOf(view), source, items).map((t) => t.id),
				id
			).toEqual(['T4']);
		}
	});
});
