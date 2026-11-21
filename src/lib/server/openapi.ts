/** GET /api/v1/openapi.json: the public API, as docs/api.md describes it. */
import { EXAMPLES } from './examples.ts';
import { PRICES } from './pricing.ts';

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
				`Prices in credits: inspect ${PRICES.inspect}, explain ${PRICES.explain}, both ${PRICES.inspectExplain}. ` +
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
						needed: { type: 'integer', description: 'Credits this run needs' },
						credits: { type: 'integer', description: 'Credits you have' },
						pending: {
							type: 'integer',
							description: 'Payments still confirming: wait and retry, do not pay again'
						},
						purchase: {
							type: 'array',
							description: "sub3's x402 resources: GET one with an x402 v2 client (scheme exact)",
							items: {
								type: 'object',
								properties: {
									item: { type: 'string' },
									name: { type: 'string' },
									price: { type: 'string', description: 'Dollars' },
									credits: { type: 'string' },
									url: { type: 'string', format: 'uri' },
									checkout: { type: 'string', format: 'uri' }
								}
							}
						},
						checkout: { type: 'array', items: { type: 'object' } },
						subscribe: { type: 'array', items: { type: 'object' } }
					}
				},
				InspectRequest: {
					type: 'object',
					required: ['request'],
					additionalProperties: false,
					properties: {
						request: {
							description:
								'The JSON-RPC request to explain ({ method, params }), or its text. As an object it may not contain integers beyond 2^53 (400: send quantities as strings); a string is passed on byte for byte',
							oneOf: [{ type: 'object' }, { type: 'string' }]
						},
						chain: {
							description: 'Chain ID if the request names none',
							oneOf: [{ type: 'string' }, { type: 'integer' }]
						},
						at: {
							description:
								'"latest", a block number, or a transaction hash (the state just before it)',
							oneOf: [{ type: 'string' }, { type: 'integer' }]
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
						explain: { type: 'boolean', default: false },
						locale: { type: 'string', enum: ['en', 'zh'], default: 'en' },
						fields: {
							type: 'string',
							enum: ['all', 'gist'],
							default: 'all',
							description:
								'gist, the short answer: only { overview, layers (headlines), brief, gist, accounts, meta } (+ explanation); same price'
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
							description: 'Fact | Simulation | Interpretation (null: not graded)',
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
						'Read this first: what you are signing (`what`), what this simulation shows (`now`), what it makes possible later (`later`, or null), who pays or permits whom (`flow`), how many statements each layer holds, and whether every section finished (`complete`). Render every condition of a line, or do not render the line.',
					properties: {
						what: { $ref: '#/components/schemas/OverviewLine' },
						now: { $ref: '#/components/schemas/OverviewLine' },
						later: { oneOf: [{ $ref: '#/components/schemas/OverviewLine' }, { type: 'null' }] },
						flow: { type: 'array', items: { type: 'object' } },
						layers: { type: 'object', description: 'Statement counts per layer' },
						complete: {
							type: 'boolean',
							description: 'false: a section is pending or did not run; say so'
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
						locale: { type: 'string', enum: ['en', 'zh'] },
						lines: {
							type: 'array',
							minItems: 0,
							description: '[] = nothing_to_add: the brief already says it all (not charged)',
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
					properties: {
						kind: { type: 'string', enum: ['allowance', 'credits', 'mixed', 'free'] },
						reason: {
							const: 'nothing_to_add',
							description: 'Only with kind free: the explanation had nothing to add'
						},
						amount: { type: 'integer', description: 'The run’s price in credits' },
						credits: { type: 'integer', description: 'Credits taken' },
						allowance: { type: 'integer', description: 'Allowance units taken' },
						remaining: { type: ['integer', 'null'], description: 'Credits left' },
						allowanceRemaining: { type: ['object', 'null'] }
					}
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
												'{ lists: [{ id, kind, title, publisher, home, licence, note, enabled, user_added, load }], goplus, sent }: "on no list" means on none of the lists that loaded'
										},
										digests: {
											type: 'object',
											description:
												'{ rows: [{ term, digest, covers, call, basis }], gaps: [{ term, covers, why }] }'
										},
										views: {
											type: 'array',
											description: 'Per call: { call, label, to, descriptor, abi, raw }',
											items: { type: 'object' }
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
								explanationError: {
									type: 'object',
									description:
										'Only when explain:true gave no explanation; the report stands and only the inspection is charged',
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
					security: [{ sub3: [] }],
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
					security: [{ sub3: [] }],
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
										locale: { type: 'string', enum: ['en', 'zh'], default: 'en' }
									}
								}
							}
						}
					},
					responses: {
						'200': {
							description: '{ explanation, evidence, charged }'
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
						'502': error('unfaithful: nothing survived the evidence check; not charged'),
						'503': error('not_configured | upstream')
					}
				}
			},
			'/api/v1/account': {
				get: {
					summary: "The caller's plan, allowance, credits and buy links",
					security: [{ sub3: [] }],
					parameters: [
						{ name: 'fresh', in: 'query', schema: { type: 'string', enum: ['1'] } },
						{ name: 'payer', in: 'query', schema: { type: 'string' } },
						{ name: 'orderId', in: 'query', schema: { type: 'string' } }
					],
					responses: {
						'200': { description: 'The account' },
						'401': error('sign_in'),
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
														host: { type: 'string' },
														purpose: { type: 'string' },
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
													inspect: { type: 'integer', description: 'Credits' },
													explain: { type: 'integer', description: 'Credits' },
													inspectExplain: { type: 'integer', description: 'Credits' },
													usd: {
														type: ['object', 'null'],
														description:
															"Dollars per action, decimal strings: the cheapest active pack's price per credit × the action's credits. null when the product could not be read: show no price",
														properties: {
															inspect: { type: 'string', example: '0.02' },
															explain: { type: 'string', example: '0.04' },
															inspectExplain: { type: 'string', example: '0.06' }
														}
													},
													pack: {
														type: ['object', 'null'],
														properties: {
															item: { type: 'string' },
															price: { type: 'string', example: '2.00' },
															credits: { type: 'string', example: '100' }
														}
													},
													subscription: {
														type: ['object', 'null'],
														properties: {
															item: { type: 'string' },
															price: { type: 'string', example: '9.00' },
															period: { const: 'month' },
															allowance: {
																type: 'object',
																properties: {
																	explain: { type: 'integer' },
																	inspect: { type: 'integer' }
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
			}
		}
	};
}
