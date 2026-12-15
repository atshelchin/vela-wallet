# elume HTTP API (`/api/v1`)

elume explains an Ethereum signature request with evidence-labelled facts. It
never says whether something is safe or whether to sign, and nothing in this API
does either. The server runs the same wasm core as the browser app; the free
browser app (`/inspect`) needs none of this.

JSON in and out. CORS is open (`*`, `OPTIONS` answered). bigint values are
decimal strings. Errors are `{ "error": "<for people>", "code": "<for programs>", … }`.

Published as **ELUME-API-001** (the repository's `docs/spec/ELUME-API-001/`: its identifier, the frozen OpenAPI document, the rules a client relies on). Machine-readable: `GET /api/v1/openapi.json`; the brief's vocabulary: `GET /api/v1/tables.json`. For agents, in one fetch: `GET /llms.txt`.

## Read the overview and the layers first

**`report.value.overview` answers what you are signing, what this simulation
shows and what it makes possible later; `report.value.layers` holds every
statement in exactly one of five layers by how it is known; `gist` and `brief`
remain for structured use.**

`overview` is `{ what, now, later, flow, layers, complete, changes,
signer_delegation, signer_delegation_state, later_state, changes_state, calls }`:

- `what`, `now`, `later` (or `null`) are lines `{ id, slots, conditions, basis,
grade, sources, happens, restates_what, point, as_rpc_returned }`: `id` is a
  closed sentence (`OVERVIEW_TABLE`), `slots` are role-tagged values as in the
  brief, `grade` is `{ kind: "Fact" | "Simulation" | "Interpretation" }`, and
  `now.restates_what: true` when `now` only restates `what`. **Render every
  condition of a line, or do not render the line.** The interface shows the
  `interpretation` grade and layer as "Inference", and a third party's claim
  within it as "Claim"; the field values do not change.
- `flow` is who pays, permits or controls whom (`{ kind: Pays | Permits |
Controls, from, to, asset, amount, count, happens }`); `layers` counts the
  statements in each layer. `complete` has one meaning: `true` only when the
  overview (`what`, `now`, `later` and their points) cites every notable statement
  of the report and nothing specific to this request is undetermined, pending or
  not run; `false` otherwise: say so, and say what is missing (the `unknown`
  layer lists it). It is not `meta.complete`, which only says whether a server
  run met its deadline.
- `signer_delegation_state` (`Delegated` | `NotDelegated` | `NotRead`),
  `later_state` (`Stated` | `NothingOnThisState` | `EndsWithIt` |
  `Undetermined`) and `changes_state` (`Ran` | `Reverted` | `NotRun`) say what a
  `null` `signer_delegation`, a `null` `later` and an empty `changes` stand for:
  never read "none" from the empty value alone.
- `calls` is empty except for a batch of calls (EIP-5792 `wallet_sendCalls`)
  of more than one call: `what` is then `Batch` (slot `Count.Calls`) and `calls`
  holds each call's own line, in the batch's order, with the same ids a single
  call's `what` has (`AllowUpTo`, `SendAsset`, `CallFunction`, `CallUnknown`…),
  as the call's own data states it (never what a run moved). How the wallet
  runs the batch (one transaction through the account's code, or several) is
  not the request's to say: the report states it as undetermined.
- `signer_delegation` (or `null`) is `{ account, delegate, block, basis }`: the
  signer's own account already runs `delegate`'s code under EIP-7702 at the
  block read. `null` only means no such delegation was read (offline, nothing
  was looked at): never say "not delegated" from it.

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
			"reason": "not run",
			"reason_msg": {
				"id": {
					"kind": "SimNotRun"
				},
				"slots": []
			}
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
	"changes": [],
	"signer_delegation": null,
	"signer_delegation_state": {
		"kind": "NotRead"
	},
	"later_state": {
		"kind": "Stated"
	},
	"changes_state": {
		"kind": "NotRun"
	},
	"calls": []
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
- `simulation` (or `null`): the run's evidence. Beside its rows
  (`observed`, `movements`, `storage`, `approval_events`, `control_events`…),
  three lists say what the run did with allowances and debt:
  - `allowance_uses[]`: `{ call, token, owner, spender, through_permit2,
amount_raw, source, symbol, decimals, basis }`, one per transfer that drew on
    an allowance: `spender` (the caller of the token's frame, or of Permit2's
    when `through_permit2`) moved `amount_raw` of `owner`'s `token`. `source`
    is `{ kind: "Granted", call }` (an `Approval` earlier in this run, in batch
    call `call`), `{ kind: "Signature", call, permit2 }` (a signed permit
    submitted in the run) or `{ kind: "BeforeRun" }` (the allowance read on the
    state before the calls covers it). `basis` is simulated where the allowance
    fell by exactly the amount moved, the token's claim where it did not move
    (an unlimited allowance its code does not lower).
  - `allowances_left[]`: `{ token, owner, spender, through_permit2, amount_raw,
unlimited, expiration, unread, set_in, set_in_run, used, symbol, decimals,
basis }`, each allowance the request or the run touched, as read once the
    calls end. `amount_raw: null` means **undetermined, never zero**: `unread`
    says why (`{ kind: "NoAnswer" }`: `allowance()` gave no single word;
    `{ kind: "NotRead" }`: the pass did not complete). `unlimited` is the
    largest value of its type or 2^128 raw units or more; `expiration` is
    Permit2's (unix seconds, `"0"`: the block's own time); `set_in` the batch
    call that last granted it.
  - `debt_tokens[]`: `{ token, holder, underlying, pool, rate, minted_raw,
confirmed_by_pool, symbol, decimals, basis }`, tokens the run minted to an
    account that answer as a lending market's debt tokens do
    (`UNDERLYING_ASSET_ADDRESS()`, `POOL()`, `borrowAllowance()`): a debt
    `holder` then owes in `underlying`. `confirmed_by_pool: true` (simulated)
    when the pool's own `getReserveData(underlying)` names the token as the
    reserve's debt token, `rate` then `{ kind: "Variable" | "Stable" }`;
    otherwise (`rate: null`) it rests on the token's own answers (a claim). A
    name with "debt" in it is never enough.
  - Per-call attribution in a batch (all `null` or empty for a request of one
    call; calls count from 1): `movements[].call`, `approval_events[].call`,
    `control_events[].call` and `storage[].call` (the call that emitted or
    wrote it), `observed[].calls` (the calls during which a balance changed);
    in the overview, `changes[].calls` likewise, and `changes[].debt` (the
    `debt_tokens` entry when the asset is a debt the account owes).

Enums are `{ kind }` objects; 64-bit integers are decimal strings.

**Messages beside the English.** A sentence or a title the core writes travels
with its message: `msg` beside a statement's text, and `<field>_msg` beside
another field (`label_msg`, `title_msg`, a basis's `how_msg` / `rpc_msg` /
`source_msg` / `on_msg` / `reason_msg`, `sentence_msg`, `summary_msg`,
`why_msg`, `note_msg`, `licence_msg`, `covers_msg`, `scope_msg`…). A message
is `{ id: { kind }, slots: [{ name, value }] }`, each slot typed (an address,
an amount in raw units with its decimals, a count, a block, a word, another
message, or a third party's words as `{ kind: "Quote", text, by }`, or a
yes/no the template selects its words by, `{ kind: "Flag", on }`); its
English is exactly the field beside it. `null` where a field is not one yet.
A template may select its words by a slot's value: `{n|one:…|other:…}` (a count),
`{f|true:…|false:…}` (a flag), `{whose|AccountYours:…|other:…}` (a word, by its
name); cases nest.
A statement's `key` keeps its English title: keys are identifiers (citations
and anchors match them byte for byte); what a reader is shown is `label_msg`.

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
	},
	"call": null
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
		"text_msg": {
			"id": {
				"kind": "UntilAllowanceSpentOrRevoked"
			},
			"slots": []
		},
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
	"usable_from": null,
	"caller": null,
	"call": null,
	"cancel": null,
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
- `meta.complete: false`: the run hit its deadline (45 s) (not
  `overview.complete`, which is about what the overview says). The sections in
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
- `explanation` (when asked): `{ locale: "en"|"zh" (a language the explanation is written in: the locale registry's EXPLAIN_KEYS), lines: Statement[] (0–3),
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
    On `/api/v1/explain` it uses no point. `more` counts the risk and undetermined items the lines
    do not convey: read them in the report. An explanation is interpretation,
    never a verdict.
  - **Cache:** for a report the server produced itself (inspect with
    `explain: true`), the verified English lines and their renderings are
    cached server-side, keyed by a hash of exactly what they depend on, never
    by who asked, for at most 7 days. A report posted to `/api/v1/explain` is
    never used for that cache (only the request-independent readings of called
    functions are shared). Cached or not, an explanation costs the same,
    and whether it was cached is not part of the answer.
  - **Time:** usually about 7 s; up to about 20 s the first time a called
    function's source is read (fetched from the channel the report names and
    read once per function version; the verified reading is kept). The server
    stops the explanation's calls after 40 s.
- A transaction's request facts include `Value`: the amount of the chain's
  native coin the transaction sends, as the request states it.

## Prices and billing

One unit, the point. One rule: **one request = 1 point** (`POINTS_PER_REQUEST`
in `src/lib/server/pricing.ts`; `prices.perRequest` in `/api/v1/config`).

| What                                                      | Points |
| --------------------------------------------------------- | ------ |
| Inspecting in the browser (the free web app, `/embed`)    | 0      |
| `POST /api/v1/explain`, an explanation made               | 1      |
| `POST /api/v1/inspect` that returns a report              | 1      |
| `POST /api/v1/inspect` with `explain: true`               | 1      |
| The same call again, same account, within 24 hours        | 0      |
| The same call again with `fresh: true` (worked out again) | 1      |
| `/explain` in the other language of a request counted     | 0      |
| A run that fails, a request that cannot be read (400)     | 0      |
| `/explain` with nothing to add, or nothing passing checks | 0      |

- **Every run is paid by a point; a repeat is the stored result.** Within 24
  hours (`SAME_REQUEST_MS`) the same call by the same account is answered with
  the result stored when it was first made: no engine run, no model call, no
  point (even with no points left), and quickly (one database read). It is
  marked as stored: on `/inspect` `meta.stored: { madeAt, block }` (Unix ms;
  the block the stored report's simulation ran at, or null), on `/explain`
  `cached: true, madeAt`; and `charged: { kind: "free", points: 0, reason:
"already_counted", countedAt, left: null }`. A stored report is the state at
  `block`, not the latest: to work it out again send `fresh: true`, which
  runs it again and **costs 1 point** like a first call (it replaces the stored
  result). "The same call" on `/inspect` is the same body (every field except
  `fresh`); on `/explain` it is the same request (below), in the same `locale`.
  Stored results are this account's alone: another account's identical call is
  its own run and its own point.
- **What is still free, and bounded.** `/explain` of a request counted for this
  account within 24 hours, in a language not yet made, runs once free and is
  then stored. A run that makes nothing (`nothing_to_add`, `nothing_produced`)
  is not charged, and is made at most twice per account, request and language
  in 24 hours; after that the stored outcome is the answer, with `exhausted:
true` and no model call. If `/inspect` with `explain: true` returned the
  report without an explanation (`meta.explanationError`), a repeat retries only
  the explanation, on the stored report, not charged again. A run that fails
  (an upstream error, a timeout) is not charged and not stored; the hourly
  limits bound those retries.
- **The same request** (what is counted once on `/explain`, and decides the
  other-language rule) is the core's normalised reading of it (method, kind,
  the request envelope and its ERC-8213 digests: each call's calldata, the typed
  data, the message), its chain, and the state moment asked for (`at`: latest,
  a block, or before a transaction). The same request pasted in another shape,
  or reloaded at latest, is the same; another byte of calldata, another chain
  or another `at` is not. Nothing the run read from the chain is part of it,
  and one account's charge never makes another account's run free. Two
  identical requests sent at the same moment may both be charged.
- **Plan** (any active sub3 tier, level >= 1): `PLAN_POINTS` (300) points per
  30-day cycle (`cycle.id`), spent first; they expire at the end of their cycle.
- **Point packs** (sub3 pack items; their `credits` are points, added once per
  receipt) never expire, but **a pack tops up a plan**: pack points can be spent
  only while a plan is active. Without one they are kept, frozen (`frozen` in
  `/api/v1/account` and in a 402), and spendable again once a plan is active.
  Packs are offered (account page, 402 links) only to an account with an active
  plan. A pack payment that arrives anyway (a stale page, a direct link, a plan
  that lapsed between click and confirmation) is credited, never lost, and
  frozen until then.
- **Out of points** is `402 payment_required` with `reason`: `no_points` (a plan
  is active and none are left: buy a pack, or wait for the next cycle) or
  `no_plan` (no active plan: subscribe; `frozen` pack points then become usable).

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

## Client credentials (a program that holds the key signs in itself)

A wallet, or any program that holds an Ethereum account's key, signs one EIP-4361 message and gets
a **client token**: opaque, made by Elume and kept by it only as its SHA-256. It is sent as
`Authorization: Bearer <client_token>` to `POST /api/v1/inspect`, `POST /api/v1/explain` and
`GET /api/v1/account`, and works there exactly as the address's sub3 session does (the same
points, plan and limits). **Nowhere else**: it cannot buy (buying is sub3's checkout, with the
person's wallet), cannot change the account, cannot make another credential (the exchange takes a
signature, never a bearer) and cannot list clients; it may remove only itself.

```text
POST /api/v1/clients/nonce → { nonce, issuedAt, expiresAt, domain, uri, chainId, version }
sign the message (EIP-191 personal_sign of its UTF-8 bytes) with the account
POST /api/v1/clients { message, signature, installation, label } → { client_token, client_id, address, expires_at }
Authorization: Bearer <client_token> on /api/v1/inspect, /api/v1/explain, /api/v1/account
DELETE /api/v1/clients/<client_id> with that token: "Disconnect"
```

Without sub3 configured (billing `off` or `unconfigured`) there is no chain to check a signature
on: the nonce and the exchange answer `503 not_configured`; the list is empty.

### `POST /api/v1/clients/nonce` (public)

No body, or `{}` (any field is a 400). 200:

```jsonc
{
	"nonce": "3f9c…", // 32 lowercase hex digits; spent by the first exchange that names it
	"issuedAt": "2026-11-30T12:00:00.000Z", // the message's Issued At, exactly this text
	"expiresAt": "2026-11-30T12:10:00.000Z", // ten minutes
	"domain": "elume.dev", // the message's domain: the host of APP_ORIGIN
	"uri": "https://elume.dev", // the message's URI: APP_ORIGIN
	"chainId": 5042002, // the message's Chain ID: the network sub3 bills on (its /v1/network)
	"version": "1"
}
```

### The message

Exactly this text, lines joined by `\n`, nothing after the last line (EIP-4361, read strictly):

```text
{domain} wants you to sign in with your Ethereum account:
{address, EIP-55 checksummed}

Let this {app} use your Elume account.

URI: {uri}
Version: 1
Chain ID: {chainId}
Nonce: {nonce}
Issued At: {issuedAt}
Resources:
- urn:elume:installation:{installation}
- urn:elume:label:{encodeURIComponent(label)}
```

- `{app}` is the client's own name (1–40 letters, digits, spaces and `. - _ ' & +`, starting with a
  letter or digit), e.g. `Vela Wallet`: the person reads it when signing, and the account page
  lists it. It is a claim: Elume cannot check it.
- `Expiration Time`, `Not Before` and `Request ID` may be added in their EIP-4361 places (after
  `Issued At`, in that order); an expiration in the past or a not-before in the future is refused.
  No other line, no scheme before the domain.
- The two resources, in this order, equal the body's `installation` and `label` (the label
  percent-encoded as `encodeURIComponent` writes it: one spelling per label).

### `POST /api/v1/clients` (public; a bearer is ignored)

Body (at most 64 KiB; unknown fields are a 400):

| Field          | Meaning                                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `message`      | The message above, at most 4096 characters                                                                                                                                           |
| `signature`    | `0x` and the signature's bytes, at most 24 KiB: ERC-1271's for a deployed account, ERC-6492's envelope for one not deployed yet, or 65 bytes `r ‖ s ‖ v` for an account without code |
| `installation` | 22–64 of `A-Z a-z 0-9 _ -`: 16 or more random bytes in base64url that the client makes once and keeps for Elume alone                                                                |
| `label`        | What the account page lists, e.g. `iPhone`: 1–64 characters, no control or invisible character, no space at either end                                                               |

The signature is checked on the chain the message names (which must be sub3's): one `eth_call`
that deploys nothing, ERC-6492's reference validator (`ValidateSigOffchain`): an ERC-6492 envelope
deploys the account in that call and asks its ERC-1271 `isValidSignature`; an address with code is
asked `isValidSignature(hash, signature)` (`0x1626ba7e`); an address without code must be the
signature's ecrecover. The hash is EIP-191's of the message's UTF-8 bytes. The RPC is Elume's own
node for that chain where it has one, then the RPCs sub3 names for its network (`/v1/network`
`addEthereumChain.rpcUrls`, https only): the first that answers decides; `0x01` is valid, `0x00`
or a revert is not. When none answers (unreachable, an HTTP or JSON-RPC failure that is not a
revert, out of gas), the answer is `503 upstream` with what was tried: **never accepted
unchecked**.

200:

```jsonc
{
	"client_token": "elume_ct_…", // shown once: Elume keeps only its SHA-256
	"client_id": "cl_0123456789abcdef0123456789abcdef",
	"address": "0x…", // lowercase
	"expires_at": "2027-02-28T12:00:00.000Z" // ninety days from now; each use moves it
}
```

- **One per (address, installation).** Signing in again from the same installation, for the same
  address, replaces the token (the old one answers `sign_in` at once), keeps the `client_id` and
  the first use, and takes the new `label` and `app`. The same installation signing in for
  another address is another client of that address.
- **Ninety days from last use.** A use moves `last_used_at` (at most once a minute); a token unused
  for ninety days is deleted when next seen and answers `401 sign_in` with
  `reason: "client_expired"`. A removed, replaced or unknown token answers `401 sign_in` with
  `reason: "client_unknown"`.
- **At most 50 clients per address**: the 51st is `409 conflict` (remove one first).

Errors, in the order they are checked (the nonce is spent from the fourth on, whatever follows):

| Status                | When                                                                                                                                                                                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `503 not_configured`  | no sub3 on this deployment                                                                                                                                                                                                                     |
| `429 rate_limited`    | more than 30 exchanges a minute from this IP (`Retry-After`)                                                                                                                                                                                   |
| `400 invalid_request` | the body (`field`), or the message's text (`field: "message"`, `rule`: `format`, `domain`, `address`, `checksum`, `statement`, `uri`, `version`, `chain_id`, `nonce`, `issued_at`, `expiration_time`, `not_before`, `request_id`, `resources`) |
| `503 upstream`        | sub3's network could not be read (nothing spent)                                                                                                                                                                                               |
| `401 sign_in`         | the nonce: `reason` `nonce_unknown`, `nonce_used` or `nonce_expired`                                                                                                                                                                           |
| `400 invalid_request` | the message names another domain, URI, chain (`expected`), Issued At, or resources (`rule`, `expected`); or it has expired                                                                                                                     |
| `503 upstream`        | no RPC of that chain answered: sign again with a new nonce                                                                                                                                                                                     |
| `401 sign_in`         | the chain says the signature is not the address's (`reason: "signature"`, `chainId`)                                                                                                                                                           |
| `409 conflict`        | 50 clients already                                                                                                                                                                                                                             |

Every refusal from a nonce on means: ask for a new nonce and sign again.

### `GET /api/v1/clients` (the address's sub3 session)

```jsonc
{
	"address": "0x…",
	"clients": [
		{
			"client_id": "cl_…",
			"label": "iPhone",
			"app": "Vela Wallet", // from the message's statement: a claim
			"created_at": "2026-11-30T12:00:00.000Z", // first sign-in ("first use")
			"signed_in_at": "2026-11-30T12:00:00.000Z", // last sign-in
			"last_used_at": "2026-12-01T08:00:00.000Z", // at most a minute late
			"expires_at": "2027-03-01T08:00:00.000Z"
		}
	] // most recently used first
}
```

A client token here is `403 forbidden`. The account page shows these rows (label, first use, last
use, Remove).

### `DELETE /api/v1/clients/{client_id}`

With the address's sub3 session: removes any of its own clients (`404 not_found` for another's
or an unknown one). With a client token: removes that client only (`403 forbidden` for any other
id). 200: `{ "client_id": "cl_…", "removed": true }`. CORS allows `DELETE` here. The token answers
`401 sign_in` from then on.

### Why so (decisions, and the alternative not taken)

| Decision                                                                                                                                                                 | Alternative                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| The message's domain and URI are this deployment's `APP_ORIGIN` (`elume.dev` / `https://elume.dev` on elume.dev): one build for every deployment                         | A domain fixed to `elume.dev` in the code                                                                                                           |
| The chain is sub3's own (`/v1/network` `chainId`: Arc Testnet, 5042002, on the sandbox; Arc, 5042, on the main network), returned with the nonce                         | A chain chosen by the client, or one fixed per deployment                                                                                           |
| The statement is `Let this {app} use your Elume account.` with the client's name in it: Elume is not one wallet's (Vela's words fit it with `app` = `Vela Wallet`)       | One fixed statement naming no app (the person would not see who asks), or any statement                                                             |
| Resources are `urn:elume:installation:…` and `urn:elume:label:…`, both required, in that order, equal to the body's                                                      | `https://elume.dev/…` URLs; the label only in the body                                                                                              |
| `Issued At` must be the nonce's own `issuedAt`, exactly                                                                                                                  | Any time within the nonce's life                                                                                                                    |
| A nonce lives ten minutes and is spent by the first exchange that names it, **whatever the outcome** (a wrong domain, an RPC that does not answer): a person signs again | Spent only by a successful exchange (an RPC outage would not cost a signature, but one signed message could be tried again and again)               |
| The signature is asked of the chain by ERC-6492's validator in one deployless `eth_call`: ERC-6492, ERC-1271 and an account without code in one rule                     | Separate calls (`eth_getCode`, then `isValidSignature`); refusing accounts without code (a sign-in with an ordinary key proves the address as well) |
| No RPC answered: `503`, never accepted                                                                                                                                   | Accepting on a timeout; trusting one RPC's silence                                                                                                  |
| The first RPC that answers decides (Elume's own node, then sub3's)                                                                                                       | Asking two and requiring them to agree (sub3's billing already trusts sub3's RPC)                                                                   |
| A token is `elume_ct_` + 32 random bytes in base64url, its SHA-256 kept; one per (address, installation)                                                                 | A JWT (cannot be taken back); one per installation across addresses (the person's second account would sign the first out)                          |
| Ninety days from last use, the last use moved at most once a minute                                                                                                      | A fixed life from sign-in; a write on every call                                                                                                    |
| A client may remove itself; listing and removing others needs the address's own sub3 session                                                                             | A client that lists its siblings                                                                                                                    |
| Credentials are scoped to the sub3 site and product (`scope`, as the ledger): a sandbox token is never accepted on the main network                                      | One table for every environment                                                                                                                     |

Rate limits, in Elume's manner (per IP and minute, counted in each Worker isolate: a brake, not a
quota): 30 nonces, 30 exchanges, and refused client tokens count toward the same 30 refused
authentications a minute as refused sub3 tokens.

## Paying as an agent (x402)

When points run out, `POST /api/v1/inspect` (or `/explain`) answers 402. This
402 is elume's own answer; the x402 resources are sub3's links in it (sub3:
"This 402 is the app's own answer, not an x402 challenge; the links are").
With an active plan and no points left (`reason: "no_points"`):

```jsonc
{
	"error": "No points left: buy a point pack (GET a purchase url with an x402 client) and retry, or wait for your plan’s next cycle",
	"code": "payment_required",
	"reason": "no_points", // or "no_plan"
	"needed": 1, // points this run needs
	"left": 0, // points you can spend now
	"frozen": 0, // pack points you hold that need an active plan
	"pending": 0, // your payments still confirming
	"purchase": [
		{
			"item": "credits", // sub3's item key and name
			"name": "100 credits",
			"price": "2.00",
			"points": "100",
			"url": "https://sub3.dev/sandbox/v1/x402/elume/app/credits?user=0x…", // x402 resource
			"checkout": "https://sub3.dev/sandbox/checkout?product=elume%2Fapp&item=credits&user=0x…"
		}
	],
	"checkout": [{ "item", "name", "price", "points", "url" }], // packs on sub3's hosted checkout
	"subscribe": [] // the plan, only without an active one
}
```

Without an active plan (`reason: "no_plan"`) `purchase` and `checkout` are
empty (a pack only tops up a plan) and `subscribe` holds the plan's hosted
checkout, for a person with a wallet; the message says how many `frozen` pack
points become usable with it. An agent without a plan needs one bought first.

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
   adds each pack receipt's points exactly once (keyed by chain, contract,
   payer, order id), reads your plan fresh, and serves the run. Until sub3 shows it confirmed you get 402 with
   `pending > 0`.

`purchase` is empty where sub3 offers no x402 purchases (no `router` in its
`/v1/network`); `checkout`/`subscribe` are for a person with a wallet.

This flow was run end to end against the sub3 sandbox by
`scripts/sub3/e2e-sandbox.mjs`.

## `POST /api/v1/inspect`

Bearer: a sub3 session token or a client token (unless billing is off). Optional `Idempotency-Key` header
(8–100 of `A-Z a-z 0-9 _ -`): one charge per key; a key reused for another
body, still running, or already completed answers 409 (the result of a
completed run is not kept: send a new key to run again). A key whose run was
refunded can be retried.

Body (at most 256 KiB, or 1.5 MiB when it carries `signthis` or `airkeys`; unknown fields are a 400; exactly one of `request`, `signthis` and `airkeys`):

| Field      | Type               | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `request`  | object or string   | Any shape the paste box takes: a JSON-RPC request `{ method, params }`, a bare transaction / typed data / user operation / EIP-7702 authorization object (`{ chainId, address, nonce, … }` or `{ authorizationList: [one] }`), an EIP-5792 `wallet_sendCalls` params object (`{ version, chainId, from, atomicRequired, calls }`), one of these in a one-item array, or the text of any of them. Or, as a string, a **mined transaction**: its hash, or an explorer link to it (see "A transaction by its hash" below). Required (see below) |
| `chain`    | string or integer  | Chain ID, only if the request names none; **required with a bare transaction hash**                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `at`       | string or integer  | `"latest"` (default), a block number, or a tx hash (state just before)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `rpc`      | string             | Your RPC for that chain; **https only**, no credentials in the URL                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `appData`  | string             | A CoW order's app data document, exact bytes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `auditors` | string or string[] | ERC-8176 auditor addresses you trust                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `explain`  | boolean            | Also explain in plain language (default `false`). No extra points: the call costs 1 point either way; it adds the explanation's time (usually about 7 s)                                                                                                                                                                                                                                                                                                                                                                                     |
| `locale`   | string             | a language the explanation is written in (today `en`, default, or `zh`); a BCP-47 tag naming one is accepted (`en-GB` → `en`, `zh-Hans` → `zh`; `zh-TW`/`zh-HK` are not `zh`); any other is refused (`invalid_request`, naming the locales there are)                                                                                                                                                                                                                                                                                        |
| `fields`   | string             | `all` (default) or `gist`, the short answer: only `{ overview, layers, brief, gist, accounts, meta }` (`layers` with each headline only)                                                                                                                                                                                                                                                                                                                                                                                                     |
| `moment`   | string             | For a transaction entered by its hash or link: `before` (default), re-run just before it was mined; or `now`, as if the same call were sent now. Ignored for a request                                                                                                                                                                                                                                                                                                                                                                       |
| `fresh`    | boolean            | Work it out again (`true`), **1 point**, instead of this account's stored response of the same call within 24 hours (default `false`: a repeat is the stored response, `meta.stored`, free). It replaces the stored response                                                                                                                                                                                                                                                                                                                 |
| `signthis` | string             | A **SignThis request** instead of `request`: its exact bytes as unpadded base64url (as SignThis's `#r=` carries it) or its JSON text, at most 1 MiB. See "A SignThis or AirKeys request" below                                                                                                                                                                                                                                                                                                                                               |
| `airkeys`  | string             | An **AirKeys `evm-sign` request** instead of `request`: its exact bytes as unpadded base64url or its JSON text, at most 1 MiB. See "A SignThis or AirKeys request" below                                                                                                                                                                                                                                                                                                                                                                     |

### A transaction by its hash

`request` may be a mined transaction's hash (`"0x…"`, 32 bytes; then `chain` is
required: the API does not look for it on every network) or an explorer link to
it: Etherscan and its family, Blockscout, OKLink, OKX's explorer, Snowtrace and
Avalanche's builder hub, Tenderly, Phalcon, OpenChain, and each of the 20
networks' own explorers. A link's network is taken from its exact host only; a
site Elume does not know gives the hash, never the network. A link to a test
network Elume does not run, to an ERC-4337 user operation, or to a Safe
transaction is a `400` with a `Failed` view naming why (`msg`).

The transaction, its receipt and its block are read (your `rpc`, Elume's relay,
then public RPCs) and the transaction is rebuilt into the request it was
(`report.value.mined.rebuilt`: from, to, value, data, gas, nonce, chain ID, its
access list, blob hashes and signed authorizations; never its fees). It is then
explained as any request, at `moment`:

- `before`: in its own block, on the parent block's state with what the block's
  earlier transactions changed laid over it, from a public RPC's trace of the
  block (`debug_traceBlockByHash`; Elume's relay serves no trace). Where no RPC
  serves it, the re-run is at the block's start, and the `Moment` statement says
  so, with each endpoint's refusal typed. The re-run is compared with the receipt:
  a status that differs makes the run inconclusive ("not reproduced": no verdict,
  its movements not shown as what happened), a gas figure that differs is stated.
- `now`: on the latest state, as if the same call were sent now; the report says
  first that the transaction is already mined and its nonce used, and the
  original's status from the receipt sits beside the re-run's.

`report.value.mined` holds the receipt's facts (status, block, index and count,
time, gas, effective gas price, fee (+ L1 fee), confirmations, sender, nonce),
`agreement` (before only), `bundle` (a handleOps bundle's operation count) and
`statements` (each a fact with its message and basis). `report.value.perspective`
is `Observer`: the report speaks of the sender, not to it. Same price as any
inspection; the two moments are two requests for the 24-hour rule.

A hash that is not a transaction there, or one that is no one's request (an L2
deposit, a system transaction, a type Elume does not rebuild) answers
`404 not_found` or `422 not_a_request`, not charged, with its `report` (a
`Transaction` view: its statements, and the receipt's facts where there is one).

### A SignThis or AirKeys request

`signthis` or `airkeys` (instead of `request`) is a request made for a signer, read exactly as
Elume's `/inspect` page reads it in the browser, by the same code (`src/lib/signthis/`,
`src/lib/airkeys/`, with the SignThis core read from `services/signthis`: `src/lib/signthis/SIGNTHIS.md`):

- **`signthis`**: a SignThis request (SignThis `SPEC.md` §1–§3). The request is prepared as the
  signing page prepares it (its rules, SPEC §5's refusals, the challenge built from its recipe and
  compared with `expect`); the rpId is not checked (Elume is not the signing page). For the
  shapes the page recognises, the transaction, the batch of calls, the message or the typed data
  that the challenge signs is derived and checked by building the challenge again from it; that
  request is then inspected like any other (a `SafeOp` executing calls: the Safe's calls, one
  transaction or an atomic batch; a `SafeTx`, a `SafeMessage` over a message, over typed data or
  over a `SafeTx`, another account's user operation: as in the table of
  `src/lib/signthis/derive.ts`).
- **`airkeys`**: an AirKeys `evm-sign` request (AirKeys `docs/PROTOCOL.md` §10): its typed data
  (`eth_signTypedData_v4` from `from.address`) or message (`personal_sign`) is inspected; the
  digest the phone signs is computed and checked again on the derived request.

Either is the request's **exact bytes**: unpadded base64url (RFC 4648 §5, the alphabet only, the
unused bits zero; as SignThis's `#r=`), or, when the string starts with `{`, its JSON text (its
UTF-8 bytes are the request). At most 1 MiB of request; the body may then be 1.5 MiB. `chain` may
be sent only when the signed data names no chain (a message), or names the same one.

The 200 is the inspect answer (any `fields`) with one more member beside the report:

```jsonc
{
	"report": { … }, // or, with fields: "gist", { overview, layers, brief, gist, accounts }
	"signthis": {
		"requestHash": "0x…", // SHA-256 of the request bytes (SPEC §1)
		"id": "0x…",
		"method": "get",
		"rpId": "getvela.app", // as the request names it, or null; not checked
		"challenge": "0x31c64fbf…", // the challenge built from the recipe: what the passkey signs
		"fingerprint": "31c64fbf", // SPEC §4: 8 hex digits, no 0x
		"fingerprintOf": "challenge", // or "sha256" (a text or packed top step)
		"expect": "0x31c64fbf…",
		"matches": true, // always true in a 200
		"shape": "safe-op", // safe-op | safe-tx | message | typed-data | approval | user-op
		"chain": "100", // the signed chain, decimal, or null
		"account": "0x…", // the account the signature is for
		"multisig": null, // for an approval: the Safe whose transaction is approved
		"request": "{ … }" // the engine request explained, as JSON text
	},
	"meta": { … }
}
```

```jsonc
"airkeys": {
	"id": "safeTokenTransfer",
	"from": { "index": 0, "address": "0x…" },
	"kind": "typed", // or "message"
	"digest": "0x…", // what the phone signs (for a SafeTx: the safeTxHash)
	"fingerprint": "8f3e…", // its first 8 hex digits: what the phone shows
	"safeTxHash": "0x…", // the digest when the typed data is Safe's SafeTx, else null
	"shape": "safe-tx", // safe-tx | typed-data | message
	"chain": "1",
	"request": "{ … }"
}
```

**How a caller checks it.** A wallet that built the request shows Elume's report only when
`signthis.fingerprintOf` is `"challenge"` and `signthis.challenge` equals its own `expect` (then
`expect` starts with `0x` and `fingerprint`), or, for AirKeys, `airkeys.digest` is the digest it
computed. A report is always of the derived request; the block says which bytes it was derived
from. A stored answer (the same derived request by the same account within 24 hours, see
"Prices") carries the block of this call, never a stored one: two SignThis requests that differ
only in `id` or `claims` are the same call.

Refused, `400 invalid_request`, not charged, with `field` and the block as far as it was computed
(`signthis` or `airkeys` in the error body):

| Why                                                                                                    | In the block                                                        |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| not base64url nor JSON text; with `request`, or both `signthis` and `airkeys`                          | (no block)                                                          |
| a request the signing page refuses (`malformed`, `unsupported`, `refused`), or AirKeys's phone refuses | `stopped: { code, reason, detail }` (AirKeys: `{ reason, detail }`) |
| the challenge is not `expect` (the page answers `mismatch`)                                            | `reason: "mismatch"`, `challenge`, `fingerprint`, `expect`          |
| nothing Elume explains: a `text` challenge, a `create`, an opaque hash, calls nobody's                 | `reason: "not_explained"`, `why`, `challenge`, `fingerprint`        |
| the derived request does not build the same challenge (digest) again                                   | `reason: "not_rebuilt"`                                             |
| `chain` other than the one signed                                                                      | `field: "chain"`, `signed`                                          |

The fingerprints are proved against SignThis's own vectors (every vector of `recipes.json`,
`policy.json`, `policy2.json` and `accounts.json`, and SignThis's whole requests
`vectors/vela/*.json` and `vectors/channels.json`) and the digests against AirKeys's
`evm-sign-vectors.json`: `src/lib/server/handed-requests.spec.ts`.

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
		"charged": { "kind": "plan", "points": 1, "left": 299, "frozen": 0 },
		"subrequests": { "http": 7, "rpc": 30, "refused": 0 },
		"explanationError": { "code": "unfaithful", "error": "…" }, // only when explain:true gave none; "retryAfter" (s) with rate_limited
		"stored": { "madeAt": 1795000000000, "block": "26459239" } // only on a repeat: this account's stored response, made at madeAt (Unix ms), its simulation at block
	}
}
```

`charged` is what this call took: `{ kind: "plan" | "pack", points: 1, left,
frozen }` (where the point came from, the points you can still spend, pack
points frozen for want of a plan), or `{ kind: "free", points: 0, reason, left }`
with `reason` `already_counted` (the same request within 24 hours, with
`countedAt`), `nothing_to_add` or `nothing_produced` (`/explain` only: nothing
to add, or nothing passed the checks) or `billing_off` (local
development, `left: null`).

A charge is reserved before the run and settled after it. If settling fails
or the request is cut off, the charge is given back: at once when possible,
otherwise on your next paid request (a reservation left unsettled for 3
minutes is refunded), after which the same `Idempotency-Key` can be retried.

If `explain: true` and there is no explanation, the answer is still 200 with
the report, `explanation: null` and `meta.explanationError` `{ code, error }`;
the call costs its one point as without `explain` (the report was returned),
and the same call again within 24 hours retries the explanation on the stored
report, free. The report is never withheld for the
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
request the core cannot classify, with its `report`: a `Failed` view whose
`msg`, where present, is the detail as a message: a batch of calls that cannot
be read (`title` "This batch of calls cannot be read", one message per rule),
or an object of no shape, whose message names its fields), `401 sign_in`,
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
`{ explanation, evidence, charged }`: 1 point when an explanation is made.
Optional `at` (`"latest"` by default, a block number or a transaction hash):
the state moment the report was asked at, which with the report says which
request this is for the 24-hour rule (the web app sends its inspection's `at`).
Optional `fresh: true`: explain again instead of answering with this
account's stored explanation of the request (1 point when one is made; it
replaces the stored one).

The same request in the same `locale` again within 24 hours is this account's
stored result: `{ explanation, evidence, charged, cached: true, madeAt }`, no
model call, no point, even with no points left. A run that made nothing is
made at most twice per account, request and locale in 24 hours; then the
stored outcome comes back with `exhausted: true` (and `fresh` does not lift it).

**An explanation attests only to the report it was given.** A client can post
any report, including one it made up; the explanation is faithful to that
report's evidence, not proof that the report is what elume would produce for
some request. To explain a request with elume's own report, use
`POST /api/v1/inspect` with `explain: true`.

An explanation whose outcome is `accepted` or `degraded` (a template line)
uses a point; every other outcome does not, and is still recorded with its
cost. `nothing_to_add` is a 200 with `explanation.lines: []` and `charged: {
"kind": "free", "points": 0, "reason": "nothing_to_add", "left": … }`; with
`inspect` and `explain: true` the call's one point is for the report.

| ExplainError      | HTTP                  | Point used |
| ----------------- | --------------------- | ---------- |
| `unfaithful`      | 502 `unfaithful`      | no         |
| `upstream`        | 503 `upstream`        | no         |
| `not_configured`  | 503 `not_configured`  | no         |
| `too_large`       | 413 `too_large`       | no         |
| `invalid_request` | 400 `invalid_request` | no         |

`upstream` also covers an explanation that ran out of time (40 s) and a
request cancelled by its caller: the model calls stop, no point is used.
Every outcome that is not charged gives back exactly what was reserved, once.
The error text of an `/explain` failure ends "; no point was used".

## `GET /api/v1/account`

Bearer: a sub3 session token or a client token. Syncs your pack orders from sub3 first.

```jsonc
{
	"address": "0x…",
	"membership": { "active": true, "tier": "pro", "level": 1, "end": 1797757045 }, // or null
	"points": {
		"left": 398, // what you can spend now: plan points + pack points (while a plan is active)
		"plan": { "left": 299, "used": 1, "quota": 300, "ends": 1797757045 }, // this cycle's; expire at ends (Unix s); or null
		"pack": 99, // pack points held (never expire)
		"frozen": 0 // pack points that need an active plan to be spent
	}, // null with billing off
	"purchase": {
		"subscribe": [
			{ "item": "pro", "title": "Pro", "price": "9.00", "level": 1, "url": "<sub3 checkout>" }
		],
		"packs": [
			{
				"item": "credits",
				"title": "100 credits", // sub3's own name
				"price": "2.00",
				"points": "100",
				"needsPlan": false, // true without an active plan: then url and x402 are null
				"url": "<sub3 checkout or null>",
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
			"id": "sourcify-sources", // stable and unique: names this entry (host and use)
			"host": "sourcify.dev",
			"purpose": "verified contract sources, ABI and proxy resolution (Sourcify's server). Sent: the chain ID and each contract address (GET /server/v2/contract/<chain>/<address>).",
			"sends": "the chain ID and each contract address (GET /server/v2/contract/<chain>/<address>)",
			"side": "both",
			"when": "for each contract the request involves"
		},
		"…"
	], // every host an inspection, an explanation or sign-in can contact (src/lib/hosts.ts), in English
	"prices": {
		"unit": "point",
		"perRequest": 1, // points one request costs: an explanation, or an API call with a report
		"planPoints": 300, // points a plan gives per cycle
		"sameRequestHours": 24, // the same request is charged once per account in this window
		// Dollars per point, computed here (never derive them yourself): in the cheapest active
		// pack, and in the plan (its price ÷ its points, all used). null when sub3's product
		// could not be read in time (then show no price).
		"usd": { "pack": "0.02", "plan": "0.03" },
		"pack": { "item": "credits", "price": "2.00", "points": "100" },
		"subscription": { "item": "pro", "price": "9.00", "period": "month", "points": 300 }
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
sooner. No point is used. With `inspect` and `explain: true` a limit is not
a 429: the report comes back with `meta.explanationError.code: "rate_limited"`
and its `retryAfter`, and the call costs its one point (asking again within 24
hours is free).

A provider failure, a timeout or a cancelled request is ours, not yours: it
counts only toward the 60 attempts an hour, never toward the failure limit.

| Limit                                                                        | Scope                                     | Value                                    |
| ---------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------- |
| Explanation attempts (`explain`, or `inspect` with `explain: true`)          | per user, rolling hour                    | 60                                       |
| Explanations that failed verification (`unfaithful`, `too_large`; no point)  | per user, rolling hour                    | 10                                       |
| Explanations with nothing to add (`nothing_to_add`: no point, not a failure) | per user, rolling hour                    | 30                                       |
| Explanations running at once                                                 | per user                                  | 1 (a lock older than 60 s is taken over) |
| Refused authentications (no token, bad or other-origin token)                | per IP and minute, **per Worker isolate** | 30                                       |
| Client nonces (`POST /api/v1/clients/nonce`)                                 | per IP and minute, **per Worker isolate** | 30                                       |
| Client sign-ins (`POST /api/v1/clients`)                                     | per IP and minute, **per Worker isolate** | 30                                       |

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
evidence item count, charged kind/amount (`plan` | `pack` with 1 point,
`repeat` for a request already counted, `free` with billing off, `none` when
no point went to the explanation), request id) and `ai_calls` (one row
per model call: step, turn, model, provider, generation id, tokens, cost, ms,
ok, error). No report, evidence or explanation text is stored. The row is
written, awaited, before the charge is settled. Without a writable D1 (billing
off, tables not migrated) runs go to an in-memory log of the isolate, and each
run is printed as one `{"event":"ai_run",…}` log line.

## Changes

- 2026-12-14: **published as ELUME-API-001** (`docs/spec/ELUME-API-001/` in the repository: the
  identifier, the frozen `openapi.json`, and a test that holds the server's answers to it). OpenAPI:
  schemas for the answers it described only in words (`Account` for `GET /api/v1/account`,
  `ExplainResponse` for `POST /api/v1/explain`, `ClientRemoved` for
  `DELETE /api/v1/clients/{client_id}`); `overview.signer_delegation_state`, `later_state` and
  `changes_state` corrected to the `{ "kind": … }` objects the server has always sent (the document
  said strings). No answer changed.

- 2026-11-30: **a SignThis or AirKeys request; client credentials.** `POST /api/v1/inspect` takes
  `signthis` (a SignThis request, up to 1 MiB) or `airkeys` (an AirKeys `evm-sign` request)
  instead of `request`, and answers `signthis` / `airkeys` beside the report: the challenge or
  digest Elume computed and its fingerprint ("A SignThis or AirKeys request"). New: client
  credentials, `POST /api/v1/clients/nonce`, `POST /api/v1/clients`, `GET /api/v1/clients`,
  `DELETE /api/v1/clients/{client_id}`; a client token is accepted as Bearer by `/inspect`,
  `/explain` and `/account` ("Client credentials"). OpenAPI: the security scheme `client`, the
  `InspectRequest` fields `signthis` and `airkeys` (no longer `required: ['request']`: exactly one
  of the three). New host: `client-sign-in-rpc`. Database: migration `0010_clients.sql`.
- 2026-11-26 (core round 31): **typed states for empty fields; one meaning of
  `complete`; the S1 class on the card.** New on `overview`:
  `signer_delegation_state`, `later_state`, `changes_state` (see "Read the
  overview"). **Migration:** a client that showed "not delegated" for
  `signer_delegation: null`, "nothing later" for `later: null` or "no change" for
  `changes: []` must now read the state: only `NotDelegated`, `NothingOnThisState`
  / `EndsWithIt` and `Ran` (with `[]`) mean that; `NotRead`, `Undetermined` and
  `NotRun` mean it is not known. `overview.complete` is documented with the one
  meaning the core computes (it never meant "every section finished"; that is
  `meta.complete` for server runs). New on gist items: `cancel` (`{ scheme:
PerOwner | PerOwnerTokenSpender | Unordered, function_name, revoking_leaves_it_usable,
basis }`: how a signed, unsubmitted permit is cancelled: by its nonce, never by
  revoking an allowance); `gist.every_chain` (an EIP-7702 authorization for chain
  ID 0). An order whose proceeds all go to another address has the finding
  "Nothing comes back to the signer" (was "Proceeds go to another address") as the
  card's point, a `Proceeds` slot on its `what` / brief lead (never an
  `Asset.Get` of the signer's), and `counter` with its `party`. The Seaport alert
  "Almost nothing comes back to the offerer" (a fixed 0.001 ETH threshold) is
  replaced by "What comes back to the offerer" (what is paid back, as signed;
  prices not known). New overview id `MayMoveEveryToken` (setApprovalForAll);
  new conditions `SignInNoExpiration`, `SignInDomainNotChecked`,
  `SignInAccountNotSigner`. A far deadline (2100) is its date, never "never".
- 2026-11-26: **grant meanings as messages; the core's English corrected in
  place.** A signature grant's `meaning` now carries `msg` (`GrantHolds`: what the
  grant lets someone do, and what that holds only if, each a nested message), so
  every string field of a report is a message, a value, or a third party's words.
  A selector in a template may now choose by a nested message's id
  (`{until|TimeNeverLargest:…|other:…}`) in the core's English too. Reshaped:
  `NotRunAsSafe` / `AccountNotASafe` take a `check` word (which of the Safe's
  answers the account lacks) instead of a nested predicate (the `NotSafe*` ids
  are gone); `TemplatePermit`'s `deadline` is a time message. English changed in
  place: the name is "Elume" wherever the core says it (titles and statement
  keys included, e.g. "Not a request Elume reads", "Rendered with Elume's ERC-20
  template"); "ETH sent to the account afterwards"; "Part of the proceeds goes to
  another address"; counts agree ("1 signature needed", "about 3 days", "items
  go"); an expiration that is the largest uint48/uint160 reads "expiration: never
  (…)" instead of "until never (…)"; "an unlimited amount (…) of your USDC";
  Permit2 not approved: "until an approval of Permit2 on that token is sent, the
  signature cannot move it"; an EIP-3009 authorization "until it is used or
  cancelled"; a loss-only heuristic no longer names a drainer; a descriptor not
  looked up for its domain says "not looked up", not "none found"; a proxy
  disagreement "gives its proxy kind as …"; a permit template's deadline is a
  time, inclusive.
- 2026-11-23 (later): **more fields as messages; one message per meaning.** New
  `<field>_msg`: `value_msg` / `note_msg` on decoded argument rows (an array's
  count, a value's note), `schema_msg` / `summary_msg` on nested calls and router
  commands, `warning_msg` on descriptor rows (by the formatter's code),
  `meaning_msg` on storage rows, `how_msg` on created contracts, `event_msg` on
  movements, `text_msg` on the gist's `until` / `usable_until`, `text_utc_msg` on
  the brief's `Time` slots and `UsableUntil` conditions, `why_msg` on
  `standing: NotYetEffective` and profiles' `NotAsked`, `asset_msg` on groups'
  `subject: Token`, `path_msg` on registry descriptors (views and the described
  call), `intent_msg` on token renderings, `skipped_msg` on `signature.chain`,
  `rpc_msg` on mined transactions, and `method_msg` ("not stated"). A slot value
  `{ kind: "Flag", on }`. Ids merged or split so that each is one meaning: the
  account's possessive and an allowance's bound are now slots of `MaySpend`,
  `BecomesOperator`, `MayMoveThroughPermit2` (and of the permit sentences:
  `senders`), an authorization's chain scope is part of its id
  (`AuthorizationDelegateOnEvery|Chain|Unstated`, `AuthorizationClearOn…`), and
  plural pairs are one id with a count (`AmountInTokenUnits`, `ArgArrayItems`,
  `BatchChangesSafe`, `UnshownArgumentsIn…`). English changed in three
  sentences: an upgradeable proxy "stores the address of the code that runs (its
  implementation)", "No auditor is set in your settings…", and a parameter-order
  note no longer judges the app; "1 raw unit" in grant rows.

- 2026-11-23: **titles and more fields as messages.** Titles that hold a value
  (`Gives 3`, `Call 2: 0x… on chain 1`, `Token 0x…`) carry `label_msg` /
  `title_msg` with typed slots, as static titles already did; new `title_msg`
  on `contracts[]`, `readable[]`, `signature.grants[]` and layer groups'
  `subject` (`{ kind: "Call", title, title_msg }`), `label_msg` on `views[]`,
  descriptor rows (the descriptor's label, quoted) and profile rows;
  `sentence_msg` on state positions and `views[].abi`; `scope_msg`;
  `summary_msg` on list answers, `note_msg` / `licence_msg` on lists;
  `why_msg` on cards' `source: NotChecked` and `views[].descriptor:
NoDescriptor`; `covers_msg` / `why_msg` on digest gaps; typed details
  `PastDeadline.label_msg`, `NoCodeAt.role_msg`, `AllowanceAtBlock.spender_msg`,
  `RegistryUnread.reason_msg`. All additive; every English field is unchanged.

- 2026-11-22: **allowances and debt in a run.** `simulation` carries
  `allowance_uses`, `allowances_left` and `debt_tokens`, and batch rows carry
  the call they came from (`movements[].call`, `approval_events[].call`,
  `control_events[].call`, `storage[].call`, `observed[].calls`; overview
  `changes[].calls` and `changes[].debt`). All additive: absent fields read as
  empty.

- 2026-11-22: **a transaction by its hash.** `request` may be a mined
  transaction's hash (with `chain`) or an explorer link; new `moment`
  (`before` | `now`); the report carries `mined` and `perspective`, and the
  request envelope a typed `signer`. New answers: `404 not_found` and
  `422 not_a_request` (a `Transaction` view).

- 2026-11-22: **a repeat is the stored result; `fresh: true` pays for a new run.**
  The same call by the same account within 24 hours is answered from the
  result stored when it was made (`/inspect`: `meta.stored: { madeAt, block }`;
  `/explain`: `cached: true, madeAt`), with no engine run and no model call;
  before, it ran again free. `fresh: true` (new on both) works it out again for
  1 point. On `/explain`, runs that make nothing are made at most twice per
  account, request and locale a day (`exhausted: true` after that). A reused
  `Idempotency-Key` with the same body now gets the stored response (200)
  rather than a 409.

- 2026-11-22: **one unit, one rule.** Prices are in points: one request = 1
  point (an explanation made on `/explain`; an `inspect` call that returns a
  report, with or without `explain`). The same request is counted once per
  account and 24 hours (`charged.reason: "already_counted"`). A plan gives 300
  points a cycle (expiring with it), spent first; point packs top up a plan and
  are spendable only while one is active (`frozen` otherwise). Replaced:
  `prices.inspect`, `prices.explain`, `prices.inspectExplain` and
  `prices.usd.{inspect,explain,inspectExplain}` by `prices.perRequest`,
  `prices.planPoints`, `prices.sameRequestHours` and `prices.usd.{pack,plan}`
  (dollars per point); `subscription.allowance` by `subscription.points`;
  `pack.credits` by `pack.points`; in `charged`, `amount`, `credits`,
  `allowance`, `remaining`, `allowanceRemaining` and the kinds `allowance`,
  `credits`, `mixed` by `points`, `left`, `frozen` and the kinds `plan`, `pack`,
  `free` (with `reason`); in `/api/v1/account`, `allowance` and `credits` by
  `points { left, plan, pack, frozen }`, and packs carry `points` and
  `needsPlan`; the 402 carries `reason` (`no_points` | `no_plan`), `left` and
  `frozen` instead of `credits`, and offers packs only with an active plan.
  `/api/v1/explain` takes an optional `at`. Database: migration
  `0008_points.sql`.

- 2026-11-22: a batch of calls (EIP-5792) is read without its envelope too
  (`wallet_sendCalls`'s params object, alone or in its one-item array, and the
  older version 1.0 shape with the chain on each call). `overview.calls` and
  the `Batch` overview id are new. A request that cannot be classified now
  carries `ClassifyError::UnknownObject { keys }` (the object's fields) and
  `ClassifyError::InvalidBatch { rule }` (one rule per way a batch is
  malformed), and the `Failed` view a `msg`. A run that enters an account
  whose code is one byte (a chain's built-in, off Ethereum) is inconclusive
  (`CallResult::Inconclusive { reason, builtin }`), never a failure.

## Running it

### Local development

Secrets go in `.env` (or `.dev.vars`; when `.dev.vars` exists wrangler reads it
**instead of** `.env`). See `.dev.vars.example`.

- Without sub3: `ELUME_BILLING=off npx vite dev` (or `ELUME_BILLING=off` in `.env`).
- With the sub3 sandbox: `SUB3_SITE=https://sub3.dev/sandbox`,
  `SUB3_PRODUCT=elume/app`, `APP_ORIGIN=<the exact origin in the address bar>`,
  and `npx wrangler d1 migrations apply DB --local` (again after each new
  migration, e.g. `0008_points.sql`, `0010_clients.sql`). A sub3 token is bound
  to one exact origin: `http://localhost:5198` and `http://[::1]:5199` are
  different origins, each needs its own `APP_ORIGIN` (and its own sign-in).

### sub3 product

`scripts/sub3/setup.mjs` creates the handle `elume`, the product `elume/app`,
tier `pro` (level 1, $9/month: 300 points a cycle) and pack `credits` ($2 for
100 points; sub3's item is still named "100 credits") with sub3's own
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
