/** GET /api/v1/openapi.json: the public API, as docs/api.md describes it. */
import { EXPLAIN_KEYS } from '#lib/explain/lang.ts';

/** The `locale` of an explanation: the languages the AI sentence is written in (registry `explains`). */
const LOCALE_DESCRIPTION =
	"A language the explanation is written in (the locale registry's languages with an AI sentence). A BCP-47 tag naming one is accepted (en-GB → en, zh-Hans → zh); zh-TW and zh-HK are not zh. Any other locale is refused with invalid_request, naming the locales there are.";
import { EXAMPLES } from './examples.ts';
import { PLAN_POINTS, POINTS_PER_REQUEST } from './pricing.ts';

const error = (description: string) => ({
	description,
	content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }
});

export function openapi(origin: string) {
	return {
		openapi: '3.1.0',
		info: {
			title: 'elume API',
			version: '1',
			description:
				'Explains Ethereum signature requests with evidence-labelled facts. Never gives a safety verdict. ' +
				`Price: one request = ${POINTS_PER_REQUEST} point (inspect, with or without explain; explain of a report). ` +
				`A plan gives ${PLAN_POINTS} points a cycle, spent first; point packs top up a plan and are spendable only while one is active. ` +
				'Every run is paid by a point: the same call by the same account within 24 hours is answered with the result stored when it was made (no run, no point; meta.stored on inspect, cached on explain); fresh: true works it out again for a point. A run that fails or produces nothing is not charged. ' +
				`How an agent signs in and pays: ${origin}/llms.txt`
		},
		servers: [{ url: origin }],
		components: {
			securitySchemes: {
				sub3: {
					type: 'http',
					scheme: 'bearer',
					bearerFormat: 'JWT',
					description:
						'A sub3 session token (EdDSA JWT) issued to this exact origin: sub3 /login, or headless via POST {sub3}/v1/auth/nonce and /v1/auth/verify.'
				},
				client: {
					type: 'http',
					scheme: 'bearer',
					bearerFormat: 'elume_ct_…',
					description:
						'A client token (opaque, elume_ct_ and 43 base64url characters) from POST /api/v1/clients: reads /api/v1/inspect, /api/v1/explain and /api/v1/account as its address, and nothing else; it may remove only itself (DELETE /api/v1/clients/{client_id}). Ninety days from its last use; expired, removed or replaced: 401 sign_in.'
				}
			},
			schemas: {
				Error: {
					type: 'object',
					required: ['error', 'code'],
					properties: {
						error: { type: 'string', description: 'For people' },
						code: {
							type: 'string',
							enum: [
								'invalid_request',
								'too_large',
								'sign_in',
								'payment_required',
								'forbidden',
								'not_found',
								'not_a_request',
								'conflict',
								'not_configured',
								'upstream',
								'unfaithful',
								'rate_limited',
								'busy',
								'internal'
							]
						}
					},
					additionalProperties: true
				},
				PaymentRequired: {
					allOf: [{ $ref: '#/components/schemas/Error' }],
					type: 'object',
					properties: {
						reason: {
							type: 'string',
							enum: ['no_points', 'no_plan'],
							description:
								'no_points: a plan is active and no points are left (buy a pack: `purchase`, `checkout`). no_plan: no active plan; points are spent with a plan, packs only top one up (subscribe: `subscribe`); `frozen` pack points become usable again with one'
						},
						needed: { type: 'integer', description: 'Points this run needs' },
						left: { type: 'integer', description: 'Points you can spend now' },
						frozen: {
							type: 'integer',
							description: 'Pack points you hold that need an active plan'
						},
						pending: {
							type: 'integer',
							description: 'Payments still confirming: wait and retry, do not pay again'
						},
						purchase: {
							type: 'array',
							description:
								"sub3's x402 resources for point packs: GET one with an x402 v2 client (scheme exact). Empty without an active plan",
							items: {
								type: 'object',
								properties: {
									item: { type: 'string' },
									name: { type: 'string' },
									price: { type: 'string', description: 'Dollars' },
									points: { type: 'string' },
									url: { type: 'string', format: 'uri' },
									checkout: { type: 'string', format: 'uri' }
								}
							}
						},
						checkout: {
							type: 'array',
							description: 'Point packs on sub3 hosted checkout (only with an active plan)',
							items: { type: 'object' }
						},
						subscribe: {
							type: 'array',
							description: 'Plans on sub3 hosted checkout (only without an active plan)',
							items: { type: 'object' }
						}
					}
				},
				InspectRequest: {
					type: 'object',
					description:
						'Exactly one of request, signthis and airkeys. The body is at most 256 KiB, or 1.5 MiB with signthis or airkeys',
					oneOf: [{ required: ['request'] }, { required: ['signthis'] }, { required: ['airkeys'] }],
					additionalProperties: false,
					properties: {
						signthis: {
							type: 'string',
							description:
								"A SignThis request (signthis.dev SPEC §1, at most 1 MiB): its exact bytes as unpadded base64url (as in SignThis's #r=), or its JSON text (its UTF-8 bytes are the request). Read as the signing page reads it; the challenge is built from its recipe and must equal its expect; the transaction, message or typed data it signs is what is explained. The answer carries `signthis` (requestHash, challenge, fingerprint…) beside the report. Refused (400, not charged): a request the page refuses, a mismatch, or one whose challenge signs nothing Elume explains (a text challenge, a passkey's creation, an opaque hash); the 400 still carries what was computed"
						},
						airkeys: {
							type: 'string',
							description:
								'An AirKeys evm-sign request (AirKeys PROTOCOL §10, at most 1 MiB): its exact bytes as unpadded base64url, or its JSON text. The typed data or message is what is explained; the answer carries `airkeys` (digest, fingerprint: the 8 digits the phone shows) beside the report'
						},
						request: {
							description:
								'The request to explain, in any shape the paste box takes: a JSON-RPC request ({ method, params }); a bare transaction, typed data, user operation or EIP-7702 authorization object (a tuple { chainId, address, nonce, … } or { authorizationList: [one] }); an EIP-5792 wallet_sendCalls params object ({ version, chainId, from, atomicRequired, calls }); one of these in a one-item array; or the text of any of them; or, as a string, a mined transaction: its hash (0x and 64 hex digits; then `chain` is required) or an explorer link to it (Etherscan, Blockscout, OKLink, Tenderly… for the 20 networks; a test network Elume does not run, a user operation or a Safe transaction link is refused by name). As an object it may not contain integers beyond 2^53 (400: send quantities as strings); a string is passed on byte for byte',
							oneOf: [
								{ type: 'object' },
								{ type: 'array', minItems: 1, maxItems: 1, items: { type: 'object' } },
								{ type: 'string' }
							]
						},
						chain: {
							description:
								'Chain ID if the request names none; required with a bare transaction hash (the API does not look for it on every network)',
							oneOf: [{ type: 'string' }, { type: 'integer' }]
						},
						at: {
							description:
								'"latest", a block number, or a transaction hash (the state just before it); not used when `request` is a transaction hash or link (`moment` sets the state)',
							oneOf: [{ type: 'string' }, { type: 'integer' }]
						},
						moment: {
							type: 'string',
							enum: ['before', 'now'],
							default: 'before',
							description:
								"A transaction entered by its hash or link: re-run just before it was mined (in its own block, the block's earlier transactions applied where a public RPC serves the block's trace, else the block's start, said so), or as if the same call were sent now. The report's `mined` carries the receipt's facts, the moment, the re-run against the receipt (`agreement`, before only) and the request it was rebuilt into (`rebuilt`); same price"
						},
						rpc: { type: 'string', format: 'uri', description: 'Your RPC; https only' },
						appData: {
							type: 'string',
							description: "A CoW order's app data document, exact bytes"
						},
						auditors: {
							description: 'ERC-8176 auditors you trust',
							oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }]
						},
						explain: {
							type: 'boolean',
							default: false,
							description:
								'Also explain in plain language (adds time, not points: the call costs one point either way)'
						},
						locale: {
							type: 'string',
							enum: [...EXPLAIN_KEYS],
							default: 'en',
							description: LOCALE_DESCRIPTION
						},
						fields: {
							type: 'string',
							enum: ['all', 'gist'],
							default: 'all',
							description:
								'gist, the short answer: only { overview, layers (headlines), brief, gist, accounts, meta } (+ explanation); same price'
						},
						fresh: {
							type: 'boolean',
							default: false,
							description:
								"Work it out again (1 point) instead of this account's stored response of the same call within 24 hours; it replaces the stored response. Default: a repeat is the stored response (meta.stored), free"
						}
					}
				},
				Kind: {
					type: 'object',
					required: ['kind'],
					properties: { kind: { type: 'string' } },
					description:
						'A Rust enum as the browser sees it: { "kind": "…" } (plus its fields, if any)'
				},
				Basis: {
					type: 'object',
					required: ['kind'],
					properties: {
						kind: {
							type: 'string',
							enum: ['Verified', 'Rpc', 'Claim', 'Simulated', 'Inference', 'Inconclusive']
						}
					},
					additionalProperties: true
				},
				Identity: {
					type: ['object', 'null'],
					properties: {
						name: { type: 'string' },
						kind: { $ref: '#/components/schemas/Kind' },
						basis: { $ref: '#/components/schemas/Basis' },
						code: {
							description:
								'Matches | Differs | NotRead | NoHashOnFile: whether the code at the address is what elume’s list names',
							oneOf: [{ $ref: '#/components/schemas/Kind' }, { type: 'null' }]
						},
						code_basis: { oneOf: [{ $ref: '#/components/schemas/Basis' }, { type: 'null' }] },
						role_note: {
							type: ['object', 'null'],
							description:
								"A protocol's note on the address's role: { id, text, source, code_matches, basis }"
						}
					}
				},
				GistItem: {
					type: 'object',
					example: EXAMPLES.gistItem,
					description:
						"One thing the request does, restating the full report's statement `source`, with its basis",
					properties: {
						kind: {
							allOf: [{ $ref: '#/components/schemas/Kind' }],
							description:
								'Send | Receive | Allow | AllowOnce | AllowAll | Revoke | Order | Delegate | Execute | Deploy | SignMessage | SignIn | Call | NoMovement | Control | Hook'
						},
						asset: {
							type: ['object', 'null'],
							properties: {
								symbol: { type: ['string', 'null'] },
								address: { type: ['string', 'null'] },
								native: { type: 'boolean' },
								token_id: { type: ['string', 'null'] },
								symbol_is_claim: { type: 'boolean' },
								from_list: {
									type: 'boolean',
									description:
										"Symbol and decimals from elume's token list, not the token's own claim"
								},
								decimals: { type: ['integer', 'null'] },
								identity: { $ref: '#/components/schemas/Identity' }
							}
						},
						amount: {
							type: ['object', 'null'],
							properties: {
								text: { type: 'string' },
								value: {
									type: ['string', 'null'],
									description: 'Plain decimal number, when not raw'
								},
								unlimited: { type: 'boolean' },
								at_most: { type: 'boolean' },
								at_least: { type: 'boolean' },
								raw: { type: 'boolean', description: 'In raw units: decimals not applied' },
								increase: { type: 'boolean' },
								simulated: { type: 'boolean' }
							}
						},
						party: {
							type: ['object', 'null'],
							properties: {
								address: { type: ['string', 'null'] },
								role: { $ref: '#/components/schemas/Kind' },
								name: { type: ['string', 'null'] },
								identity: { $ref: '#/components/schemas/Identity' },
								known: {
									description: 'Listed {code} | NamedBySource {reproduced} | Unnamed',
									allOf: [{ $ref: '#/components/schemas/Kind' }]
								}
							}
						},
						until: {
							type: ['object', 'null'],
							properties: { text: { type: 'string' }, never: { type: 'boolean' } }
						},
						usable_until: { type: ['object', 'null'] },
						counter: {
							type: ['object', 'null'],
							description: "An order's other leg: { asset, amount, party }"
						},
						account: {
							type: ['string', 'null'],
							description: 'Whose assets, when not the signer’s'
						},
						via: { type: ['object', 'null'], description: 'From a CoW hook: { phase, target }' },
						basis: { $ref: '#/components/schemas/Basis' },
						source: {
							type: 'object',
							properties: {
								section: { $ref: '#/components/schemas/Kind' },
								title: { type: 'string' }
							}
						}
					},
					additionalProperties: true
				},
				OverviewLine: {
					type: 'object',
					description:
						'One sentence as data: a closed id (OVERVIEW_TABLE in /api/v1/tables.json), role-tagged slots, conditions you must not drop, and its grade',
					properties: {
						id: { $ref: '#/components/schemas/Kind' },
						slots: { type: 'array', items: { type: 'object' } },
						conditions: { type: 'array', items: { $ref: '#/components/schemas/Kind' } },
						basis: { $ref: '#/components/schemas/Basis' },
						grade: {
							description:
								'Fact | Simulation | Interpretation (null: not graded). The interface shows Interpretation as "Inference", and as "Claim" when it rests only on third parties\' claims.',
							oneOf: [{ $ref: '#/components/schemas/Kind' }, { type: 'null' }]
						},
						restates_what: { type: 'boolean', description: 'now only: it restates `what`' },
						happens: { type: 'boolean' },
						sources: { type: 'array', items: { type: 'object' } }
					},
					additionalProperties: true
				},
				Overview: {
					type: 'object',
					example: EXAMPLES.overview,
					description:
						'Read this first: what you are signing (`what`), what this simulation shows (`now`), what it makes possible later (`later`, or null), who pays or permits whom (`flow`), how many statements each layer holds, and whether the overview says everything request-specific (`complete`). Render every condition of a line, or do not render the line.',
					properties: {
						what: { $ref: '#/components/schemas/OverviewLine' },
						now: { $ref: '#/components/schemas/OverviewLine' },
						later: { oneOf: [{ $ref: '#/components/schemas/OverviewLine' }, { type: 'null' }] },
						flow: { type: 'array', items: { type: 'object' } },
						layers: { type: 'object', description: 'Statement counts per layer' },
						complete: {
							type: 'boolean',
							description:
								'true only when the overview (what, now, later and their points) cites every notable statement of the report and nothing specific to this request is undetermined, pending or not run; false otherwise: say what is missing (the unknown layer lists it). Not meta.complete (whether the server run met its deadline).'
						},
						signer_delegation_state: {
							type: 'object',
							required: ['kind'],
							properties: {
								kind: { type: 'string', enum: ['Delegated', 'NotDelegated', 'NotRead'] }
							},
							description:
								'Whether signer_delegation: null means not delegated (its code was read) or not read'
						},
						later_state: {
							type: 'object',
							required: ['kind'],
							properties: {
								kind: {
									type: 'string',
									enum: ['Stated', 'NothingOnThisState', 'EndsWithIt', 'Undetermined']
								}
							},
							description:
								'Whether later: null means nothing follows (the request fails here, or ends with itself) or it is not determined'
						},
						changes_state: {
							type: 'object',
							required: ['kind'],
							properties: { kind: { type: 'string', enum: ['Ran', 'Reverted', 'NotRun'] } },
							description:
								'Whether changes: [] means a run showed no change, a run reverted, or nothing ran'
						},
						changes: {
							type: 'array',
							description:
								"Every balance or ownership change of the run, typed: { account, is_signer, asset, sign, amount, token_id, basis, source, calls, debt }. calls: the batch calls (from 1) during which it changed (empty for one call); debt: the simulation's debt_tokens entry when the asset is a debt the account owes, else null.",
							items: { type: 'object' }
						}
					}
				},
				Layer: {
					type: 'object',
					example: EXAMPLES.layerFacts,
					properties: {
						headline: {
							type: 'object',
							description:
								'A closed id (HEAD_TABLE in /api/v1/tables.json) with slots and conditions'
						},
						groups: {
							type: 'array',
							description:
								'By subject (the request, a call, a party, the run): essential statements first, then more',
							items: {
								type: 'object',
								properties: {
									subject: { $ref: '#/components/schemas/Kind' },
									essential: { type: 'array', items: { type: 'object' } },
									more: { type: 'array', items: { type: 'object' } }
								}
							}
						},
						generic: {
							type: 'array',
							description: 'Caveats true of nearly every request',
							items: { type: 'object' }
						}
					}
				},
				Layers: {
					type: 'object',
					description:
						'Every statement of the report in exactly one of five layers, by how it is known: facts, simulation, declarations (what someone else claims), interpretation, unknown (undetermined, never "none")',
					properties: {
						facts: { $ref: '#/components/schemas/Layer' },
						simulation: { $ref: '#/components/schemas/Layer' },
						declarations: { $ref: '#/components/schemas/Layer' },
						interpretation: { $ref: '#/components/schemas/Layer' },
						unknown: { $ref: '#/components/schemas/Layer' }
					}
				},
				BriefLine: {
					type: 'object',
					example: EXAMPLES.briefLead,
					description:
						'One sentence as data. Render every condition of the line, or do not render the line. Allowed slots and conditions per id, and every enum: GET /api/v1/tables.json',
					properties: {
						id: {
							allOf: [{ $ref: '#/components/schemas/Kind' }],
							description:
								'A closed set of sentences: AllowUnlimited, AllowUpTo, SendAsset, Swap, Order, CanTakeAllUntilRevoked, NoCodeNow, Reverts, Expired, Finding, Unknown, …'
						},
						slots: {
							type: 'array',
							items: {
								type: 'object',
								description:
									'kind: Asset | Amount | Party | Account | Time | Count | Text, with role { kind } and its value',
								properties: {
									kind: { type: 'string' },
									role: { $ref: '#/components/schemas/Kind' }
								},
								additionalProperties: true
							}
						},
						conditions: {
							type: 'array',
							description:
								'InThisSimulation, NotOnThisState, AssetsBelongTo {account}, UsableUntil {text_utc}, RawUnits, PerElumeList, AsOfBlock {block}, OnlyWithZoneApproval {zone}, …',
							items: { $ref: '#/components/schemas/Kind' }
						},
						basis: { $ref: '#/components/schemas/Basis' },
						sources: { type: 'array', items: { type: 'object' } },
						generic: { type: 'boolean', description: 'A caveat true of nearly every request' }
					}
				},
				Brief: {
					type: 'object',
					example: EXAMPLES.brief,
					description:
						'Read this first: what to show a person, as closed sentence ids with typed slots and conditions you must not drop. The gist is the structured data behind it; everything else is evidence.',
					properties: {
						lead: { oneOf: [{ $ref: '#/components/schemas/BriefLine' }, { type: 'null' }] },
						also: { type: 'array', items: { $ref: '#/components/schemas/BriefLine' } },
						watch: { type: 'array', items: { $ref: '#/components/schemas/BriefLine' } },
						unknown: {
							type: 'array',
							description: 'What elume could not determine: undetermined, never "none"',
							items: { $ref: '#/components/schemas/BriefLine' }
						},
						when: {
							allOf: [{ $ref: '#/components/schemas/Kind' }],
							description:
								'OnInclusion | OnExecutionByAccount | WhenFilled | OnSubmissionByHolder | Never | NotDetermined'
						}
					}
				},
				Gist: {
					type: 'object',
					example: EXAMPLES.gist,
					description:
						'Read this first: the core’s own answer, as data. Everything else in the report is its evidence. A gap is undetermined, never “nothing happens”.',
					properties: {
						items: { type: 'array', items: { $ref: '#/components/schemas/GistItem' } },
						when: {
							allOf: [{ $ref: '#/components/schemas/Kind' }],
							description: 'When it takes effect (the same as brief.when)'
						},
						gaps: {
							type: 'array',
							items: {
								type: 'object',
								properties: {
									title: { type: 'string' },
									detail: { type: 'string' },
									basis: { $ref: '#/components/schemas/Basis' }
								}
							}
						}
					}
				},
				Explanation: {
					type: 'object',
					properties: {
						locale: { type: 'string', enum: [...EXPLAIN_KEYS], description: LOCALE_DESCRIPTION },
						lines: {
							type: 'array',
							minItems: 0,
							description:
								'[] = nothing_to_add: the brief already says it all (on /explain no point is used)',
							maxItems: 3,
							items: {
								type: 'object',
								properties: {
									text: { type: 'string' },
									cites: { type: 'array', items: { type: 'string' } },
									tokens: {
										type: 'string',
										description: 'The accepted line with role tokens ({{party}}…)'
									},
									canonical: {
										type: 'string',
										description: 'The canonical English line this one renders (other locales)'
									},
									fallback: {
										const: true,
										description:
											'The rendering failed its checks: text is the canonical English line'
									},
									topic: { type: 'string' },
									source: {
										type: 'string',
										description: 'Whose source code it reads, and its standing'
									},
									citedIn: { type: 'array', items: { type: 'object' } },
									basis: {
										type: 'string',
										enum: ['Verified', 'Rpc', 'Claim', 'Simulated', 'Inference', 'Inconclusive']
									},
									template: { const: true }
								}
							}
						},
						more: {
							type: 'object',
							properties: { risks: { type: 'integer' }, unknowns: { type: 'integer' } }
						},
						verified: { const: true },
						degraded: { type: 'boolean', description: 'The only line is a template' },
						skipped: { type: 'string', description: 'Why no model was asked (lines: [])' },
						turns: { type: 'integer' },
						model: { type: 'string' }
					}
				},
				Charged: {
					type: 'object',
					description:
						'What this run took: one point, from the plan or from packs, or nothing (free, with why)',
					required: ['kind', 'points'],
					properties: {
						kind: { type: 'string', enum: ['plan', 'pack', 'free'] },
						points: { type: 'integer', description: 'Points taken (0 or 1)' },
						reason: {
							type: 'string',
							enum: ['already_counted', 'nothing_to_add', 'nothing_produced', 'billing_off'],
							description:
								'Only with kind free. already_counted: the same request was charged to this account within 24 hours (countedAt); nothing_to_add: the explanation added nothing, nothing_produced: nothing passed the checks (both /explain only); billing_off: local development'
						},
						countedAt: { type: 'integer', description: 'Unix ms of the charge that counted it' },
						left: { type: ['integer', 'null'], description: 'Points you can spend now' },
						frozen: {
							type: 'integer',
							description: 'Pack points you hold that need an active plan'
						}
					}
				},
				ExplainResponse: {
					type: 'object',
					description:
						"An explanation of the posted report. cached, madeAt: this account's stored result of the same request (no run, no point); exhausted: a run that made nothing, already made twice in 24 hours",
					required: ['explanation', 'evidence', 'charged'],
					properties: {
						explanation: {
							oneOf: [{ $ref: '#/components/schemas/Explanation' }, { type: 'null' }]
						},
						evidence: { type: 'array', items: { type: 'object' } },
						charged: { $ref: '#/components/schemas/Charged' },
						cached: { const: true },
						madeAt: { type: 'integer', description: 'Unix ms the stored result was made' },
						exhausted: { const: true }
					}
				},
				Account: {
					type: 'object',
					description:
						"The caller's plan, points and buy links. Without billing (off or unconfigured): membership and points null, no links, billing 'off'",
					required: ['address', 'membership', 'points', 'purchase', 'billing', 'pending'],
					additionalProperties: false,
					properties: {
						address: { type: 'string', description: 'Lowercase 0x address' },
						membership: {
							type: ['object', 'null'],
							required: ['active', 'tier', 'level', 'end'],
							properties: {
								active: { type: 'boolean' },
								tier: { type: ['string', 'null'] },
								level: { type: ['integer', 'null'] },
								end: { type: ['integer', 'null'], description: 'Unix s' }
							}
						},
						points: {
							type: ['object', 'null'],
							description: 'null with billing off',
							required: ['left', 'plan', 'pack', 'frozen'],
							additionalProperties: false,
							properties: {
								left: { type: 'integer', description: 'What can be spent now' },
								plan: {
									type: ['object', 'null'],
									description: "This cycle's plan points; they expire at ends (Unix s)",
									required: ['left', 'used', 'quota', 'ends'],
									properties: {
										left: { type: 'integer' },
										used: { type: 'integer' },
										quota: { type: 'integer' },
										ends: { type: ['integer', 'null'] }
									}
								},
								pack: { type: 'integer', description: 'Pack points held (never expire)' },
								frozen: { type: 'integer', description: 'Pack points that need an active plan' }
							}
						},
						purchase: {
							type: 'object',
							required: ['subscribe', 'packs'],
							additionalProperties: false,
							properties: {
								subscribe: {
									type: 'array',
									items: {
										type: 'object',
										required: ['item', 'title', 'price', 'level', 'url'],
										properties: {
											item: { type: 'string' },
											title: { type: 'string' },
											price: { type: 'string' },
											level: { type: ['integer', 'null'] },
											url: { type: 'string' }
										}
									}
								},
								packs: {
									type: 'array',
									items: {
										type: 'object',
										required: ['item', 'title', 'price', 'points', 'needsPlan', 'url', 'x402'],
										properties: {
											item: { type: 'string' },
											title: { type: 'string' },
											price: { type: 'string' },
											points: { type: ['string', 'null'] },
											needsPlan: { type: 'boolean' },
											url: { type: ['string', 'null'], description: 'null without an active plan' },
											x402: { type: ['string', 'null'] }
										}
									}
								}
							}
						},
						billing: { type: 'string', enum: ['live', 'sandbox', 'off', 'unconfigured'] },
						pending: {
							type: ['boolean', 'null'],
							description:
								'A checkout or pack payment still confirming; null: not checked this time'
						}
					}
				},
				ClientRemoved: {
					type: 'object',
					required: ['client_id', 'removed'],
					additionalProperties: false,
					properties: { client_id: { type: 'string' }, removed: { const: true } }
				},
				InspectResponse: {
					type: 'object',
					properties: {
						report: {
							type: 'object',
							description:
								"The core's ViewModel.result as plain JSON: { kind: 'Classified', value: Report } (bigint as decimal strings). Read value.overview and value.layers first; value.brief and value.gist remain for structured use; everything else is evidence.",
							properties: {
								kind: { type: 'string' },
								value: {
									type: 'object',
									properties: {
										overview: { $ref: '#/components/schemas/Overview' },
										layers: { $ref: '#/components/schemas/Layers' },
										request: {
											type: ['object', 'null'],
											description:
												'The request as data: { method, broadcast, from, to, value_wei, chain_id, data_len, nonce, calls }'
										},
										chain: {
											type: ['object', 'null'],
											description: '{ id (decimal string), name, source, native }'
										},
										lists: {
											type: 'object',
											description:
												'{ lists: [{ id, kind, title, publisher, home, licence, licence_msg, note, note_msg, enabled, user_added, load }], goplus, sent }: "on no list" means on none of the lists that loaded. A `<field>_msg` beside a field is that field as a message ({ id, slots }), its English exactly the field'
										},
										digests: {
											type: 'object',
											description:
												'{ rows: [{ term, digest, covers, covers_msg, call, basis }], gaps: [{ term, covers, covers_msg, why, why_msg }] }'
										},
										views: {
											type: 'array',
											description:
												'Per call: { call, label, label_msg, to, descriptor, abi: { decoded, provenance, sentence, sentence_msg, basis }, raw }',
											items: { type: 'object' }
										},
										simulation: {
											type: ['object', 'null'],
											description:
												"The run's evidence: { status, facts, observed, movements, storage, approval_events, control_events, outcome, allowance_uses, allowances_left, debt_tokens, … }. allowance_uses: [{ call, token, owner, spender, through_permit2, amount_raw, source: Granted { call } | Signature { call, permit2 } | BeforeRun, symbol, decimals, basis }], each transfer that drew on an allowance. allowances_left: [{ token, owner, spender, through_permit2, amount_raw (null: undetermined, never zero), unlimited, expiration, unread: NoAnswer | NotRead, set_in, set_in_run, used, symbol, decimals, basis }], each allowance touched, as read after the calls. debt_tokens: [{ token, holder, underlying, pool, rate: Variable | Stable | null, minted_raw, confirmed_by_pool, symbol, decimals, basis }], tokens minted that answer as a lending market's debt tokens. In a batch, rows carry the call (from 1) they came from: movements[].call, approval_events[].call, control_events[].call, storage[].call, observed[].calls (null or empty for one call).",
											properties: {
												allowance_uses: { type: 'array', items: { type: 'object' } },
												allowances_left: { type: 'array', items: { type: 'object' } },
												debt_tokens: { type: 'array', items: { type: 'object' } }
											},
											additionalProperties: true
										},
										brief: { $ref: '#/components/schemas/Brief' },
										gist: { $ref: '#/components/schemas/Gist' },
										accounts: { type: 'array', items: { type: 'object' } }
									},
									additionalProperties: true
								}
							}
						},
						overview: {
							$ref: '#/components/schemas/Overview',
							description: 'Only with fields: "gist" (the short answer)'
						},
						layers: {
							type: 'object',
							description: 'Only with fields: "gist": each layer’s headline only',
							example: Object.fromEntries(
								Object.entries(EXAMPLES.layerHeadlines).map(([k, v]) => [k, { headline: v }])
							)
						},
						brief: {
							$ref: '#/components/schemas/Brief',
							description: 'Only with fields: "gist" (the short answer)'
						},
						gist: { $ref: '#/components/schemas/Gist', description: 'Only with fields: "gist"' },
						accounts: {
							type: 'array',
							items: { type: 'object' },
							description: 'Only with fields: "gist"'
						},
						signthis: {
							type: 'object',
							description:
								'Only for a signthis request: what Elume computed from it, so a caller can check that the report is of the bytes about to be signed',
							properties: {
								requestHash: {
									type: 'string',
									description: 'SHA-256 of the request bytes, 0x hex'
								},
								id: { type: 'string' },
								method: { enum: ['get', 'create'] },
								rpId: {
									type: ['string', 'null'],
									description: 'As the request names it; not checked'
								},
								challenge: {
									type: 'string',
									description:
										'The challenge built from the recipe, 0x hex (the digest the passkey signs)'
								},
								fingerprint: {
									type: 'string',
									description:
										'8 lowercase hex digits, no 0x (SPEC §4): the first 4 bytes of the challenge (fingerprintOf "challenge": then expect starts with 0x and these digits), or of SHA-256(challenge) for a text or packed top step'
								},
								fingerprintOf: { enum: ['challenge', 'sha256'] },
								expect: { type: 'string' },
								matches: { const: true },
								shape: {
									enum: ['safe-op', 'safe-tx', 'message', 'typed-data', 'approval', 'user-op']
								},
								chain: { type: ['string', 'null'], description: 'The signed chain, decimal' },
								account: { type: 'string' },
								multisig: { type: ['string', 'null'] },
								request: {
									type: 'string',
									description: 'The engine request explained, as JSON text'
								}
							}
						},
						airkeys: {
							type: 'object',
							description: 'Only for an airkeys request: what Elume computed from it',
							properties: {
								id: { type: 'string' },
								from: {
									type: 'object',
									properties: { index: { type: 'integer' }, address: { type: 'string' } }
								},
								kind: { enum: ['typed', 'message'] },
								digest: { type: 'string', description: 'The digest the phone signs, 0x hex' },
								fingerprint: {
									type: 'string',
									description: 'The first 8 hex digits of the digest: what the phone shows'
								},
								safeTxHash: {
									type: ['string', 'null'],
									description: "The digest, when the typed data is a Safe's SafeTx"
								},
								shape: { enum: ['safe-tx', 'typed-data', 'message'] },
								chain: { type: ['string', 'null'] },
								request: { type: 'string' }
							}
						},
						evidence: { type: 'array', items: { type: 'object' } },
						explanation: {
							oneOf: [{ $ref: '#/components/schemas/Explanation' }, { type: 'null' }]
						},
						meta: {
							type: 'object',
							properties: {
								complete: {
									type: 'boolean',
									description:
										'false: the deadline cut the run; the pending sections are undetermined, not absent'
								},
								pending: { type: 'array', items: { type: 'string' } },
								elapsedMs: { type: 'integer' },
								engine: { type: 'string' },
								ranOn: { const: 'server' },
								sources: {
									const: 'trusted-channel',
									description: 'Sources are not compiled on the server'
								},
								charged: { $ref: '#/components/schemas/Charged' },
								subrequests: { type: 'object' },
								stored: {
									type: 'object',
									description:
										"Only on a repeat: this account's stored response of the same call (no engine run, no model call, no point). Its report is the state at block, not the latest; send fresh: true to run again",
									properties: {
										madeAt: { type: 'integer', description: 'When it was made (Unix ms)' },
										block: {
											type: ['string', 'null'],
											description: "The block the stored report's simulation ran at"
										}
									}
								},
								explanationError: {
									type: 'object',
									description:
										'Only when explain:true gave no explanation; the report stands and the call costs its one point as usual',
									properties: {
										code: { enum: ['unfaithful', 'upstream', 'too_large', 'rate_limited'] },
										error: { type: 'string' },
										retryAfter: {
											type: 'integer',
											description: 'rate_limited: seconds until the limit frees up at the latest'
										}
									}
								}
							}
						}
					}
				}
			}
		},
		paths: {
			'/api/v1/inspect': {
				post: {
					summary: 'Inspect a signature request on the server',
					security: [{ sub3: [] }, { client: [] }],
					parameters: [
						{
							name: 'Idempotency-Key',
							in: 'header',
							required: false,
							schema: { type: 'string', pattern: '^[\\w-]{8,100}$' }
						}
					],
					requestBody: {
						required: true,
						content: {
							'application/json': { schema: { $ref: '#/components/schemas/InspectRequest' } }
						}
					},
					responses: {
						'200': {
							description: 'The report',
							content: {
								'application/json': { schema: { $ref: '#/components/schemas/InspectResponse' } }
							}
						},
						'400': error(
							'invalid_request (including a request the core cannot classify; not charged)'
						),
						'401': error('sign_in'),
						'402': {
							description: 'payment_required',
							content: {
								'application/json': { schema: { $ref: '#/components/schemas/PaymentRequired' } }
							}
						},
						'409': error('conflict'),
						'413': error('too_large'),
						'429': error('rate_limited: see the Retry-After header'),
						'503': error(
							'not_configured | upstream | busy (as many inspections as this instance runs at once; not charged; Retry-After)'
						)
					}
				}
			},
			'/api/v1/explain': {
				post: {
					summary: 'Explain a report in plain language (evidence recomputed here)',
					security: [{ sub3: [] }, { client: [] }],
					requestBody: {
						required: true,
						content: {
							'application/json': {
								schema: {
									type: 'object',
									required: ['report'],
									additionalProperties: false,
									properties: {
										report: {
											type: 'object',
											description:
												'An explanation attests only to the report it was given; a client can post any report'
										},
										locale: {
											type: 'string',
											enum: [...EXPLAIN_KEYS],
											default: 'en',
											description: LOCALE_DESCRIPTION
										},
										at: {
											description:
												'The state moment the report was asked at ("latest" by default, a block number or a transaction hash): with the report, which request this is, so asking again within 24 hours is answered with the stored explanation',
											oneOf: [{ type: 'string' }, { type: 'integer' }]
										},
										fresh: {
											type: 'boolean',
											default: false,
											description:
												"Explain again (1 point when one is made) instead of this account's stored explanation of the request in this locale; it replaces the stored one"
										}
									}
								}
							}
						}
					},
					responses: {
						'200': {
							description:
								'{ explanation, evidence, charged }: one point when an explanation is made; none for nothing_to_add or a request already counted',
							content: {
								'application/json': { schema: { $ref: '#/components/schemas/ExplainResponse' } }
							}
						},
						'400': error('invalid_request'),
						'401': error('sign_in'),
						'402': {
							description: 'payment_required',
							content: {
								'application/json': { schema: { $ref: '#/components/schemas/PaymentRequired' } }
							}
						},
						'413': error('too_large'),
						'429': error('rate_limited: see the Retry-After header'),
						'502': error('unfaithful: nothing survived the evidence check; no point used'),
						'503': error('not_configured | upstream')
					}
				}
			},
			'/api/v1/account': {
				get: {
					summary:
						"The caller's plan, points (one balance: what can be spent now; plan points and their expiry; pack points; frozen pack points) and buy links (packs only with an active plan)",
					security: [{ sub3: [] }, { client: [] }],
					parameters: [
						{ name: 'fresh', in: 'query', schema: { type: 'string', enum: ['1'] } },
						{ name: 'payer', in: 'query', schema: { type: 'string' } },
						{ name: 'orderId', in: 'query', schema: { type: 'string' } }
					],
					responses: {
						'200': {
							description: 'The account',
							content: {
								'application/json': { schema: { $ref: '#/components/schemas/Account' } }
							}
						},
						'401': error('sign_in'),
						'503': error('not_configured | upstream')
					}
				}
			},
			'/api/v1/clients/nonce': {
				post: {
					summary:
						"Begin a client's sign-in: a nonce for its EIP-4361 message (single use, 10 minutes), and what the message must name",
					requestBody: {
						required: false,
						content: {
							'application/json': { schema: { type: 'object', additionalProperties: false } }
						}
					},
					responses: {
						'200': {
							description: 'The nonce',
							content: {
								'application/json': {
									schema: {
										type: 'object',
										properties: {
											nonce: { type: 'string', description: '32 lowercase hex digits' },
											issuedAt: {
												type: 'string',
												format: 'date-time',
												description: "The message's Issued At, exactly"
											},
											expiresAt: { type: 'string', format: 'date-time' },
											domain: {
												type: 'string',
												example: 'elume.dev',
												description: "The message's domain: APP_ORIGIN's host"
											},
											uri: {
												type: 'string',
												example: 'https://elume.dev',
												description: "The message's URI: APP_ORIGIN"
											},
											chainId: {
												type: 'integer',
												example: 5042002,
												description: "The message's Chain ID: the network sub3 bills on"
											},
											version: { const: '1' }
										}
									}
								}
							}
						},
						'400': error('invalid_request'),
						'429': error('rate_limited: 30 a minute per IP'),
						'503': error('not_configured (no sub3) | upstream (sub3 not reached)')
					}
				}
			},
			'/api/v1/clients': {
				post: {
					summary:
						'Sign a client in: an EIP-4361 message signed by the address (ERC-1271, ERC-6492, or an account without code) on the chain sub3 bills on, for a client token. One per (address, installation): signing in again replaces the token',
					requestBody: {
						required: true,
						content: {
							'application/json': {
								schema: {
									type: 'object',
									required: ['message', 'signature', 'installation', 'label'],
									additionalProperties: false,
									properties: {
										message: {
											type: 'string',
											description:
												'"<domain> wants you to sign in with your Ethereum account:\\n<EIP-55 address>\\n\\nLet this <app> use your Elume account.\\n\\nURI: <uri>\\nVersion: 1\\nChain ID: <chainId>\\nNonce: <nonce>\\nIssued At: <issuedAt>\\nResources:\\n- urn:elume:installation:<installation>\\n- urn:elume:label:<encodeURIComponent(label)>" (Expiration Time, Not Before and Request ID allowed in their EIP-4361 places)'
										},
										signature: {
											type: 'string',
											description:
												'0x hex, at most 24 KiB; an ERC-6492 envelope for an account not deployed yet'
										},
										installation: { type: 'string', pattern: '^[A-Za-z0-9_-]{22,64}$' },
										label: { type: 'string', minLength: 1, maxLength: 64 }
									}
								}
							}
						}
					},
					responses: {
						'200': {
							description: 'The client token (shown once; kept by Elume only as its SHA-256)',
							content: {
								'application/json': {
									schema: {
										type: 'object',
										properties: {
											client_token: { type: 'string', example: 'elume_ct_…' },
											client_id: { type: 'string' },
											address: { type: 'string', description: 'Lowercase' },
											expires_at: {
												type: 'string',
												format: 'date-time',
												description: 'Ninety days from now; moves with each use'
											}
										}
									}
								}
							}
						},
						'400': error('invalid_request: the body, or the message, with `rule`'),
						'401': error(
							'sign_in: the nonce unknown, used or expired (`reason`), or the signature not valid on that chain; ask for a new nonce'
						),
						'409': error('conflict: the address has 50 clients'),
						'429': error('rate_limited: 30 a minute per IP'),
						'503': error(
							'upstream: no RPC of that chain answered (never accepted unchecked) | not_configured'
						)
					}
				},
				get: {
					summary: "The signed-in address's clients (its sub3 session only; a client token is 403)",
					security: [{ sub3: [] }],
					responses: {
						'200': {
							description: '{ address, clients }',
							content: {
								'application/json': {
									schema: {
										type: 'object',
										properties: {
											address: { type: 'string' },
											clients: {
												type: 'array',
												items: {
													type: 'object',
													properties: {
														client_id: {
															type: 'string',
															example: 'cl_0123456789abcdef0123456789abcdef'
														},
														label: { type: 'string' },
														app: {
															type: 'string',
															description: "The app's name, from its sign-in message (a claim)"
														},
														created_at: {
															type: 'string',
															format: 'date-time',
															description: 'First sign-in'
														},
														signed_in_at: {
															type: 'string',
															format: 'date-time',
															description: 'Last sign-in'
														},
														last_used_at: { type: 'string', format: 'date-time' },
														expires_at: {
															type: 'string',
															format: 'date-time',
															description: 'Ninety days after last_used_at'
														}
													}
												}
											}
										}
									}
								}
							}
						},
						'401': error('sign_in'),
						'403': error('forbidden: a client token cannot list clients'),
						'503': error('not_configured | upstream')
					}
				}
			},
			'/api/v1/clients/{client_id}': {
				delete: {
					summary:
						"Remove a client: any of the address's own with its sub3 session, or only itself with the client's own token. Its token answers sign_in from then on",
					security: [{ sub3: [] }, { client: [] }],
					parameters: [
						{ name: 'client_id', in: 'path', required: true, schema: { type: 'string' } }
					],
					responses: {
						'200': {
							description: '{ client_id, removed: true }',
							content: {
								'application/json': { schema: { $ref: '#/components/schemas/ClientRemoved' } }
							}
						},
						'401': error('sign_in'),
						'403': error('forbidden: a client token removing another client'),
						'404': error('not_found: no such client of this address'),
						'503': error('not_configured | upstream')
					}
				}
			},
			'/api/v1/tables.json': {
				get: {
					summary:
						'The closed vocabularies (also at /api/v1/brief-table.json): tables.overview (OVERVIEW_TABLE), tables.head (HEAD_TABLE, layer headlines) and tables.brief (BRIEF_TABLE): each id with the slot roles (Kind.Role) and conditions it may carry; and every variant of the enums those lines use',
					responses: {
						'200': {
							description:
								'{ engine, rule, shapes, tables: { overview, head, brief }, table (= tables.brief), enums } (cached; ETag)',
							content: {
								'application/json': {
									schema: {
										type: 'object',
										properties: {
											engine: { type: 'string' },
											rule: { type: 'string' },
											table: {
												type: 'object',
												additionalProperties: {
													type: 'object',
													properties: {
														slots: { type: 'array', items: { type: 'string' } },
														conditions: { type: 'array', items: { type: 'string' } }
													}
												}
											},
											enums: {
												type: 'object',
												additionalProperties: { type: 'array', items: { type: 'string' } }
											}
										}
									}
								}
							}
						}
					}
				}
			},
			'/api/v1/config': {
				get: {
					summary: 'Public configuration: billing mode, sub3, prices, the AI layer',
					responses: {
						'200': {
							description: 'The configuration',
							content: {
								'application/json': {
									schema: {
										type: 'object',
										properties: {
											billing: { type: 'string', enum: ['live', 'sandbox', 'off', 'unconfigured'] },
											sub3: {
												type: ['object', 'null'],
												properties: {
													site: { type: 'string' },
													api: { type: 'string' },
													product: { type: 'string' },
													audience: {
														type: 'string',
														description:
															'The configured session-token audience (APP_ORIGIN): sign in for this'
													},
													origin: { type: 'string', description: 'The same as audience' },
													requestOrigin: {
														type: 'string',
														description: 'The origin this request came in on'
													},
													originMismatch: {
														type: 'boolean',
														description:
															'true: requestOrigin is not the audience; a token issued to it is refused'
													},
													loginUrl: { type: 'string' }
												}
											},
											hosts: {
												type: 'array',
												description:
													'Every host an inspection, an explanation or sign-in can contact',
												items: {
													type: 'object',
													properties: {
														id: {
															type: 'string',
															description: 'Stable and unique: names the entry (host and use)'
														},
														host: { type: 'string' },
														purpose: { type: 'string' },
														sends: { type: 'string', description: 'Exactly what is sent' },
														side: { type: 'string', enum: ['browser', 'server', 'both'] },
														when: { type: 'string' }
													}
												}
											},
											ai: {
												type: 'object',
												description:
													'Where an explained report is sent and which models write and check it',
												properties: {
													enabled: { type: 'boolean' },
													provider: { const: 'openrouter' },
													writer: { type: 'string' },
													verifier: { type: 'string' },
													reader: {
														type: 'string',
														description:
															"The model that reads a called function's source, once per function version"
													}
												}
											},
											prices: {
												type: 'object',
												properties: {
													unit: { const: 'point' },
													perRequest: {
														type: 'integer',
														description:
															'Points one request costs: an explanation, or an API call that returns a report'
													},
													planPoints: {
														type: 'integer',
														description: 'Points a plan gives per cycle'
													},
													sameRequestHours: {
														type: 'integer',
														description:
															'The same request is charged once per account in this window'
													},
													usd: {
														type: ['object', 'null'],
														description:
															'Dollars per point, decimal strings: in the cheapest active pack, and in the plan (its price ÷ its points). null when the product could not be read: show no price',
														properties: {
															pack: { type: ['string', 'null'], example: '0.02' },
															plan: { type: ['string', 'null'], example: '0.03' }
														}
													},
													pack: {
														type: ['object', 'null'],
														properties: {
															item: { type: 'string' },
															price: { type: 'string', example: '2.00' },
															points: { type: 'string', example: '100' }
														}
													},
													subscription: {
														type: ['object', 'null'],
														properties: {
															item: { type: 'string' },
															price: { type: 'string', example: '9.00' },
															period: { const: 'month' },
															points: { type: 'integer', example: 300 }
														}
													}
												}
											}
										}
									}
								}
							}
						}
					}
				}
			}
		}
	};
}
