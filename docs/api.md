# elume HTTP API (`/api/v1`)

elume explains an Ethereum signature request with evidence-labelled facts. It
never says whether something is safe or whether to sign, and nothing in this API
does either. The server runs the same wasm core as the browser app; the free
browser app (`/inspect`) needs none of this.

JSON in and out. CORS is open (`*`, `OPTIONS` answered). bigint values are
decimal strings. Errors are `{ "error": "<for people>", "code": "<for programs>", … }`.

Machine-readable: `GET /api/v1/openapi.json`; the brief's vocabulary: `GET /api/v1/tables.json`. For agents, in one fetch: `GET /llms.txt`.

## Read the overview and the layers first

**`report.value.overview` answers what you are signing, what this simulation
shows and what it makes possible later; `report.value.layers` holds every
statement in exactly one of five layers by how it is known; `gist` and `brief`
remain for structured use.**

`overview` is `{ what, now, later, flow, layers, complete }`:

- `what`, `now`, `later` (or `null`) are lines `{ id, slots, conditions, basis,
grade, sources, happens, restates_what, point, as_rpc_returned }`: `id` is a
  closed sentence (`OVERVIEW_TABLE`), `slots` are role-tagged values as in the
  brief, `grade` is `{ kind: "Fact" | "Simulation" | "Interpretation" }`, and
  `now.restates_what: true` when `now` only restates `what`. **Render every
  condition of a line, or do not render the line.**
- `flow` is who pays, permits or controls whom (`{ kind: Pays | Permits |
Controls, from, to, asset, amount, count, happens }`); `layers` counts the
  statements in each layer; `complete: false` means a section is pending or did
  not run: say so.

`layers` is `{ facts, simulation, declarations, interpretation, unknown }`, each
`{ headline, groups, generic }`: `headline` is a closed id (`HEAD_TABLE`) with
slots and conditions; `groups` gather statements by subject (the request, a
call, a party, the run) as `essential` first, then `more`; `generic` holds
caveats true of nearly every request. `unknown` is undetermined, never "none".

`GET /api/v1/tables.json` (also `/api/v1/brief-table.json`) serves the three
closed sets (`tables.overview`, `tables.head`, `tables.brief`) with the slot
roles and conditions each id may carry, and every enum's variants.

The overview of the offline run of an unlimited USDC approve (nothing read on
chain: `now` is `NotSimulated`, `complete` is `false`):

<!-- example: overview -->

```json
{
	"what": {
		"id": {
			"kind": "AllowUnlimited"
		},
		"slots": [
			{
				"kind": "Asset",
				"role": {
					"kind": "Permitted"
				},
				"asset": {
					"decimals": 6,
					"from_list": true,
					"symbol": "USDC",
					"address": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
					"native": false,
					"token_id": null,
					"symbol_is_claim": false,
					"from_directory": false,
					"identity": null,
					"unnamed": false
				},
				"owner": {
					"address": "0x72B29E75fF34751c9c5e50e0090eF2065B2675E2",
					"kind": null,
					"is_signer": true
				}
			},
			{
				"kind": "Amount",
				"role": {
					"kind": "Permitted"
				},
				"amount": {
					"near": null,
					"text": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
					"unlimited": true,
					"at_most": false,
					"at_least": false,
					"raw": true,
					"increase": false,
					"value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
					"simulated": false
				}
			},
			{
				"kind": "Party",
				"role": {
					"kind": "Spender"
				},
				"party": {
					"address": "0x00000000000000000000000000000000000A11cE",
					"role": {
						"kind": "Spender"
					},
					"name": null,
					"identity": null,
					"known": {
						"kind": "Unnamed"
					},
					"is_contract": null,
					"delegated_to": null,
					"source": null,
					"profile": null
				}
			}
		],
		"conditions": [
			{
				"kind": "PerElumeList"
			},
			{
				"kind": "RawUnits"
			}
		],
		"basis": {
			"kind": "Inference"
		},
		"grade": {
			"kind": "Interpretation"
		},
		"as_rpc_returned": false,
		"sources": [
			{
				"section": {
					"kind": "Risks"
				},
				"title": "Grants an unlimited token allowance",
				"within": null,
				"nth": null
			}
		],
		"happens": true,
		"restates_what": false,
		"point": null
	},
	"now": {
		"id": {
			"kind": "NotSimulated"
		},
		"slots": [
			{
				"kind": "NotRun",
				"why": {
					"kind": "Failed"
				}
			}
		],
		"conditions": [],
		"basis": {
			"kind": "Inconclusive",
			"reason": "not run"
		},
		"grade": null,
		"as_rpc_returned": false,
		"sources": [],
		"happens": true,
		"restates_what": false,
		"point": null
	},
	"later": {
		"id": {
			"kind": "MaySpendAllUntilRevoked"
		},
		"slots": [
			{
				"kind": "Party",
				"role": {
					"kind": "Spender"
				},
				"party": {
					"address": "0x00000000000000000000000000000000000A11cE",
					"role": {
						"kind": "Spender"
					},
					"name": null,
					"identity": null,
					"known": {
						"kind": "Unnamed"
					},
					"is_contract": null,
					"delegated_to": null,
					"source": null,
					"profile": null
				}
			},
			{
				"kind": "Asset",
				"role": {
					"kind": "Permitted"
				},
				"asset": {
					"decimals": 6,
					"from_list": true,
					"symbol": "USDC",
					"address": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
					"native": false,
					"token_id": null,
					"symbol_is_claim": false,
					"from_directory": false,
					"identity": null,
					"unnamed": false
				},
				"owner": {
					"address": "0x72B29E75fF34751c9c5e50e0090eF2065B2675E2",
					"kind": null,
					"is_signer": true
				}
			}
		],
		"conditions": [],
		"basis": {
			"kind": "Inference"
		},
		"grade": {
			"kind": "Interpretation"
		},
		"as_rpc_returned": false,
		"sources": [
			{
				"section": {
					"kind": "Risks"
				},
				"title": "Grants an unlimited token allowance",
				"within": null,
				"nth": null
			}
		],
		"happens": true,
		"restates_what": false,
		"point": {
			"id": {
				"kind": "CounterpartyUnnamed"
			},
			"slots": [
				{
					"kind": "Party",
					"role": {
						"kind": "Subject"
					},
					"party": {
						"address": "0x00000000000000000000000000000000000A11cE",
						"role": {
							"kind": "Spender"
						},
						"name": null,
						"identity": null,
						"known": {
							"kind": "Unnamed"
						},
						"is_contract": null,
						"delegated_to": null,
						"source": null,
						"profile": null
					}
				}
			],
			"conditions": [],
			"basis": {
				"kind": "Inference"
			},
			"grade": {
				"kind": "Interpretation"
			},
			"sources": [
				{
					"section": {
						"kind": "Risks"
					},
					"title": "Grants an unlimited token allowance",
					"within": null,
					"nth": null
				}
			]
		}
	},
	"flow": [
		{
			"kind": {
				"kind": "Permits"
			},
			"from": {
				"address": "0x72B29E75fF34751c9c5e50e0090eF2065B2675E2",
				"is_signer": true,
				"account_kind": null,
				"name": null
			},
			"to": {
				"address": "0x00000000000000000000000000000000000A11cE",
				"is_signer": false,
				"account_kind": null,
				"name": null
			},
			"asset": {
				"decimals": 6,
				"from_list": true,
				"symbol": "USDC",
				"address": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
				"native": false,
				"token_id": null,
				"symbol_is_claim": false,
				"from_directory": false,
				"identity": null,
				"unnamed": false
			},
			"amount": {
				"near": null,
				"text": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
				"unlimited": true,
				"at_most": false,
				"at_least": false,
				"raw": true,
				"increase": false,
				"value": null,
				"simulated": false
			},
			"count": 1,
			"happens": true
		}
	],
	"layers": {
		"facts": 11,
		"simulation": 0,
		"declarations": 3,
		"interpretation": 4,
		"unknown": 34
	},
	"complete": false,
	"changes": []
}
```

Each layer's headline in that run:

<!-- example: layerHeadlines -->

```json
{
	"facts": {
		"id": {
			"kind": "CallsFunction"
		},
		"slots": [
			{
				"kind": "Text",
				"role": {
					"kind": "Function"
				},
				"text": "approve"
			},
			{
				"kind": "Abi",
				"by": {
					"kind": "ElumeTable"
				}
			},
			{
				"kind": "Text",
				"role": {
					"kind": "Selector"
				},
				"text": "0x095ea7b3"
			},
			{
				"kind": "Count",
				"role": {
					"kind": "CodeRead"
				},
				"count": 0
			}
		],
		"conditions": []
	},
	"simulation": {
		"id": {
			"kind": "RunNotRun"
		},
		"slots": [
			{
				"kind": "NotRun",
				"why": {
					"kind": "Failed"
				}
			}
		],
		"conditions": []
	},
	"declarations": {
		"id": {
			"kind": "Declared"
		},
		"slots": [
			{
				"kind": "Declared",
				"what": {
					"kind": "Descriptor",
					"standing": {
						"kind": "ListedToken"
					}
				}
			},
			{
				"kind": "Count",
				"role": {
					"kind": "Statements"
				},
				"count": 3
			}
		],
		"conditions": []
	},
	"interpretation": {
		"id": {
			"kind": "Inferred"
		},
		"slots": [
			{
				"kind": "Inferred",
				"what": {
					"kind": "ReadFromSelector"
				}
			},
			{
				"kind": "Inferred",
				"what": {
					"kind": "RequestKind"
				}
			},
			{
				"kind": "Inferred",
				"what": {
					"kind": "Other",
					"count": 1
				}
			},
			{
				"kind": "Count",
				"role": {
					"kind": "Statements"
				},
				"count": 4
			},
			{
				"kind": "Count",
				"role": {
					"kind": "Cited"
				},
				"count": 1
			}
		],
		"conditions": []
	},
	"unknown": {
		"id": {
			"kind": "SpecificUnknowns"
		},
		"slots": [
			{
				"kind": "Count",
				"role": {
					"kind": "Specific"
				},
				"count": 5
			},
			{
				"kind": "Count",
				"role": {
					"kind": "Generic"
				},
				"count": 29
			}
		],
		"conditions": []
	}
}
```

## The rest of the report

Beside `overview`, `layers`, `brief` and `gist`, `report.value` carries:

- `request`: the request as data, `{ method, broadcast, from, to, value_wei,
chain_id, data_len, nonce, calls }` (`method` and `broadcast` are `{ kind }`
  enums; absent values `null`).
- `chain`: `{ id, name, source, native }` (the chain's name, where it comes
  from, and its coin; `id` as a decimal string), or `null`.
- `lists`: the address and token lists checked, `{ lists: [{ id, kind, title,
publisher, home, licence, note, enabled, user_added, load }], goplus, sent }`.
  `load` says whether each list loaded (and how old it is): **a party "on no
  list" is on none of the lists that loaded**; a list that did not load is
  named as not checked, never read as "not listed".
- `accounts[]` and `contracts[].card` have `profile` (an explorer's account of
  the address: creation, age, deployer, transactions, tokens, GoPlus) and
  `context` `{ profile, deployer, lists, list_differences, tags }`. `tags` are
  `{ kind }` objects: `ListedProtocol`, `OnBlockList`, `OnAllowList`,
  `OnTokenList`, `OnNoList`, `Contract`, `NoCodeAtBlock`, `DelegatedAccount`,
  `DeployedDaysBefore`, `SourceReproduced`, `SourceByChannel`,
  `SourceNotFound`, `ProviderFlag` (a third party's flag, with when it answered).
- `digests`: `{ rows: [{ term, digest, covers, call, basis }], gaps: [{ term,
covers, why }] }`: the hashes a signer may be shown (ERC-8213 and others) and
  what each covers, or why one cannot be computed.
- `views[]`: per call, the same call three ways: `descriptor` (an ERC-7730
  rendering, if any), `abi` (the decoded arguments) and `raw`.

Enums are `{ kind }` objects; 64-bit integers are decimal strings.

## The brief, for structured use

**`report.value.brief`: closed sentence ids with typed slots and conditions you
must not drop (the Simple view as data). `report.value.gist` is the structured
data behind it. Everything else in the report is evidence.**

`brief` is the Simple view as data: `lead` (the one line that says what this
is, or `null`), `also` (what else it does), `watch` (what a signer should know:
what the other side can do, a party with no code, findings), `unknown` (what
elume could not determine: never read as "none"), and `when` (when it takes
effect: `{ "kind": "OnInclusion" | "OnExecutionByAccount" | "WhenFilled" |
"OnSubmissionByHolder" | "Never" | "NotDetermined", … }`). Each line is
`{ id, slots, conditions, basis, sources, generic }`:

- `id` `{ kind }` is a closed set of sentences (`AllowUnlimited`, `AllowUpTo`,
  `SendAsset`, `Swap`, `Order`, `CanTakeAllUntilRevoked`, `NoCodeNow`,
  `Reverts`, `Expired`, `Finding`, `Unknown`, …). Write one sentence per id in
  your own words and language; the id says what it means, the slots fill it.
- `slots` are role-tagged values: `{ kind: "Asset" | "Amount" | "Party" |
"Account" | "Time" | "Count" | "Text", role: { kind }, … }`.
  `GET /api/v1/tables.json` (cached) lists, per id, the slot roles
  (`Kind.Role`) and the conditions a line may carry, and every variant of the
  enums a line uses (conditions, roles, `When`, reasons, identities).
- `conditions` qualify the sentence: `InThisSimulation`, `NotOnThisState`,
  `AssetsBelongTo {account}`, `UsableUntil {text_utc}`, `RawUnits`,
  `PerElumeList`, `AsOfBlock {block}`, `OnlyWithZoneApproval {zone}`, ….
  **Render every condition of a line, or do not render the line.** A line
  without its conditions says more than elume knows ("this lets them take your
  USDC" is not "in this simulation, this lets them take your USDC").
- `basis` is the line's weakest basis; `sources` name the report statements it
  rests on (`{ section, title, within, nth }`); `generic: true` marks a caveat
  true of nearly every request.

The lead line for an unlimited USDC approve (`approve(0x…a11cE, 2^256−1)`), from
the engine itself on an offline run (nothing read on chain, so the line rests
on the calldata; `src/lib/server/examples.snapshot.txt`, checked against the
engine by a test):

<!-- example: briefLead -->

```json
{
	"id": {
		"kind": "AllowUnlimited"
	},
	"slots": [
		{
			"kind": "Asset",
			"role": {
				"kind": "Permitted"
			},
			"asset": {
				"decimals": 6,
				"from_list": true,
				"symbol": "USDC",
				"address": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
				"native": false,
				"token_id": null,
				"symbol_is_claim": false,
				"from_directory": false,
				"identity": null,
				"unnamed": false
			},
			"owner": {
				"address": "0x72B29E75fF34751c9c5e50e0090eF2065B2675E2",
				"kind": null,
				"is_signer": true
			}
		},
		{
			"kind": "Amount",
			"role": {
				"kind": "Permitted"
			},
			"amount": {
				"near": null,
				"text": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
				"unlimited": true,
				"at_most": false,
				"at_least": false,
				"raw": true,
				"increase": false,
				"value": null,
				"simulated": false
			}
		},
		{
			"kind": "Party",
			"role": {
				"kind": "Spender"
			},
			"party": {
				"address": "0x00000000000000000000000000000000000A11cE",
				"role": {
					"kind": "Spender"
				},
				"name": null,
				"identity": null,
				"known": {
					"kind": "Unnamed"
				},
				"is_contract": null,
				"delegated_to": null,
				"source": null,
				"profile": null
			}
		}
	],
	"conditions": [
		{
			"kind": "PerElumeList"
		},
		{
			"kind": "RawUnits"
		}
	],
	"basis": {
		"kind": "Inference"
	},
	"sources": [
		{
			"section": {
				"kind": "Risks"
			},
			"title": "Grants an unlimited token allowance",
			"within": null,
			"nth": null
		}
	],
	"generic": false,
	"restates_lead": false,
	"grade": {
		"kind": "Interpretation"
	}
}
```

New fields across the brief and gist: an `identity` has `code` (`{ kind:
"Matches" | "Differs" | "NotRead" | "NoHashOnFile" }`: whether the code at the
address is the code elume's list names), `code_basis`, and `role_note` (a
protocol's own note on the address's role: `{ id, text, source, code_matches,
basis }`); a party has `known` (`{ kind: "Listed", code } | { kind:
"NamedBySource", reproduced } | { kind: "Unnamed" }`); an asset has
`from_list: true` when its symbol and decimals come from elume's token list,
not from the token's own contract; `gist.when` is the same `When` as
`brief.when`.

## The gist behind it

**`report.value.gist` is the structured data the brief is written from;
everything else in the report is its evidence.** It is the core's own short statement of what the request does,
as data (no AI, no sentences to parse): one item per thing that moves, is
permitted, is ordered or changes control, each restating a statement of the
full report (`source`) with that statement's `basis`. `gist.gaps` says why
there are no items or why the list may be incomplete (a section pending, not
run or failed): a gap is **undetermined, never "nothing happens"**.

- `kind`: `{ "kind": … }` one of `Send`, `Receive`, `Allow`, `AllowOnce`
  (Permit2 one-time transfer), `AllowAll`, `Revoke`, `Order`, `Delegate`,
  `Execute`, `Deploy`, `SignMessage`, `SignIn`, `Call`, `NoMovement` (the
  simulation read every balance and the signer's do not change), `Control`
  (someone gains control), `Hook` (a CoW order's hook).
- `asset` `{ symbol, address, native, token_id, symbol_is_claim, identity }`;
  `amount` `{ text, value, unlimited, at_most, at_least, raw, increase, simulated }`
  (`raw`: in raw units, decimals not applied; `value` is the plain decimal
  number when not raw); `party` `{ address, role: {kind}, name, identity }`
  with `identity` `{ name, kind: KnownProtocol|ContractName|Ens|SelfDeclared,
basis }`; `until` / `usable_until` `{ text, never }` (what is granted ends /
  the signature stops being usable); `counter` (an order's other leg);
  `account` (whose assets, when not the signer's); `via` (from a hook);
  `basis`; `source` `{ section: {kind}, title }`.
- `report.value.accounts`: cards for the gist's parties no contract section
  covers (`{ address, is_contract, code_basis, identity }`; `null` = not read).
  `report.value.contracts[].card`: the same for each checked contract (name,
  source standing, proxy).

Shapes are exactly what the browser reads: enums are `{ "kind": "…" }`
objects, absent options are `null`. The gist item of the same offline run:

<!-- example: gistItem -->

```json
{
	"grade": {
		"kind": "Interpretation"
	},
	"kind": {
		"kind": "Allow"
	},
	"asset": {
		"decimals": 6,
		"from_list": true,
		"symbol": "USDC",
		"address": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
		"native": false,
		"token_id": null,
		"symbol_is_claim": false,
		"from_directory": false,
		"identity": null,
		"unnamed": false
	},
	"amount": {
		"near": null,
		"text": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
		"unlimited": true,
		"at_most": false,
		"at_least": false,
		"raw": true,
		"increase": false,
		"value": null,
		"simulated": false
	},
	"party": {
		"address": "0x00000000000000000000000000000000000A11cE",
		"role": {
			"kind": "Spender"
		},
		"name": null,
		"identity": null,
		"known": {
			"kind": "Unnamed"
		},
		"is_contract": null,
		"delegated_to": null,
		"source": null,
		"profile": null
	},
	"until": {
		"text": "until the allowance is spent or revoked",
		"never": true
	},
	"usable_until": null,
	"counter": null,
	"counter_source": null,
	"counter_min": null,
	"counter_quoted": null,
	"notes": [
		{
			"section": {
				"kind": "ContractRisks"
			},
			"title": "Code on chain not read",
			"within": "Called contract: 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48 on chain 1",
			"nth": null
		},
		{
			"section": {
				"kind": "ContractRisks"
			},
			"title": "Proxy not checked",
			"within": "Called contract: 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48 on chain 1",
			"nth": null
		}
	],
	"count": 1,
	"members": [],
	"total": null,
	"operation": null,
	"control": null,
	"account_kind": null,
	"standing": null,
	"party_basis": null,
	"scope": null,
	"through": null,
	"decoded_call": null,
	"amount_max": null,
	"standing_basis": null,
	"counter_for_all": false,
	"fields": [],
	"account": null,
	"via": null,
	"basis": {
		"kind": "Inference"
	},
	"source": {
		"section": {
			"kind": "Risks"
		},
		"title": "Grants an unlimited token allowance",
		"within": null,
		"nth": null
	}
}
```

New fields may be added: ignore the ones you do not know.

**The short answer:** send `"fields": "gist"` to inspect and the answer is
`{ overview, layers, brief, gist, accounts, meta }` (`layers` with each headline only) (and `explanation` when asked), at the same
price.

## Reading a report correctly

- `report` is the core's `ViewModel.result` as plain JSON, the same shape the
  browser reads: `{ "kind": "Classified", "value": Report }`. Every fact and
  finding has a `basis` `{ kind, … }`: `Verified`, `Rpc`, `Claim`, `Simulated`,
  `Inference` or `Inconclusive`.
- `meta.complete: false`: the run hit its deadline (45 s). The sections in
  `meta.pending` are **undetermined, not absent**; their `status` is still
  `{ "kind": "Pending" }` in the report.
- `meta.ranOn: "server"`, `meta.sources: "trusted-channel"`: the server never
  compiles contract sources. The core runs in `TrustChannel` mode, so source
  verification is labelled as Sourcify's/Blockscout's ("as Sourcify serves it,
  not reproduced here"), never as reproduced. The browser app compiles them
  itself and can label a match as reproduced; for the same request the two can
  therefore differ in that label, never in a decoded value. A server run takes
  15–45 s (measured 15–33 s on public RPCs, 35–106 outbound requests; the
  deadline is 45 s) without compiling anything; the browser's run adds its
  compilations on top.
- `evidence` is the report flattened into numbered items (`E1`, `E2`, …), the
  only things an `explanation` may cite.
- `explanation` (when asked): `{ locale: "en"|"zh", lines: Statement[] (0–3),
more: { risks, unknowns }, verified: true, degraded, turns, model, skipped? }`.
  Each `Statement` is `{ text, cites, basis, template?, topic?, source?,
tokens?, canonical?, fallback?, citedIn? }`.
  - **Canonical claims, rendered per locale.** For one request the lines are
    written and verified once, in English with role tokens (`tokens`, e.g.
    `{{party}}`); another locale is a rendering of those accepted lines
    (`canonical` is the English line a rendered one comes from). `fallback:
true`: the rendering failed its checks and `text` is the canonical English
    line. Both are cached (see **Cache** below), keyed by what they depend on.
  - `basis` is the weakest among the line's citations; `citedIn` gives each
    cite with the layer it sits in; `source` names whose source code a line
    reads and its standing ("as Sourcify serves it, not reproduced here");
    `template: true` lines are written by code; `degraded: true` means the only
    line is a template.
  - `lines: []` is a valid answer, outcome `nothing_to_add`: the overview
    already says everything (with `skipped` when no model was asked at all).
    It is not charged. `more` counts the risk and undetermined items the lines
    do not convey: read them in the report. An explanation is interpretation,
    never a verdict.
  - **Cache:** for a report the server produced itself (inspect with
    `explain: true`), the verified English lines and their renderings are
    cached server-side, keyed by a hash of exactly what they depend on, never
    by who asked, for at most 7 days. A report posted to `/api/v1/explain` is
    never used for that cache (only the request-independent readings of called
    functions are shared). Cached or not, an explanation is charged the same,
    and whether it was cached is not part of the answer.
  - **Time:** usually about 7 s; up to about 20 s the first time a called
    function's source is read (fetched from the channel the report names and
    read once per function version; the verified reading is kept). The server
    stops the explanation's calls after 40 s.
- A transaction's request facts include `Value`: the amount of the chain's
  native coin the transaction sends, as the request states it.

## Prices and billing

| Run                      | Credits | Allowance used (members)     |
| ------------------------ | ------- | ---------------------------- |
| inspect                  | 1       | 1 inspection                 |
| explain                  | 2       | 1 explanation                |
| inspect + `explain:true` | 3       | 1 inspection + 1 explanation |

- sub3 tier (any active level >= 1): per 30-day cycle (`cycle.id`), 1000
  inspections and 300 explanations. Used first.
- sub3 pack `credits`: credits in elume's ledger, added once per receipt.
- Charged only when a report (or explanation) is returned. A run that fails
  (5xx), a request the core cannot classify (400), and an explanation that
  fails are not charged.

`GET /api/v1/config` says how a deployment bills: `billing` is `live`,
`sandbox`, `off` (local development: open, a fixed dev identity, every
`charged.kind` is `free`) or `unconfigured` (the paid endpoints answer
`503 not_configured`).

## Authentication: a sub3 session token

`Authorization: Bearer <token>`. The token is an EdDSA JWT from sub3, valid 7
days, issued to **the configured audience**: `APP_ORIGIN`, published as
`config.sub3.audience` (and `config.sub3.origin`). That is configuration and
may differ from the origin a request arrives on (a preview, a `workers.dev`
address, localhost): `config.sub3.requestOrigin` is the latter, and
`config.sub3.originMismatch: true` says they differ. Sign in for the audience,
not for the address you happen to call. The token is checked against sub3's
JWKS with the algorithm pinned to EdDSA, `iss` = sub3's site and `aud` =
`APP_ORIGIN`. A bad or expired token is `401 sign_in`; a valid token for
another audience is `401 sign_in` with `expectedAudience` and `tokenAudience`
("This deployment expects audience …"); failing to reach sub3's keys is
`503 upstream` (keep the token, retry).

- **A person**: sub3's hosted `/login` page (popup or redirect), opened from the
  web app.
- **An agent with only a wallet key** (sub3's documented headless sign-in,
  https://sub3.dev/llms.txt §7, spec §2.8; reference: `signIn` in
  https://sub3.dev/examples/agent/agent.mjs):
  1. `GET /api/v1/config` → `sub3.api` (API base) and `sub3.audience` (ORIGIN,
     the configured audience; not necessarily the origin you called).
  2. `GET {api}/v1/network` → `chainId`.
  3. `POST {api}/v1/auth/nonce` with `{}` → `{ nonce, issuedAt, domain, uri }`.
  4. Sign this exact text as a personal message (EIP-191), lines joined by `\n`,
     the address checksummed:

     ```text
     {domain} wants you to sign in with your Ethereum account:
     {address}

     Sign in to {ORIGIN} with sub3.

     URI: {uri}
     Version: 1
     Chain ID: {chainId}
     Nonce: {nonce}
     Issued At: {issuedAt}
     Resources:
     - {ORIGIN}
     ```

  5. `POST {api}/v1/auth/verify` with `{ message, signature }` → `{ address,
audience, token, expiresAt }`.

## Paying as an agent (x402)

When credits run out, `POST /api/v1/inspect` (or `/explain`) answers 402. This
402 is elume's own answer; the x402 resources are sub3's links in it (sub3:
"This 402 is the app's own answer, not an x402 challenge; the links are"):

```jsonc
{
	"error": "Not enough credits: buy a pack (GET a purchase url with an x402 client) and retry",
	"code": "payment_required",
	"needed": 1, // credits this run needs
	"credits": 0, // credits you have
	"pending": 0, // your payments still confirming
	"purchase": [
		{
			"item": "credits",
			"name": "100 credits",
			"price": "2.00",
			"credits": "100",
			"url": "https://sub3.dev/sandbox/v1/x402/elume/app/credits?user=0x…", // x402 resource
			"checkout": "https://sub3.dev/sandbox/checkout?product=elume%2Fapp&item=credits&user=0x…"
		}
	],
	"checkout": [{ "item", "name", "price", "credits", "url" }], // packs on sub3's hosted checkout
	"subscribe": [{ "item", "name", "price", "url" }] // tiers, if you are not a member
}
```

1. `pending > 0`: a payment is still confirming. Wait a few seconds and retry
   the same request. **Do not pay again.**
2. Otherwise `GET` one `purchase[].url` (its `user` is your address) with any
   x402 v2 client, scheme `exact`, e.g. `@x402/fetch`
   `wrapFetchWithPaymentFromConfig` with `@x402/evm` `ExactEvmScheme(account)`.
   The stock client pays at most $1 unless you raise
   `spendControls.maxAmountPerPayment`. sub3 answers 200 with the order. Pay
   once per 402; after a sub3 202, 429 or 502 send the **same**
   `PAYMENT-SIGNATURE` again (an order is bought at most once). 409: the item
   cannot be bought for you now. `&network=<chainId>` pays from another network
   in sub3's `/v1/network` `sources`.
3. Repeat your request. elume reads your orders from sub3 (`GET /v1/orders`),
   credits each pack receipt exactly once (keyed by chain, contract, payer,
   order id) and serves the run. Until sub3 shows it confirmed you get 402 with
   `pending > 0`.

`purchase` is empty where sub3 offers no x402 purchases (no `router` in its
`/v1/network`); `checkout`/`subscribe` are for a person with a wallet.

This flow was run end to end against the sub3 sandbox by
`scripts/sub3/e2e-sandbox.mjs`.

## `POST /api/v1/inspect`

Bearer (unless billing is off). Optional `Idempotency-Key` header
(8–100 of `A-Z a-z 0-9 _ -`): one charge per key; a key reused for another
body, still running, or already completed answers 409 (the result of a
completed run is not kept: send a new key to run again). A key whose run was
refunded can be retried.

Body (at most 256 KiB; unknown fields are a 400):

| Field      | Type               | Meaning                                                                                                                                  |
| ---------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `request`  | object or string   | The JSON-RPC request `{ method, params }`, or its text. Required (see below)                                                             |
| `chain`    | string or integer  | Chain ID, only if the request names none                                                                                                 |
| `at`       | string or integer  | `"latest"` (default), a block number, or a tx hash (state just before)                                                                   |
| `rpc`      | string             | Your RPC for that chain; **https only**, no credentials in the URL                                                                       |
| `appData`  | string             | A CoW order's app data document, exact bytes                                                                                             |
| `auditors` | string or string[] | ERC-8176 auditor addresses you trust                                                                                                     |
| `explain`  | boolean            | Also explain in plain language (3 credits in all)                                                                                        |
| `locale`   | string             | `en` (default) or `zh`: the explanation's language                                                                                       |
| `fields`   | string             | `all` (default) or `gist`, the short answer: only `{ overview, layers, brief, gist, accounts, meta }` (`layers` with each headline only) |

200:

```jsonc
{
	"report": { "kind": "Classified", "value": { … } },
	"evidence": [{ "id": "E1", "group": "request", "section": "…", "label": "…", "text": "…", "basis": "Verified", "basisDetail": "…" }],
	"explanation": null, // or the Explanation when explain:true succeeded
	"meta": {
		"complete": true,
		"pending": [], // e.g. ["simulation", "contract: Called contract: 0x… on chain 1"]
		"elapsedMs": 5582,
		"engine": "elume-core 0.1.0",
		"ranOn": "server",
		"sources": "trusted-channel",
		"charged": { "kind": "credits", "amount": 1, "credits": 1, "allowance": 0, "remaining": 99, "allowanceRemaining": null },
		"subrequests": { "http": 7, "rpc": 30, "refused": 0 },
		"explanationError": { "code": "unfaithful", "error": "…" } // only when explain:true gave none; "retryAfter" (s) with rate_limited
	}
}
```

`charged.kind` is `allowance` (taken from the cycle only), `credits` (only
credits), `mixed` (both: e.g. the inspection from the allowance, the
explanation from credits) or `free`; `amount` is the run's price, `credits` and
`allowance` what was taken from each, `remaining` your credits after it.

A charge is reserved before the run and settled after it. If settling fails
or the request is cut off, the charge is given back: at once when possible,
otherwise on your next paid request (a reservation left unsettled for 3
minutes is refunded), after which the same `Idempotency-Key` can be retried.

If `explain: true` and there is no explanation, the answer is still 200 with
the report, `explanation: null` and `meta.explanationError` `{ code, error }`;
only the inspection is charged. The report is never withheld for the
explanation's sake:

| `explanationError.code` | Why                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `unfaithful`            | the explanation failed verification (or the AI layer failed)                            |
| `upstream`              | the model provider failed, the explanation ran out of time (40 s), or you went away     |
| `too_large`             | the report is too large to explain                                                      |
| `rate_limited`          | an explanation limit (see Limits) or another explanation of yours running: `retryAfter` |

`retryAfter` (seconds) is when that limit frees up at the latest: for an hourly
limit, one hour after the attempt that set it; for another explanation running,
when its lock runs out (60 s at most; it is usually released sooner).

Errors: `400 invalid_request` (bad body; bad settings, in the core's words; a
request the core cannot classify, with its `report`), `401 sign_in`,
`402 payment_required`, `409 conflict`, `413 too_large`, `429 rate_limited`
(see Limits), `503 not_configured | upstream | busy`. `503 busy`: this server
instance is already running as many inspections as it can at once (2; each
uses memory the isolate cannot give back) and none freed up within 20 s; not
charged, `Retry-After: 15` (an estimate: an inspection takes 15–45 s).

## `POST /api/v1/explain`

For the web app: a report produced in the visitor's browser, explained on the
server. Body (at most 1 MiB): `{ "report": ReportJson, "locale": "zh" }`
(`report` must be `{ kind: "Classified", value }`). The evidence is recomputed
here from the posted report; ids from a client are never trusted. 200:
`{ explanation, evidence, charged }`. 2 credits or 1 explanation of allowance.

**An explanation attests only to the report it was given.** A client can post
any report, including one it made up; the explanation is faithful to that
report's evidence, not proof that the report is what elume would produce for
some request. To explain a request with elume's own report, use
`POST /api/v1/inspect` with `explain: true`.

An explanation whose outcome is `accepted` or `degraded` (a template line) is
charged; every other outcome is not, and is still recorded with its cost.
`nothing_to_add` is a 200 with `explanation.lines: []` and `charged: { "kind":
"free", "amount": 0, "remaining": null, "reason": "nothing_to_add" }`; with
`inspect` and `explain: true` only the inspection is charged.

| ExplainError      | HTTP                  | Charged |
| ----------------- | --------------------- | ------- |
| `unfaithful`      | 502 `unfaithful`      | no      |
| `upstream`        | 503 `upstream`        | no      |
| `not_configured`  | 503 `not_configured`  | no      |
| `too_large`       | 413 `too_large`       | no      |
| `invalid_request` | 400 `invalid_request` | no      |

`upstream` also covers an explanation that ran out of time (40 s) and a
request cancelled by its caller: the model calls stop, nothing is charged.
Every outcome that is not charged gives back exactly what was reserved, once.

## `GET /api/v1/account`

Bearer. Syncs your pack orders from sub3 first.

```jsonc
{
	"address": "0x…",
	"membership": { "active": true, "tier": "pro", "level": 1, "end": 1797757045 }, // or null
	"allowance": { "explain": { "used": 0, "limit": 300 }, "inspect": { "used": 1, "limit": 1000 } }, // or null
	"credits": 99,
	"purchase": {
		"subscribe": [
			{ "item": "pro", "title": "Pro", "price": "9.00", "level": 1, "url": "<sub3 checkout>" }
		],
		"packs": [
			{
				"item": "credits",
				"title": "100 credits",
				"price": "2.00",
				"credits": "100",
				"url": "<sub3 checkout>",
				"x402": "<x402 link or null>"
			}
		]
	},
	"billing": "sandbox",
	"pending": false // a checkout or pack payment still confirming; null: not checked this time
}
```

`?fresh=1` re-reads sub3 (after any purchase). After a hosted checkout, pass
its result as `?payer=0x…&orderId=0x…`: the order is looked up at sub3 (never
trusted from the browser) and `pending` stays true until it is confirmed.

## `GET /api/v1/config` (public)

```jsonc
{
	"billing": "sandbox", // live | sandbox | off | unconfigured
	"sub3": {
		"site": "https://sub3.dev/sandbox",
		"api": "https://sub3.dev/sandbox",
		"product": "elume/app",
		"origin": "https://elume.dev", // the configured audience (APP_ORIGIN)
		"audience": "https://elume.dev", // the same: sign in for this
		"requestOrigin": "https://elume-dev.example.workers.dev", // where this request came in
		"originMismatch": true, // they differ: a token for requestOrigin is refused
		"loginUrl": "https://sub3.dev/sandbox/login?merchant=elume"
	}, // or null
	"ai": {
		"enabled": true,
		"provider": "openrouter",
		"writer": "deepseek/deepseek-v4.1-flash",
		"verifier": "anthropic/claude-haiku-5.5",
		"reader": "anthropic/claude-sonnet-5.5"
	}, // where an explained report goes
	"hosts": [
		{
			"host": "sourcify.dev",
			"purpose": "verified contract sources and metadata (Sourcify's server)",
			"side": "both",
			"when": "for each contract the request involves"
		},
		"…"
	], // every host an inspection, an explanation or sign-in can contact (src/lib/hosts.ts)
	"prices": {
		"inspect": 1,
		"explain": 2,
		"inspectExplain": 3, // credits per action
		// Dollars per action: the cheapest active pack's price per credit × the credits above,
		// computed here (never derive them from a pack's price). null when sub3's product
		// could not be read in time (then show no price).
		"usd": { "inspect": "0.02", "explain": "0.04", "inspectExplain": "0.06" },
		"pack": { "item": "credits", "price": "2.00", "credits": "100" },
		"subscription": {
			"item": "pro",
			"price": "9.00",
			"period": "month",
			"allowance": { "explain": 300, "inspect": 1000 }
		}
	},
	"engine": "elume-core 0.1.0",
	"deadlineMs": 45000,
	"limits": { "inspectBody": 262144, "explainBody": 1048576 }
}
```

Also: `GET /.well-known/sub3.json` (`{ merchant, logo }`, for sub3's hosted
pages; 404 without a product), `GET /llms.txt`, `GET /api/v1/openapi.json`.

**Large integers.** A JSON number beyond 2^53 cannot be kept exactly once
parsed (`123456789012345678` becomes `123456789012345680`), so a `request`
sent as an object that contains one is refused with 400: send quantities as
strings (`"0x1b69b4ba630f34e"`, as wallets do), or send the whole request as a
string. A string `request` is passed to the core byte for byte, and the core
refuses a bare number beyond 2^53 in it the same way (400, `report.kind:
"Failed"`, not charged): nothing is ever rounded.

## Limits (429)

`429 rate_limited` answers carry a `Retry-After` header (seconds) and
`retryAfter` in the body: when every limit that binds has freed up, never
sooner. Nothing is charged. With `inspect` and `explain: true` a limit is not
a 429: the report comes back with `meta.explanationError.code: "rate_limited"`
and its `retryAfter`, and only the inspection is charged.

A provider failure, a timeout or a cancelled request is ours, not yours: it
counts only toward the 60 attempts an hour, never toward the failure limit.

| Limit                                                                           | Scope                                     | Value                                    |
| ------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------- |
| Explanation attempts (`explain`, or `inspect` with `explain: true`)             | per user, rolling hour                    | 60                                       |
| Explanations that failed verification (`unfaithful`, `too_large`; not charged)  | per user, rolling hour                    | 10                                       |
| Explanations with nothing to add (`nothing_to_add`: not charged, not a failure) | per user, rolling hour                    | 30                                       |
| Explanations running at once                                                    | per user                                  | 1 (a lock older than 60 s is taken over) |
| Refused authentications (no token, bad or other-origin token)                   | per IP and minute, **per Worker isolate** | 30                                       |

The per-user limits are read from D1 (`ai_runs`, `locks`) and hold across
isolates. The per-IP brake is an in-memory counter in each isolate: it slows
token guessing and anonymous load, it is not a global quota (Cloudflare runs
many isolates; a determined client spread over them gets more). A valid token
is never blocked by it. When billing is off none of these apply.

### elume's RPC (`/api/rpc/<chain>`, the browser app's private RPC)

Not part of the paid API, but limited all the same, **counted in JSON-RPC
calls** (a batch of 40 counts 40), per IP: 600 a minute and 6000 an hour.
One inspection asks 33–89 calls cold (docs/performance.md), so that is about
six of the heaviest a minute and 65 an hour. The minute limit is the Workers
Rate Limiting binding `RPC_CALLS` (per Cloudflare location, eventually
consistent); the hour limit is a counter in each isolate. Both are brakes on
one client draining the shared key, not exact quotas. A browser on another
site is refused (403; allowed: this origin, `APP_ORIGIN`, localhost in
development); callers that send no `Origin` are held by the limits only. Every
refusal is `{ "error": "…" }` with its status (429 with `Retry-After`), which
the core reads as "elume's RPC unavailable": it falls through to your RPC or
the public ones and says which one answered.

## Security headers

Every response: `X-Content-Type-Options: nosniff`, `Referrer-Policy:
no-referrer`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`,
`Cross-Origin-Opener-Policy: same-origin-allow-popups` (sub3's sign-in popup
needs its opener). Every page but `/embed`: `X-Frame-Options: DENY` and a
`frame-ancestors 'none'` policy; `/embed` may be framed by any site. Pages
carry a CSP (`default-src 'self'`; scripts only from this origin, with
SvelteKit's nonces or hashes and `'wasm-unsafe-eval'` for the core, never
`'unsafe-inline'`; `connect-src 'self' https:` because the browser core talks
to whatever RPC you choose; `worker-src 'self' blob:`; `img-src 'self' data: https://ethereum-data.getvela.app` (network and token logos from that one origin);
`object-src 'none'`; `form-action 'self'`; `base-uri 'self'`).

## Owner only: `GET /api/v1/admin/ai-usage`

Not in `/llms.txt`. Answers 404 unless `ELUME_ADMINS` (comma-separated
addresses) is set **and** the Bearer session's address is in it (anyone else,
signed in or not, gets 404).

Query: `from`, `to` (ISO date/time or Unix ms; default the last 30 days),
`group` = `day` | `model` | `user` (optional).

```jsonc
{
	"from": 1792573121775, "to": 1795165121775, "group": "day", "store": "d1",
	"totals": { "runs": 1, "accepted": 1, "degraded": 0, "nothingToAdd": 0, "unfaithful": 0, "upstream": 0, "other": 0,
	            "promptTokens": 6047, "completionTokens": 1490, "reasoningTokens": 0, "cachedTokens": 3328,
	            "costUsd": 0.0011797316, "unpricedCalls": 0,
	            "costPerAccepted": 0.0011797316,  // ALL spend in the period ÷ accepted explanations
	            "costPerCharged": 0.0011797316, "sourceFetches": 0 }, // ÷ charged ones (accepted + degraded)
	"groups": [{ "key": "2026-11-20", "totals": { … } }]
}
```

Every report also has `steps`: the spend split by loop step (`writer`,
`verifier`, `reader`), as `{ step, calls, failedCalls, promptTokens,
completionTokens, reasoningTokens, cachedTokens, costUsd, unpricedCalls }`. A
`reader` call reads a called function's source once per function version
(the verified reading is then served from D1, table `ai_readings`), so its
cost falls on the first explanation that needs it. `totals.sourceFetches`
counts the source files fetched for explanations. `other` counts the rest of
the outcomes: `too_large`, `timeout` (the 40 s backstop) and `aborted` (the
caller went away), each recorded with what its calls cost.

`group=model` counts calls per model (a run may call a writer and a verifier):
`{ key, calls, runs, failedCalls, promptTokens, completionTokens, reasoningTokens, cachedTokens, costUsd, unpricedCalls }`.

The data: D1 tables `ai_runs` (one row per explanation attempt, accepted or
not: id, time, user or null, route, locale, outcome, turns, the four token
counts, `cost_usd` as the provider reported it or null, unpriced calls, ms,
evidence item count, charged kind/amount, request id) and `ai_calls` (one row
per model call: step, turn, model, provider, generation id, tokens, cost, ms,
ok, error). No report, evidence or explanation text is stored. The row is
written, awaited, before the charge is settled. Without a writable D1 (billing
off, tables not migrated) runs go to an in-memory log of the isolate, and each
run is printed as one `{"event":"ai_run",…}` log line.

## Running it

### Local development

Secrets go in `.env` (or `.dev.vars`; when `.dev.vars` exists wrangler reads it
**instead of** `.env`). See `.dev.vars.example`.

- Without sub3: `ELUME_BILLING=off npx vite dev` (or `ELUME_BILLING=off` in `.env`).
- With the sub3 sandbox: `SUB3_SITE=https://sub3.dev/sandbox`,
  `SUB3_PRODUCT=elume/app`, `APP_ORIGIN=<the exact origin in the address bar>`,
  and once `npx wrangler d1 migrations apply DB --local`. A sub3 token is bound
  to one exact origin: `http://localhost:5198` and `http://[::1]:5199` are
  different origins, each needs its own `APP_ORIGIN` (and its own sign-in).

### sub3 product

`scripts/sub3/setup.mjs` creates the handle `elume`, the product `elume/app`,
tier `pro` (level 1, $9/month) and pack `credits` ($2 for 100) with sub3's own
CLI, on the sandbox by default (`SUB3_ENVIRONMENT=production` for mainnet; the
owner key comes from `SUB3_OWNER_KEY`, never from a file in this repo).
`scripts/sub3/e2e-sandbox.mjs` proves the paid path against a running server.

### Workers limits

One inspect makes about 35–110 outbound requests (measured on public RPCs,
first run in an isolate / again with its caches warm: an unlimited approve
64 / 35, a swap 91 / 45, a Safe execution 72 / 36, a large delegated call 106 /
78), the AI layer one per model call (10–30 per explanation), billing 0–4 more.
That exceeds the Workers Free plan's 50 subrequests for `explain: true`; on the
Paid plan it is far below the limit. The engine refuses further requests past
its budget (900) and the core labels what it could not read. Simulation runs
revm in wasm: measured in Node, one inspection takes 110–245 ms of CPU (T1,
U1, C1), so the Free plan's 10 ms CPU limit cannot run it; the Paid plan's
default 30 s is ample. Wall time: 4.5–5.6 s with the Alchemy key, about 20 s
on public RPCs alone (some of them time out at 20 s).

**Memory.** An isolate has 128 MB. The core's wasm memory grows with each
inspection running alongside and never shrinks (measured, the heaviest example:
1 at once 20 MiB, 2 → 30, 3 → 36, 6 → 55), so an isolate runs at most 2
inspections at once and queues the next for up to 20 s (then `503 busy`). Its
worst case, in MiB: wasm 30 + pinned RPC answers 4 + GET answers 8 + list files
8 + answers being read at once 12 (each at most 8, an RPC answer at most 4) +
the AI layer's stores 12 (+ 1 per posted report being explained) + request
bodies + code ≈ 90 of 128. Every bound counts two bytes a character where a
string may be held so. A read refused by those bounds is a labelled read
failure in the report, never an absent value.
