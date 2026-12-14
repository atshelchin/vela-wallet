// A hand-built report, as plain JSON, that fills every section the core can
// fill: the offline core runs leave simulation rows, hooks, renderings and
// decoded calls empty. Values are made up; shapes are the generated types'.
import type { ReportJson } from '../types.ts';
import { report } from './shape.ts';

export const SPENDER = '0x00000000000000000000000000000000000a11ce';
export const TOKEN = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
export const SIGNER = '0x72b29e75ff34751c9c5e50e0090ef2065b2675e2';

const req = { kind: 'Verified', how: 'read from the request' } as const;
const sim = { kind: 'Simulated', on: 'block 21000000, chain 1' } as const;

export const SYNTHETIC: ReportJson = report({
	kind: 'Classified',
	value: {
		method: 'eth_sendTransaction',
		kind: 'Transaction',
		scope: 'This is a classification, not a safety check.',
		gist: {
			items: [
				{
					kind: { kind: 'Allow' },
					asset: {
						symbol: 'USDC',
						address: TOKEN,
						native: false,
						token_id: null,
						symbol_is_claim: true,
						identity: {
							name: 'FiatTokenProxy',
							kind: { kind: 'ContractName' },
							basis: { kind: 'Claim', source: 'Sourcify' }
						}
					},
					amount: {
						text: 'an unlimited amount',
						unlimited: true,
						at_most: false,
						at_least: false,
						raw: false,
						increase: false,
						value: null,
						simulated: false
					},
					party: { address: SPENDER, role: { kind: 'Spender' }, name: null, identity: null },
					until: { text: 'until you revoke it', never: true },
					usable_until: null,
					counter: null,
					account: null,
					via: null,
					basis: { kind: 'Inference' },
					counter_source: null,
					counter_min: null,
					counter_quoted: null,
					counter_for_all: false,
					fields: [],
					notes: [],
					count: 1,
					members: [],
					total: null,
					operation: null,
					control: null,
					account_kind: null,
					standing: null,
					standing_basis: null,
					party_basis: null,
					scope: null,
					amount_max: null,
					through: null,
					source: {
						section: { kind: 'Risks' },
						title: 'Grants an unlimited token allowance',
						within: null
					}
				}
			],
			gaps: [],
			pending: [],
			refining: [],
			needs_chain: false,
			order: null,
			plain_transfer: false
		},
		facts: [
			{ label: 'From', value: SIGNER, basis: req },
			{ label: 'To', value: TOKEN, basis: req }
		],
		risks: [
			{
				title: 'Grants an unlimited token allowance',
				detail: `Sets the allowance of ${SPENDER} over the sender's tokens at ${TOKEN} to 2^256-1.`,
				basis: { kind: 'Inference' }
			}
		],
		effects: [
			{
				title: 'Sends no ETH',
				detail: 'The value is 0.',
				basis: req
			}
		],
		inferences: [
			{ title: 'Looks like ERC-20 approve', detail: 'By selector.', basis: { kind: 'Inference' } }
		],
		contracts: [
			{
				title: `Called contract: ${TOKEN} on chain 1`,
				status: { kind: 'Done' },
				delegate_card: null,
				card: {
					address: TOKEN,
					name: {
						name: 'FiatTokenProxy',
						kind: { kind: 'ContractName' },
						basis: { kind: 'Claim', source: 'Sourcify' }
					},
					is_contract: true,
					code_basis: { kind: 'Rpc', rpc: 'publicnode' },
					source: { kind: 'ChannelSays', channel: 'Sourcify' },
					source_basis: { kind: 'Claim', source: 'Sourcify' },
					proxy: {
						implementation: '0x2222222222222222222222222222222222222222',
						implementation_name: null,
						implementation_source: null,
						upgradeable: true,
						upgradable_by: null,
						basis: { kind: 'Rpc', rpc: 'publicnode' }
					},
					delegatecall: true,
					read_block: null,
					delegated_to: null,
					profile: {
						status: { kind: 'Answered', url: 'https://eth.blockscout.com/api/v2/addresses/x' },
						is_contract: true,
						creator: SIGNER,
						creation_tx: null,
						created_block: null,
						created_at: '2018-08-03T19:28:24Z',
						transactions: null,
						basis: { kind: 'Claim', source: 'Blockscout' }
					}
				},
				facts: [
					{ label: 'ABI', value: 'from Sourcify', basis: { kind: 'Claim', source: 'Sourcify' } }
				],
				risks: [],
				inferences: [],
				call: {
					signature: 'approve(address,uint256)',
					standing: { kind: 'Channel' },
					rows: [
						{ depth: 0, name: 'spender', ty: 'address', value: SPENDER, note: null },
						{
							depth: 0,
							name: 'amount',
							ty: 'uint256',
							value:
								'115792089237316195423570985008687907853269984665640564039457584007913129639935',
							note: 'uint256 max'
						}
					],
					nested: {
						schema: 'Multicall',
						items: [
							{
								label: 'call 1',
								summary: 'transfer',
								rows: [{ depth: 1, name: 'to', ty: 'address', value: SIGNER, note: null }],
								notes: ['forwarded']
							}
						]
					}
				}
			},
			{
				title: 'Called contract: 0x1111111111111111111111111111111111111111 on chain 1',
				status: { kind: 'Pending', step: 'Reading the code on chain…' },
				facts: [],
				risks: [],
				inferences: [],
				call: null,
				card: null,
				delegate_card: null
			}
		],
		accounts: [
			{
				address: SPENDER,
				is_contract: false,
				code_basis: { kind: 'Rpc', rpc: 'publicnode' },
				identity: null,
				profile: null
			},
			{ address: SIGNER, is_contract: null, code_basis: null, identity: null, profile: null }
		],
		readable: [
			{
				title: `Transaction: ${TOKEN} on chain 1`,
				status: { kind: 'Done' },
				display: {
					intent: 'Approve USDC',
					standing: { kind: 'Unattested' },
					rows: [
						{
							depth: 0,
							heading: false,
							label: 'Spender',
							value: '',
							address: SPENDER,
							warning: 'unknown address'
						},
						{
							depth: 0,
							heading: false,
							label: 'Amount',
							value: 'Unlimited',
							address: null,
							warning: null
						}
					]
				},
				facts: [],
				risks: [],
				inferences: []
			},
			{
				title: 'Typed data',
				status: { kind: 'NoChain' },
				display: null,
				facts: [],
				risks: [],
				inferences: []
			}
		],
		simulation: {
			status: { kind: 'Done' },
			skipped: null,
			facts: [
				{ label: 'Run in', value: 'block 21000000', basis: { kind: 'Rpc', rpc: 'publicnode' } }
			],
			observed: [
				{ account: SIGNER, signer: true, asset: 'ETH', change: '-21000', token: null, basis: sim }
			],
			movements: [
				{
					event: 'Approval',
					token: TOKEN,
					asset: 'USDC',
					from: SIGNER,
					to: SPENDER,
					amount: 'unlimited',
					involves_signer: true,
					basis: { kind: 'Claim', source: "the token's own events" }
				}
			],
			created: [{ address: null, how: 'CREATE2', result: 'reverted', kept: false, basis: sim }],
			storage: [
				{ account: TOKEN, slot: '0x01', before: '0x0', after: '0xff', meaning: null, basis: sim }
			],
			risks: [{ title: 'Allowance raised', detail: 'Observed.', basis: sim }],
			heuristics: [
				{ title: 'Spender has no code', detail: 'An EOA.', basis: { kind: 'Inference' } }
			],
			unsupported: [{ title: 'Precompile approximated', detail: 'Gas only.', basis: sim }],
			inferences: [
				{
					title: 'Not a prediction',
					detail: 'State may change before inclusion.',
					basis: { kind: 'Inference' }
				}
			]
		},
		signature: {
			facts: [{ label: 'Signing digest', value: '0xabc', basis: req }],
			grants: [
				{
					title: 'Permit2 allowance',
					rows: [{ label: 'Spender', value: SPENDER, basis: req }],
					meaning: {
						title: 'What it lets someone do',
						detail: 'Spend later.',
						basis: { kind: 'Inference' }
					}
				}
			],
			risks: [],
			effects: [{ title: 'Approved call', detail: 'transfer', basis: req }],
			unknowns: [
				{
					title: 'Whether the nonce is unused',
					detail: 'Not read here.',
					basis: { kind: 'Inconclusive', reason: 'not determined from the request' }
				}
			],
			chain: {
				status: { kind: 'Done' },
				skipped: 'no chain to read',
				facts: [],
				findings: [],
				answered: ['Whether the spender has code']
			},
			app_data: {
				status: { kind: 'Pending', step: "Asking CoW's API…" },
				requests: [
					{ label: 'GET api.cow.fi', value: '404', basis: { kind: 'Claim', source: "CoW's API" } }
				],
				facts: [],
				hooks: [
					{
						phase: 'pre',
						target: SPENDER,
						gas_limit: '100000',
						data: '0xd505accf (228 bytes)',
						dapp_id: null,
						findings: [
							{ title: 'Grants a permit', detail: `to ${SPENDER}`, basis: { kind: 'Inference' } }
						]
					}
				],
				risks: [],
				undetermined: [
					{
						title: 'Whether the order has hooks',
						detail: 'undetermined: not absent',
						basis: { kind: 'Inconclusive', reason: 'no verified app data document' }
					}
				],
				verified: false
			}
		}
	}
});

/** Item count `SYNTHETIC` must flatten to, row by row. */
export const SYNTHETIC_ITEMS =
	1 + // kind of request
	1 + // the method (not among its facts)
	2 +
	1 +
	1 +
	1 + // request facts, risks, effects, inferences
	(5 + 1 + 1 + 2 + 1 + 1) + // contract 1: card (is a contract, name, source, proxy, history), ABI fact, function, 2 args, nested item, nested arg
	1 + // contract 2: pending
	1 + // accounts: the spender has no code (the signer's card holds nothing read)
	(1 + 2) + // readable 1: intent + 2 rows
	1 + // readable 2: no chain
	(1 + 1 + 1 + 1 + 1 + 1 + 1 + 1 + 1) + // simulation: fact, observed, movement, created, storage, risk, heuristic, unsupported, inference
	(1 + 1 + 1 + 1 + 1) + // signature: fact, grant row, meaning, effect, unknown
	1 + // chain: skipped
	(1 + 1 + 1 + 1 + 1) + // app data: request, pending, hook, hook finding, undetermined
	1; // scope
