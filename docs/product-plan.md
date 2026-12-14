# Elume product plan: one engine, three audiences

Branch `feat/product`. This file is the contract between the parts being built
in parallel. If you must deviate from a contract, change this file in the same
edit and say so in your final report.

## The rule everything obeys

Elume explains; it never gives a safety verdict. Performance may degrade,
conclusions may not: a weaker run (server instead of browser, no compiler, a
deadline hit, an AI paraphrase) is always labelled as weaker and never shown
with more certainty than its evidence. "Undetermined" is never rendered as
"none". This applies to the API, the AI text and the UI equally.

## Audiences

| Who                                         | How                                                                                                 | Where it runs                                | Price                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------ |
| A person                                    | the web app (`/`, `/inspect`)                                                                       | their own browser (wasm core + revm)         | free, no login                             |
| A person wanting plain-language explanation | "Explain" in the web app                                                                            | report from their browser, LLM on our server | sub3 login + a plan: 1 point a request     |
| An agent                                    | `POST /api/v1/inspect`                                                                              | our Worker (same wasm core)                  | 1 point a call; a plan, topped up by packs |
| Another app (wallet, dapp)                  | the same HTTP API from its backend; or `/embed` in an iframe (runs in the end user's browser, free) | Worker / user's browser                      | as above / free                            |

## Parts and owners (disjoint files)

- **Engine + API + billing** (`src/lib/server/**` except `src/lib/server/ai/**`,
  `src/routes/api/v1/**`, `src/routes/llms.txt/**`, `src/routes/.well-known/**`,
  `migrations/**`, `wrangler.jsonc`, `.dev.vars.example`, `docs/api.md`).
- **AI explanation** (`src/lib/explain/**`, `src/lib/server/ai/**`).
- **Web UI** (`src/routes/+layout.svelte`, `src/routes/+page.svelte`,
  `src/routes/inspect/**`, `src/routes/embed/**`, `src/routes/docs/**`,
  `src/routes/account/**`, `src/lib/components/**`, `src/lib/ui/**`,
  `src/lib/account/**`, `src/app.css`/`src/app.html`, `static/**`).
- **SignThis requests** (`src/lib/signthis/**`, `src/lib/vendor/signthis/**`): a
  SignThis signing request (signthis.dev) read, its challenge built and its engine
  request derived; the hooks it needs in others' files are listed, line by line, in
  "SignThis requests" at the end of this file.
- Nobody edits `rust/**` or `src/lib/core/**` (generated types and the shell)
  without writing it down here first.
  - Engine + API (2026-11-20, second review, at the coordinator's request):
    `src/lib/core/batch.ts` — an endpoint is marked as taking batches only
    after an answer matched at least one id, and calls a batch answer left out
    are asked again singly, once.
  - Engine + API (2026-11-21, server round): `src/lib/core/timeouts.ts` — GoPlus's
    address security gets the address profiles' 5 s wait (an enrichment must not
    hold up the report).

## Contract 1: evidence items and the explanation (`src/lib/explain/`)

Pure TypeScript, no server imports, usable in browser and Worker.

```ts
// src/lib/explain/types.ts
export type BasisKind = 'Verified' | 'Rpc' | 'Claim' | 'Simulated' | 'Inference' | 'Inconclusive';
export type EvidenceGroup =
	| 'request'
	| 'risk'
	| 'effect'
	| 'inference'
	| 'signature'
	| 'simulation'
	| 'contract'
	| 'readable'
	| 'app-data'
	| 'undetermined'
	| 'limit';
export interface EvidenceItem {
	id: string; // "E1", "E2", … stable for one report, in report order
	group: EvidenceGroup;
	section: string; // human title of where it sits, e.g. "Simulation", a contract's title
	label: string; // fact label or finding title ("Card: …" for a card's facts)
	text: string; // fact value or finding detail
	basis: BasisKind;
	basisDetail: string; // how / rpc / source / on / reason; '' for Inference
}
export interface Statement {
	text: string; // full addresses in the text (the UI shortens visually)
	cites: string[]; // evidence ids
	basis: BasisKind; // weakest basis among cites, computed by code
	template?: true; // rendered by code from the gist / the request kind, not by a model
}
// Shown under the ticket (the gist): what it means, not what it shows again.
export interface Explanation {
	locale: string; // 'en' | 'zh'
	lines: Statement[]; // 1–3 short lines: what this is and when it takes effect;
	// what the other side can do with it, until when; the one
	// thing most specific to this request
	more: { risks: number; unknowns: number }; // set by code: risk items, and undetermined/limit
	// items (the scope aside), that the lines do not convey
	verified: true; // every line passed the strict review and the verifier, or is a template
	degraded: boolean; // the only line is a template: no model line passed
	turns: number; // writer turns (1 or 2)
	model: string; // "openrouter/<model that wrote it>"
}
export type ReportJson = Plain<ResultView>; // ViewModel.result as plain JSON
export type ExplainErrorCode =
	'not_configured' | 'upstream' | 'unfaithful' | 'too_large' | 'invalid_request';
export class ExplainError extends Error {
	code: ExplainErrorCode;
	usage?: AiUsage;
} // usage whenever a model was called
// Cost accounting: every model call, failed and verifier calls included, as the provider reported it.
export interface AiCall {
	step: 'writer' | 'verifier';
	turn: number;
	model: string;
	provider: string;
	generationId: string | null;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	costUsd: number | null /* null = not reported, never estimated */;
	ms: number;
	ok: boolean;
	error: string | null;
}
export interface AiUsage {
	calls: AiCall[];
	turns: number;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	costUsd: number | null; // sum of reported costs; null if none reported
	unpricedCalls: number; // calls with costUsd null (left out of costUsd)
	ms: number;
	outcome: 'accepted' | 'degraded' | 'nothing_to_add' | 'unfaithful' | 'upstream' | 'too_large';
}
// src/lib/explain/locales.ts — everything language-specific; the UI builds its language list from it
export const EXPLAIN_LOCALES: { en: ExplainLocale; zh: ExplainLocale }; // name, nativeName, tags,
// verdicts, numberWords, reporting, completeness, simulated, hedged, jargon (term → plain),
// glossMarkers, sentence (target length), provenance, gist (templates), example
export type ExplainLocaleCode = 'en' | 'zh';
export function isExplainLocale(code: string): code is ExplainLocaleCode;
export function explainLocaleOf(tag: string): ExplainLocaleCode | null; // "en-US" → "en", "zh-Hans" → "zh"
// src/lib/explain/generic.ts — caveats true of nearly every request (locale-independent)
export const GENERIC_LABELS: (string | RegExp)[];
export function isGeneric(item: EvidenceItem): boolean;
// src/lib/explain/evidence.ts  (Report.method included; Report.gist read, never emitted as evidence;
//   ContractSection.card and Report.accounts emitted as "Card: …" items, one per fact with its own
//   basis, nothing for what was not read; unknown extra fields ignored)
export function evidenceOf(view: InspectView | ReportJson | { result: ReportJson }): EvidenceItem[];
export function gistOf(
	view,
	items?
): { points: GistPoint[]; gaps: GistGap[]; pending: GistGap[]; refining: GistGap[] };
// each point with `cites` (the evidence ids of the statement it restates: a swap's
// leaving row and `counterCites` its arriving row, the signer's own rows only; a
// grant's rows of its own asset), the `identity {name, kind, basis}` of its parties
// and assets, `counterMin` / `counterQuoted` {name, amount, unitAssumed, basis,
// cites}, `notes` {title, about: 'item' | 'contract', cites}, `count` and `members`
// for grouped items; each gap with the item stating it (`cites`)
export function isClassified(view): boolean;
export const WEAKNESS: BasisKind[]; // strongest → weakest
// src/lib/explain/validate.ts
export function review(
	raw: unknown,
	items: EvidenceItem[],
	locale?: ExplainLocaleCode,
	context?: ReviewContext // from the gist (prompt.ts reviewContextOf); a list = the ticket
): {
	violations: Violation[];
	accepted: { lines: Statement[] } | null;
	statements: { lines: Statement[] } | null;
};
export interface ReviewContext {
	ticket?: string[]; // amounts the ticket shows
	assumed?: string[]; // amounts in a unit the report only assumes (a decoded call's bound)
	simulated?: string[]; // amounts as a test run gave them
	action?: string; // the primary gist item's kind: line 1 names its action
	addresses?: string[]; // the gist's parties and tokens: any other address is a hop
	notes?: string[]; // evidence ids of the main item's notes about its amounts
}
export function examineStatement(
	raw,
	items,
	locale?,
	index?,
	context?
): { statement: Statement; violations: Violation[] };
export function mend(raw: unknown, items: EvidenceItem[], gist?: { names; addresses }): unknown;
// src/lib/explain/amounts.ts — approximations and comparisons, parsed (no model)
```

Faithfulness rules (per line; the model cannot override them):

- cites ≥1 id and at most 8, only ids that exist;
- `basis` is computed here as the weakest basis among its cites; a line resting
  on a test run (weakest Simulated) must say so ("in a test run", "模拟显示");
- no verdict, reassurance, alarm, characterisation or advice wording, matched
  after NFKC, accent stripping and Cyrillic/Greek look-alike folding, with the
  patterns of every registered locale; "Safe" counts as the wallet's name only
  when a cited item names it (and never in "Safe to…", "is Safe."); no claim or
  implication of completeness ("nothing else", "no other risks", "没有其他问题");
- every address in full (`0x1234…abcd` is refused), every 0x value, long hex and
  every number (any size, decimals, percentages) must occur in the section,
  label, text or basis detail of a cited item (digits inside a name, "AugustusV6",
  are the name's); digits outside 0-9 are refused; numbers in words only if a
  cited item uses the same words;
- "about" / "约" (and "左右") only before a value that is a cited value cut short
  (≥ 3 significant digits, never rounded up: "约 183" of 183.366931, never
  "244.34" of 244.336477) or a cited amount from a test run; such a cut counts as
  cited;
- a comparison ("less than", "低于", "高于", "不到"…) only between two amounts the
  cited items state in the same unit, the one it is said of written in the line;
  both are parsed and the relation must hold; "far" / "远" only at ≥ 10×;
- an amount whose unit the report only assumes keeps that said ("if in USDC
  units", "若以 USDC 计");
- every number with a token symbol is bound to an amount a cited item states for
  that token in that unit (or a marked truncation of one), in the direction the
  item gives it (a balance's sign: what leaves is never what comes back); a raw
  value only as "raw units" / "原始单位", never with a symbol; no magnitude
  words or suffixes (k, M, bn, 万, 亿, thousand…); "up to" / "at least" kept where
  the item has the bound; "unlimited" / "无限", "no expiry" / "没有到期时间" and
  "all" / "全部" only where a cited item says so; "forever", "永久", "until never"
  refused (`amounts.ts amountProblems`);
- token symbols only if a cited item contains them; names of parties only as a
  cited item or the gist's identity gives them, a self-declared or source name
  never as fact (the verifier sees the identities);
- the personal_sign message (requester-written text) only as what it says.

`mend` runs first and changes no sentence: a symbol, or a name or address of the
gist's parties, that the line uses gets the strongest non-quoted item holding it
added to its cites (a test run's only if the line says it is one), and of more
than 3 lines the first two and the first later one citing a risk are kept.

Plain-language rules (style: `review` rejects): 1–3 lines; each one sentence of
about 22 words (en) / 40 CJK characters plus other words (zh), 15% over allowed;
no amount the ticket already shows (`ticket`); the first line without function
signature or selector; ≤ 2 addresses per line (3 when one cited item names all
three); no raw integer of ≥ 20 digits; jargon only explained; no technical
provenance (compiler, commit, source file, decoding, byte counts, gas, block
numbers, ABI/source channel) unless a cited item is a risk or an unknown; no line
citing a generic caveat (`generic.ts`); no evidence ids in the text; if the report
has non-generic risk items, at least one is cited (or a note of the main item
about its amounts); the first line names the primary gist item's action with a
word of the locale's list for its kind (`actions`: 兑换 / swap, 授权 / permission,
挂单 / order, 委托 / delegate, 登录 / sign-in, 签 / sign…): "signed and sent" is
never the point; no address that is not one of the gist's parties or tokens (a
hop inside the run), unless a cited risk names it; with a gist: two or three
lines, decimals cut to ≤ 6 significant digits unless the ticket shows them, a
swap's test-run return said (cut short is fine), a group's count said (the
gist's counts count as stated), "no expiry" rather than only "until you
revoke it" when the main item never expires. Line 1 also: says first when the main item's
`standing` is Expired / NonceUsed / NotYetEffective (or an EIP-7702 authorization
the network skips); names the other side of a permission, a payment or a
delegate (name or full address); carries no "test run / 模拟" qualifier before
what the request is when the request's own data states it (only before what
the run gave). No meta phrases ("报告指出", "the report says"). The last line is
only for what is specific to the request: a line resting only on a token's or
the account's own wallet contract being a proxy, an unknown log, or "it is sent
to the network" is refused, and such items are left out of the writer's
evidence and of what the lines must tell. Several items of the main kind:
say how many. A swap's bound is told its ratio class ("far below", ≥ 10×).

```ts
// src/lib/server/ai/index.ts   (server only)
export interface AiEnv {
	openrouter_key?: string;
	ELUME_AI_MODEL?: string; // default deepseek/deepseek-v4.1-flash
	ELUME_AI_VERIFIER_MODEL?: string;
} // default anthropic/claude-haiku-5.5 (another model family)
export function explain(
	view: InspectView | ReportJson,
	locale: string,
	env: AiEnv,
	fetcher?: typeof fetch
): Promise<{ explanation: Explanation; usage: AiUsage }>;
// locale: a tag `explainLocaleOf` resolves (en, zh); anything else → ExplainError('invalid_request')
// view: also a showcase snapshot's `report` as is (`explain(snapshot.report, locale, env)`)
```

`explain` runs a bounded agent loop (`agent.ts`) over OpenRouter's chat
completions (plain fetch, no identifying headers, strict JSON schema output,
reasoning off, routed to the lowest-latency endpoint, usage accounting on):

- The writer gets only what the lines need: the gist as the skeleton (each point
  in the locale's fixed sentence, its evidence ids, both legs of a swap with
  `simulated`, the contract it goes `via`, `leastAccepted` / `quoted` with
  `unitAssumed`, `count` for grouped items, its `notes` resolved to evidence,
  `requestSays` (the request's own value, decoded function, descriptor intent),
  the items naming each token symbol, the names the core gives its parties and
  tokens with the items stating them), the gist's gaps with their items, the
  items all of these rest on, the cards of the addresses it names, card facts
  worth knowing anywhere (no code, no source, switchable code), the request's
  risks and unknowns, its kind and whether it is broadcast, and the amounts the
  ticket shows; then example lines (`patterns`) only for the kinds the gist has
  (Swap with or without bounds, grouped items, Control, Hook). Line 3 priority:
  the main item's notes about its amounts, then a gap that changes what happens
  (the EntryPoint refusing it), then other risks, then notes about a contract.
  Generic caveats are left out. Over ~60k tokens: `too_large`, before any call.
  One call, at most 400 output tokens.
- The lines that pass their own strict checks go to the verifier in ONE batched
  call (fresh context: each line with only its own cited items; entailment, and
  which items it conveys); anything the batch leaves unanswered is asked line by
  line. Verdicts are cached. Accepted when there are zero violations and every
  line is entailed.
- Otherwise, if at least 4.5 s of the 11 s deadline is left, one revision with every
  problem; then the lines that passed are kept and the rest dropped (outcome
  `accepted`); the first kept line naming the main action goes first, and if none
  does, the gist's sentence for it leads (`template`, said as a test run's where it
  rests on one); a group's count no kept line gives is added as the gist's own
  sentence when there is room. Templates (`templates.ts`) render every flag of
  their point (whose account, a Safe's, a hook's "if the order is filled", an
  increase, raw units, bounds, a test run, a group with its total, an unnamed
  party, a DELEGATECALL, what control changes) or refuse the point (no template
  line) when one cannot be said. Templates cut amounts the same way the writer
  may (≤ 6 significant digits, "about"/"约" only for a test run's; a long amount
  the ticket shows reads "this ETH"), name a party by the name its identity
  allows (a known protocol's as is, a source's name attributed, else the
  address), say what the request is before what the run showed, a `standing`
  first, `through` as a clause, a delegate named at a contract. When no kept line
  leads correctly (action, other side, standing, qualifier), the gist's
  sentence leads. Round 10: a Seaport order with `Gist.order` leads as "N items of
  M collections for X in total"; three or more permissions to one party (an
  EIP-7702 batch) as one sentence with the count; `scope` names where a delegate
  applies; NotYetEffective's `reason` has a fixed phrase per locale; dates drop
  the bracketed unix number; an expired grant reads "it would give…", and a kept
  line restating the same grant is dropped. The writer also gets `Gist.order`,
  `scope` and `amount_max`.
- Entities (`entities.ts`): the writer gets the request's entities as a fixed
  table built from the gist (`{{signer}}`, `{{account}}`, `{{party}}`, `{{asset}}`,
  `{{counter_asset}}`, `{{scope}}`, `{{through}}`, `{{hook_target_N}}`, `{{called}}`;
  later points numbered `_2`…), each with its roles, kind and display form, and
  writes them ONLY as tokens; code substitutes the display (a known protocol's
  name, a source name attributed, a token's symbol, else the full address). A
  raw address, a contract or protocol name as text, an unknown token, a
  `{{X.name}}` without its own `{{X}}` beside it, "this contract" with no token,
  or a token in a role its predicate does not allow (called on, paid to, allowed
  to spend, holds the permission, sold, gone through, settles, runs as, its code
  decides) is refused before substitution (`entityProblems`). The verifier gets
  the tokenised line and the table and answers `rolesOk` per statement; false is
  never entailed. The main item is what the request does for the signer (a
  revoke, a payment, a grant) before a Safe's Execute or a Control; a control
  change beside it no kept line tells is added as the gist's sentence.
- Under `Report.brief` (`briefOf`; the Simple view shows its sentence and watch lines
  right above the lines): the writer gets the brief's shown lines as the UI renders
  them (`server/ai/brief.ts`: lead, also, the first 3 non-generic watch lines, their
  captions, `when`, role notes; addresses as entity tokens) as what the screen
  already says, and writes only what it cannot: what kind of thing this is in
  everyday terms, how the pieces relate, what the one request-specific watch item
  means in practice. 1–3 lines; one is fine; `{"lines": []}` is an answer. The
  lines must agree with the brief, checked by code (`brief_contradicted`): under a
  lead whose effect never happens (Reverts, Refused, SkippedAuthorization, Expired,
  NonceUsed, NotYetEffective, or When Never other than a message) no effect or
  success word without a hedge ("would", "本会") and no "until X uses it"; under
  SignRawHash effects only as "may"; an Asset slot owned by another account (a
  Safe) never "your S"; when the brief's When is not OnInclusion, no "at once"; a
  count of orders, items, collections, recipients or calls is one of the brief's
  `Count` slots; under several orders (OrderMany, or two Order lines) never "one
  order" / "not a separate sale for each". A line whose entity tokens (token
  contracts aside) are exactly a lead/also line's, with that line's action word,
  citing only the gist's action items, is a restatement: left out before the
  verifier.
  Conditions (the card's and the lines'): OnlyWithZoneApproval ⇒ no "anyone/任何人"
  without the zone; AssetsBelongTo ⇒ no "your tokens/你的资产"; OnlyOnceExecuted ⇒
  no "as soon as you sign/签名即"; InThisSimulation ⇒ a brief amount carries "in a
  test run/模拟"; NotOnThisState (card or lead) ⇒ as Expired, no live effect;
  NoCodeAtThisBlock ⇒ never "ordinary account/EOA/普通账户". Every condition, known
  or not, is shown to the verifier as "Kind: text" (`briefConditions`); a kind the
  reader does not know is kept by name and only the verifier holds lines to it.
- Models: `DEFAULT_WRITER_MODEL` and `DEFAULT_VERIFIER_MODEL` (server/ai/index.ts),
  and `aiModels(env)`: what `explain` actually runs with.
- Source code (`server/ai/source/`, owner's call 21 Nov: understanding before cost). For
  each contract the report says was called (the implementation behind a proxy; at most 3;
  only addresses the report names), the server fetches the verified sources from the
  channel the report names (Sourcify v2's contract endpoint with the fields
  sources, abi and compilation, or Blockscout v2): it sends the chain id and the address,
  nothing else; one 8 s deadline, 8 MB cap; a failure is an item saying why. A brace-
  matching scanner (no compiler) slices what the call runs: the called function whole
  with its NatSpec (the overload by parameter types), its modifiers, its callees to depth
  3 (contract, bases, libraries via `using`, `Base.f`), the errors/events/state/structs it
  names (declarations), and every site raising the run's custom error (selector matched
  by keccak-256 against the ABI) or revert string; ≤ 20k tokens per contract, the called
  function always kept, what was cut or not resolved stated as an Inconclusive item. Each
  piece is an evidence item `S1…` (group `source`, basis Inference, basisDetail "a
  reading of source code as Sourcify serves it, not reproduced here"); a line citing one
  carries `Statement.source` (whose source, its standing).
- The writer's evidence is graded: `[FACT]` (Verified, Rpc "not proven"), `[SIMULATION]`
  ("conditional on that state, not a promise"), `[DECLARATION]` (Claim: whose word),
  `[INTERPRETATION]`, `[SOURCE]` (numbered lines), `[NOT KNOWN]`, `[READING]`, and the
  brief as what the screen already shows. A line citing source lines says it reads the
  source (`source_unmarked`), names only identifiers the cited items contain
  (`source_unfounded`); "the source shows" without S-cites is `source_uncited`; an
  observed result needs a `[SIMULATION]` item and its marker; an English line with
  Chinese in it is `locale_mixed`. The verifier sees each cited item with its grade and
  holds source statements to the cited lines (no reading beyond the code).
- Reading: per (chain, address, match id, signature) a request-independent reading of
  the called function (2–4 sentences, cited by line range) is written once by the reader
  model (`DEFAULT_READER_MODEL` = Claude Sonnet 5.5, `ELUME_AI_READER_MODEL`), checked by
  code (cites, identifiers) and the verifier, kept in a `SourceStore` (in-memory LRU now;
  the interface is for D1), and given to later requests as `[READING]`, mapped to their
  own S-ids. Every reader and verifier call is in `usage` (step `reader`).
- Overview (Contract 6): with `Report.overview`, "already shown" is its three answers
  (`what`, `now`, `later`, each with its grade), rendered by the shared `#lib/brief`
  templates where they have words for the id and otherwise worded from the id here (said
  so to the writer). The review holds the lines to them as to the brief: a failing `now`
  (Reverts, Refused, Skipped, Expired, NonceUsed, NotYetEffective, DomainMismatch) or
  `NotOnThisState` ⇒ no live effect; `OffChainSignature` / `WhenExecuted` ⇒ no "at once";
  whose assets, counts and conditions as above. A likelihood that follows from a decoded
  revert and the source line raising it ("this request was probably sent before") may be
  said as one (Interpretation), citing the source and the simulation outcome.
- Each line's `citedIn`: every cite with its layer (the layer row whose key matches the
  item, with that key; else the layer its basis says; a source range is Interpretation).
- Skip: no model call, no source fetch (`nothing_to_add`, zero calls, zero cost,
  `Explanation.skipped` says why) when the overview says it all: `overview.complete`, or
  a plain send that succeeds or a sign-in, with no `later`, no point, no notable row, no
  request-specific unknown, no non-generic risk, and no contract on the other side.
- The card is right above the lines: a line whose every claim (names, numbers,
  identifiers, the concepts it asserts, its remaining words) is already on the card
  (`repeats_card`) or in another line (`repeats_line`) is dropped quietly; 1–3 lines is a
  ceiling. Never a line: what this view or explanation does not show (`meta_display`), a
  guess between possibilities (`speculation`), a limit of every simulation
  (`universal_limit`), a digest or signing hash (`digest_cited`), a signed message's nonce.
  Under a grant, "anyone can spend/move" contradicts the card's spender; with a signature
  deadline on the card, "no expiry" only beside it.
- Party context: profile rows (age, deployer, transactions, first transaction, GoPlus) and
  list facts (each hit as its list's statement; a block-list hit is a risk item; "on none
  of the lists looked up") are `Card: …` items with their own basis; the writer may give
  one as its source's statement, never as a verdict.
- Skip, owned here: `overview.complete` skips unless `what` is a call without a reading
  (CallFunction, CallUnknown, CallAs, Unclear), hands power over (RunCodeAs,
  DelegateAccount, HandControl) or `now` fails (Reverts, Refused).
- Readability and the point (21 Nov): no raw provider field names or values
  (`raw_value`); a provider's or list's answer (GoPlus, block lists) is not necessarily as
  of the inspected state and never makes a line by itself (`provider_alone`); when the run
  changes control (an implementation, owners, a guard), a line says so (`point_unsaid`);
  counts agree with the card's Count slots (also "42 consideration items"); Seaport words
  (consideration, offer items) need a gloss; "{{x}}'s" is refused where {{x}} reads as a
  phrase (`possessive_phrase`). The verifier's `adds` fails closed under a card. Lines are
  ordered: what the request does with the user's assets or control, then why it fails or
  what is unusual. A function the source does not define is said as what was read (a
  fallback that hands it on by delegatecall is shown). With a verified reading, the writer
  sees only the function, its modifiers and revert sites of that source.
- Afternoon round (21 Nov): an answer given after the inspected block (a layer row's
  `answered_after_block`: provider, list and explorer statements) is marked "today's" for
  the writer and may only be used with that qualifier (`hindsight_unqualified`), never as
  the main claim; an age is said in the core's unit (`age_unit`); absence from an ABI or a
  source is not a line (`absence_trivia`); a clause said in two lines is a repeat
  (`repeats_clause`); the card text compared against includes `RunChangesControl`,
  `RunGrants` with their slots, the point under each answer, and "no balance changes" when
  the flow is empty. For a call the core has no reading for (CallFunction, CallUnknown) with
  its source read, line 1 is "what it does with the user's assets, per source": asked for
  first and required by the review (`function_unsaid`), dropped only if the source does not
  say. A case with `nothing_to_add` is a success.
- Novelty by cites: under an overview, a line whose cites are all among the statements
  the card's answers (and their points) rest on (`cardItemIds`) restates the card and is
  dropped before the verifier; a line citing more survives only if the verifier counts one
  of those other items among what it conveys (`reflects`), so a padding cite does not pass.
- One set of claims per request (evening, 21 Nov): the loop writes and verifies the lines
  once, in English with role tokens; `render.ts` renders the accepted lines into another
  locale in one call (writer model), checked by code: the same tokens, numbers and names,
  no added name or clause, the grade and hedge words kept ("would" → 本会, "probably" →
  很可能, test run → 模拟, source → 源码, today → 现在), and the locale's readability and
  card rules; a line whose rendering fails is its canonical English line, marked
  `fallback`. The claims are cached in the caller's `SourceStore` by a hash of what they
  depend on (`CLAIMS_VERSION`, the models, every evidence item incl. source ranges, the
  card's text, the hindsight marks, `cardItems`), the rendering by the same key and locale;
  a repeat returns the same lines with no model call, `AiUsage.cache` = `{claims, rendering}`.
  Without a store nothing is cached. Under a card, the verifier also names `newClaim`; a
  line whose novelty rests only on source ranges is dropped when it names none.
- No line is about what a view, description, screen, rendering or explanation shows or
  omits; items saying so are never given to the writer.
- Topics (deterministic, from the evidence; `topics.ts`): T1, a call the core has no
  reading for (CallFunction, CallUnknown, CallAs) with its source read: what it does with
  the user's assets or control, per source; T2, a run that reverts (Reverts, Refused) whose
  raising site is in the slice: which condition raises the error and what that implies (a
  likelihood where inferred), citing the site and the outcome; T3, control or a grant to a
  contract whose source was read: what its code can then do, where its source says. The
  writer fills each with at most one line (`{topic, text, cites}`, temperature 0) or leaves
  it empty ("not supported by the source"); a line on anything else is dropped; order T1,
  T2, T3. No topic: no model is asked (`nothing_to_add`). `AiUsage.topics` records each
  topic, filled or not, with the reason. `CLAIMS_VERSION` = claims-v9-whose-assets (T3 says whose assets move when the code runs as the account; T1 also for descriptor-titled calls and through a fallback's extension, T3 from the named party's source, T4 typed data, the verifier's cardConflict; renderings: zh glossary, one re-render with the reason before an English fallback; T1 never names internal functions).
- Round 21 (one set per report, structurally): the claims are made once per report and
  every locale renders that set. Without a caller's store the isolate keeps one (bounded
  memory), and a report whose claims are being made is awaited, never made again, so one
  invocation cannot produce two sets for one report (en and zh, cold or concurrent). A
  rendering is checked against the locale's readability and card rules only (verdict,
  completeness, meta, speculation, raw values, grade and hedge marks, jargon): rules about
  claims were applied to the canonical line. Quoted contract text and code identifiers
  pass through verbatim; the same numbers, each at least once.
- T1 also for `what = Unclear` when the called contract's source was read. It carries the
  card's simulated changes (`overview.changes`): a token symbol or amount in T1 that is not
  among them is `topic_contradicts`.
- T2 for a string revert reason quotes it verbatim, in double quotes (`topic_quote`), and
  says which check or call in the source raises it; an implication ("probably claimed
  before", "probably sent before") only where the condition is about the request's own data
  (an amount already claimed for this account, a nonce already used). A raising site that is
  the called function itself is labelled so ("function claim (the called function); reverts
  with NothingToClaim"); the error's declaration is "the error … (declared)", never a site. A comparison with a code identifier in a cited source item ("below
  minReturn") is the contract's condition, not an amount comparison (`amounts.ts`). A
  generic wrapper's message (SafeERC20 "low-level call failed") has no condition beyond the
  message: no line.
- Argument names (the card's decoded arguments and the called function's parameters in its
  source, those that read as code: `onBehalfOf`, `minReturn`) never explain: the line says
  whose account or what it is in words, the name only after it in backticks as a reference
  (`topic_argname`). Renderings keep a backticked reference verbatim; the UI shows
  backticked spans in mono. zh addresses the reader as 你, never 您.
- T1 and a token the user may not recognise: a change to the signer's balance in an asset
  the request does not name (not an argument, not the called contract or a card party, not
  the native coin: a debt or receipt token the protocol mints or burns) is named as the card
  shows it, where the source shows the mint or burn ("the debt is recorded as the
  variableDebtEthUSDT minted to your account"); a T1 line speaking of a mint, a debt, a
  receipt or shares without that name is `topic_unnamed`. What the token tracks is said only
  where the source says. T1 cites that balance change, and for a transaction straight to the
  called contract the source item "Who calls it" (msg.sender there is the signer). In the
  entity table, role `sender` reads "sender of a payment (… not the caller, msg.sender)".
- Review 5 (#3, #6, #14, #20). The claims key is a hash of exactly what the writer,
  verifier and renderer are given: every evidence item whole and every agent option but the
  provider and the stores (`claimsKeyOf`; only a cached reading and the fetch's timing and
  count are left out). A spec mutates every field of the real input and requires a new key.
  Trust: only a report the server's own engine produced in the same request (`trusted: true`,
  /api/v1/inspect with explain) reads or writes a shared store or the isolate's; a report a
  caller posts (/api/v1/explain) keeps its claims in its own `claimsStore` (default: the
  call's), and shares claims being made only through that store. Only an accepted, normally
  finished set is kept (never a time, turns, tokens or upstream stop, `usage.stopped`, nor a
  degraded one), and only a rendering with no English fallback line. A request waiting on
  claims being made keeps its own deadline. `usage.cache` is for the server's ledger, never a
  response. Every text interpolated into a RegExp is escaped (`explain/regex.ts` `literal`);
  any failure of `explainWith` is an `ExplainError` (an internal one `unfaithful`), never an
  exception that fails the inspection. Memory: `MemoryStore` keeps values as JSON text,
  counted at two bytes a character; the isolate's sources 8 MiB, its claims
  4 MiB, a posted request's own claims ≤ 1 MiB while it runs.
- Renderings: no link, domain or address the canonical line lacks; one more clause only
  where the English has a subordinate one (zh sets "当…时，" apart); zh says 报错 (raise) and
  失败并撤销 (revert), never 抛出 or 回滚. A failing run that attempted no transfer and changes
  nothing ends T2 with "so nothing is moved" ("apart from the network fee" for a sent
  transaction; `topic_unended`). Borrowing, lending, staking, minting and the like (`holds`)
  say what a function does with the user's assets, as paying or granting does.
- `AiUsage.topics[].reason` for an unfilled topic: `not supported by the source`,
  `failed review: <rule>`, or `left out: <rule | restates the card | adds nothing to the card>`.
- `AiUsage.sourceFetches`: fetches made (cache hits not counted). `explain(view, locale,
env, fetcher?, { store? })` takes the server's `SourceStore` (D1-backed).
- With source: deadline 30 s, 3 writer turns, per-call timeout 15 s, 400k tokens. The
  server's own backstop (`EXPLAIN_DEADLINE_MS`) must be at least 35 s. The system
  prompts are marked for the provider's cache on Anthropic models.
  The first-line, other-side, standing, run, count, control and risk duties are
  the brief's, not the lines'. The verifier also answers `adds` given the screen's
  lines: an entailed line that only restates one, or is not a complete sentence that
  stands on its own, is dropped, not sent back. The brief's words come from the
  shared `#lib/brief` (and names from `#lib/identity/name.ts`); nothing in
  `explain/` or `server/` imports `src/lib/ui` (`layering.spec.ts`). No
  template leads or stands in. No line accepted, or none passed (no outage):
  `lines: []`, outcome `nothing_to_add`, not charged (the handler must not keep
  the ticket for it). Reports without a brief keep the rules above.
- Fixtures (`fixtures/shape.ts`): hand-built reports are `report({...})`, a
  `DeepPartial<ReportJson>`, so fields the core adds do not break them.
- A call that goes unanswered in time, with no line verified, is `upstream`
  (recorded, not charged), never a template sold as `degraded`. If no line passed, the only line is the gist's fixed sentence
  (primary point, the core's order; NoMovement, Control and Hook excluded) or,
  failing that, the request kind's: `degraded: true`, outcome `degraded`.
  `unfaithful` only if none can be made.
- A provider failure after lines were verified shows them (outcome `accepted`);
  without one it is `upstream` (never a template alone, which would charge for an
  outage). Only a 401 is `not_configured`; a 403 (moderation, a model not offered
  in the caller's region) is `upstream`. Errors carry `usage`.
- Charge `accepted` and `degraded`; never `nothing_to_add`, `unfaithful`, `upstream`, `too_large`.
  Persist `usage` for every run, failed ones included.
- Typed reasons (22 Nov): every failure and every empty answer carries `ExplainReason`
  (`provider_refused_region`, `provider_refused`, `provider_rate_limited`, `provider_error`,
  `provider_timeout`, `provider_unreachable`, `model_declined`, `verifier_no_verdict`,
  `writer_rejected:<rule>`, `verifier_rejected`, `deadline`, `cancelled`, `deterministic_skip`,
  `no_topic`, `nothing_new`, …): in `ExplainError.reason`, `AiUsage.reason`, the API error body
  (`reason`, also `meta.explanationError.reason`), `ai_runs.reason` (migration 0007, written by
  a separate UPDATE so an unmigrated database still records the run) and one `ai_failed` log
  line. A region refusal, a 5xx or a dropped connection is asked again up to twice (300 ms,
  900 ms) while a call still fits in the deadline; each failed attempt is in `usage`, none is
  charged. Under a card, no line because lines were refused is `nothing_to_add` with
  `Explanation.unverified` (the reason): shown as "nothing passed the check" with a retry, never
  as "nothing to add". The deterministic skip and the topic preconditions live in
  `explain/skip.ts` (`certainSkipOf`): the server decides them before any source fetch, the
  browser before asking at all; `Explanation.skipKind` says which (`said`, `no_code` for a
  sign-in, `no_topic`), each worded differently on screen.
- Beyond the called contract (22 Nov, round 2), one source path for all of it
  (`source/context.ts`, sections carry a `role`):
  - **T1** also for `DescribedCall`: the descriptor's title is its publisher's claim, the source
    the independent reading.
  - **A fallback's extension:** a called function the fetched code does not define, which the
    fallback hands by delegatecall to code the contract names (a public immutable such as
    Compound III's `extensionDelegate()`, read by one `eth_call` through the server's RPC and
    said as an Rpc item, or a constant): one hop, read for T1.
  - **T3:** the one party the card's `later` answer names (spender, operator, delegate,
    controller, target), fetched from Sourcify when it is no listed protocol, has code and is
    not already read. Its public functions that move assets or make calls, with their modifiers;
    the line says who may call them.
  - **T4:** typed data the core has no model for (`what` SignMessage or Unclear) whose
    verifying contract's source names the struct's typehash, found by keccak of the type string
    in the source. It slices the functions using it, and the line says who can submit the
    signature and what the contract then does. Any recipient or amount must be the message's
    (`topic_message`).
  - **Card conflicts:** the verifier names a screen line its cited items falsify
    (`cardConflict`). Against a Fact or a test run's answer the line is refused
    (`contradicts_fact`); against an interpretation it is kept with `Statement.conflict`, and the
    UI shows "AI 读到的源码与卡片的判读不一致" with both.
  - **Card duties:** under a card, `point_unsaid` (the control change) is the card's duty, not
    a line's.
  - **Reader:** reads only the code the call runs (called, extension).
  - **T3 for code that runs AS an account** (a delegatecall target, a new implementation, a
    7702 delegate: `what` RunCodeAs / DelegateAccount, `later` MayRunAsAccount, or a Delegate
    party): the line says whose assets move ("the Safe's ETH and tokens"), never "its" or "it
    holds" (`topic_whose`). A caller check against a stored owner reads the account's own
    storage, said as "whoever the Safe's storage holds as owner, not determined here". One
    fixed in the code (a constant, an immutable) is "one address fixed in the code", never
    "its owner".
  - **Round 22 ids:** T4 is for `SignForContract` and `DescribedMessage` (and the older
    `SignMessage` / `Unclear`), never for typed data the core models (`AuthorizeTransfer`,
    `CancelAuthorization`, `ApproveSafeMessage`): those are a certain `no_topic` skip.
  - **Fallback hop:** followed only when T1 can use it (a call the core has no reading for).
- Round 23 (22 Nov, evening): batches, the widened reach, the skip's reasons, the plain paragraph.
  - **Batches:** topics apply per call (`overview.calls`): T1 for each call with no reading whose
    code is read, T3 for the first call that grants or hands over (its own answer names the
    party), T2 for the failing call (the core's `CallIndex` on `now`). Source sections carry
    their `calls`; a batch reads the calls with no reading first, standard token calls last (the
    3-contract cap). At most 3 topics per request (T2, T1 without reading, T3, T4, T1 widened):
    the 1–3 line ceiling stays per request. Each line is said with its call by code ("Call 2: …",
    "调用 2：…"), from its topic key (`T1.2`). The card text the writer and verifier see includes
    each call (`overviewSaid`).
  - **Widened T1:** any called function whose source a channel has may be asked what it does per
    its source (`known: true`), unless the card reads it with the token template (an ERC-20 /
    ERC-721 approve, transfer, transferFrom, setApprovalForAll with the matching reading): those
    are a certain `said` skip, so the owner pays for no empty run on them. The verifier's `adds`
    rule is unchanged.
  - **Skip kinds** (`skip.ts`, shared by browser and server): `said` (the card says everything
    there is), `no_code` (a plain send to an account without code, a sign-in), `no_source` (the
    called code's source is not available: `skipContract` names it); a recording's older
    `no_topic` is worded as `said`. Never a list of what the AI explains.
  - **The plain paragraph** (`plain-facts.ts`, `server/ai/plain.ts`; "大白话" / "In plain words",
    graded 推断 / Inference, above the supplement lines): made for every classified request, in
    parallel with the lines, written natively per locale, one sentence (two at most; 60
    characters / 45 words each, targets 40 / 30). Every name, number, count, concept and
    connective must rest on the card's typed facts (`plainSheetOf`), relations only where typed
    evidence licenses them (`order`, `same_party`, `same_amount`, `destination`, `remains`,
    `fails_with`; never purpose or "used up"), no verdict, opener, metaphor, filler or lecture,
    the action's term kept, one gloss from the curated glossary (`plain-glossary.ts`), then a
    support check by the verifier (fail closed; `padded` fails too). Cached per sheet and locale.
  - **Round 2 of the paragraph:** written by `DEFAULT_PLAIN_MODEL` (Claude Haiku 5.5;
    `ELUME_AI_PLAIN_MODEL`, check `ELUME_AI_PLAIN_CHECK_MODEL`), shown the two or three nearest
    gold examples of its request shape (`plain-gold.ts`). The sheet names each party once, gives
    who gives and gets what from the typed flow, hides the run when it adds nothing
    (`runAdds`), and the code fails: mechanics as the subject, a token by its contract's name, an
    asset by its address, one party under two names, "sent back", an order's assets "to" its
    settlement contract, an asset "to" an account no typed move sends it to, more than three
    symbols listed, "it succeeds", a raw argument. Labelled regression set:
    `server/ai/fixtures/plain-regression.json`.
  - **One outcome:** `usage.outcome` is `nothing_to_add` (not charged) only when neither the
    paragraph nor a line survived; otherwise `accepted`. The browser no longer answers a certain
    skip itself: asked, the server always writes the paragraph; it runs by itself only where a
    supplement line may come.

## Contract 2: HTTP API (`/api/v1`)

JSON in, JSON out, CORS open (`*`), bigint as decimal strings.
`ReportJson` is the core's `ViewModel.result` serialised as plain JSON
(`{kind:'Classified', value: Report}` etc.), unchanged in shape.

`POST /api/v1/inspect`

```jsonc
// request
{ "request": { "method": "eth_sendTransaction", "params": [ … ] },   // object or string
  "chain": "1",            // optional: only if the request names none
  "at": "latest",          // optional: block number or tx hash ("state just before")
  "rpc": "https://…",      // optional, https only
  "appData": "…",          // optional CoW document, exact bytes
  "auditors": "0x…,0x…",   // optional ERC-8176 auditors
  "explain": false,        // optional: also run the AI layer (same 1 point, more time)
  "locale": "en" }
// 200
{ "report": ReportJson,
  "evidence": EvidenceItem[],
  "explanation": Explanation | null,
  "meta": { "complete": true, "pending": [], "elapsedMs": 0, "engine": "elume-core <version>",
            "ranOn": "server", "sources": "trusted-channel",   // never compiled on the server: say so
            "charged": { "kind": "plan|pack|free", "points": 1, "left": 41, "frozen": 0 } } }
```

A deadline that cuts the run returns 200 with `complete:false` and the pending
sections named; pending is never reported as absent. Errors:
`400 invalid_request`, `401 sign_in` (bad/expired token), `402 payment_required`
(x402 `PaymentRequired` body + `PAYMENT-REQUIRED` header + `purchase` links),
`429`, `503 not_configured | upstream`.

`POST /api/v1/explain` — for the web app: `{ "report": ReportJson, "locale": "zh" }` →
`{ "explanation": Explanation, "evidence": EvidenceItem[], "charged": … }`. Same errors.
The server recomputes `evidence` from the posted report; it never trusts ids from the client.

`GET /api/v1/account` (Bearer) → `{ "address", "membership": {active, tier, level, end} | null,
"points": { left, plan: {left, used, quota, ends} | null, pack, frozen } | null,
"purchase": { "subscribe": [{item, title, price, url}], "packs": [{item, title, price, points, needsPlan, url | null, x402}] },
"billing": "live" | "sandbox" | "off" }`.

`GET /api/v1/config` (public) → `{ "billing": "live"|"sandbox"|"off", "sub3": { "site", "product",
"loginUrl" } | null, "ai": boolean, "prices": { "unit": "point", "perRequest": 1, "planPoints": 300, … } }`.

`GET /api/v1/openapi.json`, `GET /llms.txt` — machine-readable docs for agents.

### Auth and billing (sub3.dev — read https://sub3.dev/llms.txt and /spec yourself)

- Identity: sub3 session token (EdDSA JWT, `aud` = our origin) as
  `Authorization: Bearer`. Verified with `jose` against sub3's JWKS.
- Entitlement: `GET {site}/v1/access?product=…&user=…`, cached ≤60 s.
- Product (env `SUB3_PRODUCT`, e.g. `elume/app`): tier `pro` → plan points
  per cycle (keyed by `cycle.id`; `PLAN_POINTS`, 300, in `pricing.ts`), which
  expire with the cycle; pack `credits` → pack points kept in our ledger (D1,
  binding `DB`), credited idempotently per order, never expiring, spendable
  only while a plan is active (a pack tops up a plan; frozen, never lost,
  without one).
- One unit, one rule (2026-11-22, the owner's decision): **one request = 1
  point**. In the browser, inspecting is free; only the AI explanation of a
  request costs a point. Through the API, every call that returns a report
  costs 1 point, with or without `explain`. Plan points are spent first, then
  pack points. Not charged: a failed run, a request that cannot be read, an
  explanation with nothing to add or nothing passing the checks (`/explain`),
  and the same request asked again by the same account within 24 hours.
- No entitlement → 402 in the x402 shape sub3 documents, with links to buy.
- Env: `SUB3_SITE` (`https://sub3.dev` or `https://sub3.dev/sandbox`),
  `SUB3_PRODUCT`, `APP_ORIGIN`, `ELUME_BILLING` (`off` only for local dev: API
  open, account endpoints answer a fixed dev identity). Unset product and not
  `off` → `503 not_configured`: fail closed, never open by accident.
- The free browser path needs none of this and must keep working with every
  variable unset.

### As implemented: deviations from the above (Engine + API + billing)

The full reference is `docs/api.md`. Where this contract and sub3's documents
disagreed, sub3 was followed:

1. **The 402 is not itself an x402 challenge.** sub3 says so explicitly
   (examples/agent/README.md: "This 402 is the app's own answer, not an x402
   challenge; the links are"): the x402 resource is sub3's
   `GET {api}/v1/x402/{product}/{item}?user=…`, which returns the
   `PAYMENT-REQUIRED` header and settles the payment. A `PAYMENT-REQUIRED`
   header on our 402 would make a stock x402 client sign a payment and send it
   to us, which we cannot settle. So: no `PAYMENT-REQUIRED` header; body
   `{ error, code: "payment_required", reason: "no_points" | "no_plan", needed, left,
frozen, pending, purchase: [{item, name, price, points, url (x402), checkout}], checkout: [...],
subscribe: [...] }` (packs only with an active plan, the plan only without one),
   exactly sub3's `purchaseLinks` shape plus elume's fields. `pending > 0` means
   "a payment is confirming: wait, do not pay again". Before every 402 the
   caller's sub3 orders are synced, so a just-paid agent is served on retry.
2. **Plan points by tier level, not by the key `pro`.** sub3's guidance is never
   to hard-code item keys; any active tier of level >= 1 gets the plan points
   (`src/lib/server/pricing.ts`). The sandbox product has one tier, `pro`.
3. **`billing` has a fourth value, `"unconfigured"`** in `/api/v1/config` (with
   `sub3: null`), so the UI can tell "paid API not set up" from "billing off".
   `sub3` also carries `api` and `origin` (the token audience an agent signs in
   to). `ai` is `openrouter_key` present.
4. **`charged`** is `{ kind: "plan"|"pack", points: 1, left, frozen }` (where
   the point came from, what can still be spent), or `{ kind: "free", points: 0,
reason: "already_counted"|"nothing_to_add"|"billing_off", left }`.
5. **`inspect` with `explain: true` whose explanation fails** returns 200 with
   the report, `explanation: null` and `meta.explanationError: {code, error}`;
   the call costs its one point as without `explain`. (`/api/v1/explain` maps ExplainError to
   HTTP as specified: unfaithful 502, upstream/not_configured 503, too_large 413,
   invalid_request 400; never charged.)
6. **A request the core cannot classify** (`report.kind: "Failed"`) is a 400
   `invalid_request` carrying `report`, not charged.
7. **`at: "latest"`** is accepted and passed to the core as empty (the core's
   own parser rejects the word).
8. **Additions:** optional `Idempotency-Key` header (one charge per key; a reused
   key answers 409); `meta.subrequests` (outbound requests the run made);
   `GET /api/v1/account?fresh=1` and `?payer=…&orderId=…` (after a checkout);
   `account.pending`; `GET /api/v1/admin/ai-usage` (owner only, `ELUME_ADMINS`;
   404 otherwise) over the D1 tables `ai_runs`/`ai_calls`, written on every
   explanation attempt; env `SUB3_API` (optional, tests), `ELUME_ADMINS`.
9. **429 `rate_limited`** (with `Retry-After`): per user per rolling hour at most
   60 explanation attempts and 5 uncharged failed ones, one explanation at a time
   (D1); refused authentications at most 30 per IP per minute (in-isolate
   counter, not global). sub3's own 429 becomes our 503 (unknown, never unpaid).
10. `ELUME_BILLING=off` is honoured only in `vite dev` or on a localhost host;
    elsewhere it is `503 not_configured`.
11. **`/api/v1/explain` attests only to the posted report**: a client can post
    any report. Locales are `en` and `zh` only (400 otherwise). A reservation
    left unsettled for 2 minutes is refunded on the user's next paid request.
12. **Second review:** elume's RPC (`/api/rpc`) refuses other sites' browsers
    (403) and limits calls per IP (600/min via the `RPC_CALLS` Rate Limiting
    binding, 6000/h in-isolate; 429 + Retry-After as `{error}`); every response
    carries the security headers of `src/lib/server/headers.ts` (CSP via
    SvelteKit's `csp`, `_headers` for static files); an object `request` with an
    integer beyond 2^53 is a 400 (send quantities as strings), a string request is
    passed byte for byte.
13. **`fields: "gist"`** on inspect answers `{ gist, accounts, meta }` (+
    `explanation` when asked), same price. Explanations with outcome `accepted`
    or `degraded` are charged, all others are not; the admin report counts
    `degraded` apart (`costPerCharged` beside `costPerAccepted`). The server
    bounds an explanation's model calls at 20 s (the AI loop's own deadline is
    12 s; typical 5 s, p95 8 s); the explain lock expires after 60 s.

## Contract 3: the web app

- `/` : what Elume is, one paste box, real examples one click away.
- `/inspect` : the report, organised as the draft's §7 — what you are doing ·
  what it does now · what it lets others do later · the evidence (expandable,
  all existing sections) · what remains unknown. Every statement keeps its
  basis label. Accepts a request in the URL fragment (`#r=<base64url JSON>`,
  never sent to the server) so apps can deep-link.
- AI panel: explicit action ("Explain in plain language"), says the report
  leaves the browser, needs sign-in + plan, renders `Explanation` with each
  sentence linked to its evidence rows, labelled as interpretation.
- `/account`: sub3 sign-in (popup, redirect fallback), plan, usage, buy links.
- `/embed`: chrome-less report for iframes; request via fragment or
  `postMessage({type:'elume:inspect', request, chain?})`; posts back
  `elume:ready` / `elume:report` (ReportJson). Runs in the visitor's browser.
- `/docs`: for agents and app developers (API, x402 flow, embed, deep link).
- Existing `data-testid`s and the e2e suite (`src/routes/inspect/*.e2e.ts`)
  keep passing; update a test only where the structure legitimately moved.

## Contract 4: the gist (`Report.gist`) — the answer before the report

User feedback on the first UI: it reads like a developer's technical report;
a newcomer is overloaded and even an insider cannot get the point quickly.
So the core states the point itself, as data, and the UI's default view shows
only that. No AI, no sentences built by the UI.

```rust
// rust/crates/elume-core/src/inspect/gist.rs  (typegen → TS)
pub struct Gist {
    pub items: Vec<GistItem>,
    /// Why there are no items, or why the list may be incomplete (a section
    /// pending / not run / failed): shown as is. Empty when nothing to say.
    pub gaps: Vec<Finding>,
}
pub struct GistItem {
    pub kind: GistKind,
    pub asset: Option<GistAsset>,     // what moves / is permitted
    pub amount: Option<GistAmount>,
    pub party: Option<GistParty>,     // the other side
    pub until: Option<GistUntil>,     // when what is granted ends
    /// A signature's deadline: when it stops being usable, which is not when
    /// what it grants ends (an EIP-2612 allowance outlives its deadline).
    pub usable_until: Option<GistUntil>,
    /// A second leg, for an order: what is asked in return.
    pub counter: Option<GistLeg>,
    /// Whose assets or account, when not the signer's: a Safe's, a permit
    /// owner's, the contract whose control changes.
    pub account: Option<String>,
    /// The item comes from a CoW order's hook.
    pub via: Option<GistVia>,
    pub basis: Basis,                 // the weakest basis among what the item rests on
    /// The statement in the full report this item restates.
    pub source: GistSource,
}
pub enum GistKind { Send, Receive, Allow, AllowOnce /* Permit2 signature transfer */,
                    AllowAll, Revoke, Order, Delegate, Execute, Deploy, SignMessage,
                    SignIn, Call,
                    NoMovement, // the run finished and says the signer's balances do not change
                    Control,    // someone gains control (owner, implementation, module, admin, role)
                    Hook,       // a CoW order's hook
                    Swap }      // one asset out, one other in, in a finished run
pub struct GistAsset { pub symbol: Option<String>, pub address: Option<String>,
                       pub native: bool, pub token_id: Option<String>,
                       /// true when the symbol is the token contract's own claim
                       pub symbol_is_claim: bool }
pub struct GistAmount { pub text: String, pub unlimited: bool, pub at_most: bool,
                        pub at_least: bool,  // an order's minimum return
                        pub raw: bool,       // text in raw units, decimals not applied
                        pub increase: bool,  // added to the allowance (increaseAllowance)
                        pub value: Option<String>, // the plain decimal number, when not raw
                        pub simulated: bool }      // as this run gave it, not a bound (a swap's return)
// GistItem also has `counter_source: Option<GistSource>` (a swap's arriving row) and
// `counter_min: Option<GistBound>` (a swap's least return, from the decoded call).
pub struct GistBound { pub name: String, pub amount: GistAmount, pub basis: Basis, pub source: GistSource }
pub struct GistParty { pub address: Option<String>, pub role: GistRole, pub name: Option<String>,
                       pub identity: Option<Identity> }
// GistAsset also has `identity: Option<Identity>` (the token contract's).
pub struct Identity { pub name: String, pub kind: IdentityKind, pub basis: Basis }
pub enum IdentityKind { KnownProtocol /* elume's own tables: Verified */,
                        ContractName /* its check's sources: Verified if reproduced, else the channel's Claim */,
                        Ens /* not resolved yet: never set */,
                        SelfDeclared /* a token's own symbol(): Claim */ }
// Report.accounts: Vec<AccountCard>, the gist's parties no contract section covers
pub struct AccountCard { pub address: String, pub is_contract: Option<bool> /* None: not read */,
                         pub code_basis: Option<Basis>, pub identity: Option<Identity> }
// ContractSection.card: Option<ContractCard>, from the same check results as its facts
pub struct ContractCard { pub address: String, pub name: Option<Identity>, pub is_contract: Option<bool>,
                          pub code_basis: Option<Basis>, pub source: SourceStanding, pub source_basis: Basis,
                          pub proxy: Option<ProxyCard>, pub delegatecall: Option<bool> }
pub enum SourceStanding { Reproduced, ChannelSays { channel: String }, NotFound, NotChecked { why: String } }
pub struct ProxyCard { pub implementation: Option<String>, pub implementation_name: Option<Identity>,
                       pub implementation_source: Option<SourceStanding>, pub upgradeable: Option<bool>,
                       pub upgradable_by: Option<String> /* not read: None */, pub basis: Basis }
pub enum GistRole { Recipient, Sender, Spender, Operator, Delegate, Verifier, Target,
                    Site /* a Sign-In message's domain, as the message names it */,
                    Controller /* who gains control */,
                    Via /* the contract a swap goes through: the one the request calls */ }
pub struct GistVia { pub phase: String /* "pre" | "post" */, pub target: String }
pub struct GistUntil { pub text: String, pub never: bool }
pub struct GistLeg { pub asset: Option<GistAsset>, pub amount: Option<GistAmount>,
                     pub party: Option<GistParty> }
pub struct GistSource { pub section: GistSection, pub title: String }
pub enum GistSection { Facts, Risks, Effects, Inferences, SimulationObserved,
                       SimulationMovements, SimulationCreated, SimulationHeuristics,
                       SignatureGrants, SignatureRisks, SignatureEffects,
                       SimulationFacts, SimulationRisks, AppDataFacts, AppDataHooks,
                       ContractCall /* a contract section's decoded call, by its title */ }
```

Refinements the code demanded (over the first draft): `source` names the
section as well as the title (rows have no title: an observed change is named
by its asset, a movement by its event, a creation by its address); a
signature's deadline is `usable_until`, apart from `until`; Permit2's
one-time transfers are `AllowOnce`, not allowances; amounts say when they are
raw units (`raw`), a minimum (`at_least`) or an increase (`increase`); a
party may be a named site with no address; `account` says when the assets
are not the signer's. Round 2 (from rendering real requests): `NoMovement`,
`Control` and `Hook` items, `via` for what a hook does, the `Controller` role,
and gap titles that name what is not known ("What this call does",
"Whether assets move: the simulation did not run"), the reason in the detail.

Rules: an item exists only where the full report already states the same
thing (it restates, never adds); its basis is that statement's; nothing is
rounded or converted beyond what the report shows: a signature's amount is
in the token's units only once the report states it so (a grant row "9.975
USDC (9975000 raw units; decimals 6 as the token's contract answers)", added
when the chain answered the token's symbol and decimals, its basis the
token's claim), raw and flagged otherwise; a native value is in the coin's
unit where a fact states it ("Value", "Call N value", a SafeTx's "Value"
row). `NoMovement` only restates the simulation's own "Balances" fact, which
it states only for a run that read every balance an event of the signer's
names; an absent or unfinished run is a gap, never "nothing moves".
`Control` only restates findings the report has (a scan's "Transfers
ownership", "Upgrades a contract"…; the run's "The Safe's implementation
changes", "Owners change", a delegate's probes…). A CoW order's verified
hooks are `Hook` items, and the signer's permits a hook submits are
`Allow`/`AllowOnce` with `via` (in the token's units once the app data
section states them so); a read-back allowance is unlimited from 2^128 raw
units, as the calldata scan counts it ("unlimited in effect", the exact
amount kept in the words); unverified app data is the report's
"undetermined, not absent" gap. A request
the core cannot reduce yields no items and a gap saying so. When the
simulation shows the effects, its items stand for the request; when it is
pending, not run or does not finish, the items are what the request's data
names (by selector: inference) and a gap says so. `gist` is part of
`ReportJson` (API consumers get it for free). The UI renders items with fixed
templates (en / zh) and never composes other sentences.

Round 3. Every party and token carries an `Identity` where the report
establishes one: elume's own tables first (Permit2, UniswapX's reactors on
their chains, CoW Protocol's settlement, vault relayer and HooksTrampolines,
the ERC-4337 EntryPoints, Safe's deployments, Seaport, 1inch's router), then
the contract name of its check's sources (async: the gist updates when the
check ends), then a token's own symbol; no ENS (not resolved here), no
wording that vouches for a name. Each contract section has a `card`, built
from the same check results as its facts; `Report.accounts` covers the other
parties, `is_contract` only where an existing read covers them (the
signature's chain reads; no read is added). Every title, label and heading
the core emits is enumerated from its source (`elume_core::titles`, written
by elume-typegen to `src/lib/core/generated/titles/core-titles.ts`, patterns
marked `dynamic` with `{}`); a test holds every title of every offline
corpus report to that list.

Round 4. A finished run where the signer's balances go down in exactly one
asset and up in exactly one other is one `Swap` item: `asset`/`amount` what
leaves, `counter` what arrives (`simulated`: as this run gave it),
`counter_source` that row, `party` the contract the request calls (role
`Via`, with its identity), basis the weaker leg's. A least return is
restated as `counter_min` only where the call to that contract was decoded
under a named ABI and exactly one argument is named as one (`minAmountOut`,
`amountOutMin`, `amountOutMinimum`, `toAmount`, `minReturn`…), with that
decoding's basis; no protocol decoder is added. Where the run read the
received token's decimals, the decoded call's section first states the
minimum in that token's units ("Minimum the call accepts, if toAmount is in
the received token's units: 0.000001 USDC (1 raw unit; decimals 6 as the
token's contract answers)", basis Inference: the unit is assumed from the
argument's name and the token received), then `counter_min` uses it
(`raw: false`, `value`, `GistBound.unit_assumed: true`); it is not compared
with what the run returned.

Round 5 (benchmark `docs/benchmark.md`).

- `GistItem.notes: Vec<GistSource>`: the report's findings about the item,
  linked by the record they come from (the signed message's risks on its
  grants, one token's on that token's item; the run's heuristics about one
  of the signer's tokens; a hook's risk on what that hook grants; a contract
  section's risks and "Not a contract" on items naming that contract;
  the chain view's findings on the signature's items, a per-token one on
  that token's). `GistSource.within` names the contract section; new
  sections `ContractRisks`, `ContractInferences`, `ChainFindings`,
  `AppDataRisks`. Nothing linked by text.
- A Swap whose least return, in the received token's units, is below 90%
  of what the run returned adds one simulation heuristic, in numbers
  ("Accepts less than this run returned": "The call's toAmount accepts as
  little as 0.000001 USDC, if it is in the received token's units; this run
  returned 182.79 USDC."), basis Inference, noted on the Swap. An argument
  named like a quote (`quotedAmount`, `expectedAmount`…) is stated the same
  way ("Quoted in the call, if … is in the received token's units") and is
  `counter_quoted`.
- `Gist.pending` (the simulation, the chain reads, the app data: can change
  items) and `Gist.refining` (source checks, the ERC-7730 rendering, address
  profiles: can only name, card or strengthen). A channel's contract name
  is an `Identity` (Claim) as soon as the channel answers (carried by the
  check's compile step), upgraded to Verified when the compile reproduces
  the code.
- Consecutive items alike but for their token id or amount are one item
  with `count` and `members: Vec<GistMember { token_id, amount, source }>`.
- `ContractCard.profile` / `AccountCard.profile: Option<Profile>`: one
  request per address the gist names, to Blockscout's
  `/api/v2/addresses/{address}` on chains elume knows an instance for
  (Ethereum, Optimism, Base, Arbitrum, Sepolia); `is_contract`, `creator`,
  `creation_tx` where it answers (its claim), `created_block`, `created_at`,
  `transactions` only if that answer carries them (absent otherwise: not
  checked); `ProfileStatus` NotAsked / Pending / Answered / NotAnswered.
- Every amount of 2^128 raw units or more, and every number of more than 12
  integer digits its statement calls unlimited, carries `unlimited`
  (checked over every corpus).

Round 6 (`docs/benchmark-elume-run2.md`).

- A user operation the EntryPoint refuses: the simulation's own finding
  "Refused by the EntryPoint, then run without it" is the gap and a note
  (`SimulationUnsupported`) on every item of that run.
- A SafeTx: its DELEGATECALL statement is a note on `Execute`; the gap
  "Whether assets move: only once the Safe executes it" restates the grant's
  meaning (signing is one owner's approval). A transaction calling a Safe's
  execTransaction (by selector) also gets Send/Receive items for the Safe's
  own balances (`account` = the Safe).
- A finished run that shows none of what the request's data names (a
  Permit2 `approve` sent to an address that is not Permit2): a `Call` to the
  request's target, its notes the scan's findings.
- Seaport: `party` the marketplace (`Via`, named from elume's table); one
  item paid to the offerer is the `counter` of the order's one item or one
  group, `counter_for_all` when it is for all the group's members together
  (several groups: no counter, and the gap); each NFT collection's own
  `symbol()` is read once (one more read per distinct collection, in the
  same chain read) and names its items (`SelfDeclared`).
- A UniswapX order its reactor rejects is the Permit2 one-time transfer it
  literally is (`AllowOnce`, the signed amount stated in a new "Signed
  transfer" row of the grant), the rejection a note.
- Sign-In with Ethereum: the report lists the message's own fields
  ("Sign-in domain", "Sign-in URI", "Sign-in chain ID", "Sign-in nonce",
  "Sign-in issued at", "Sign-in expiration time"…, read from its lines);
  the SignIn item carries them as `fields: Vec<Fact>`, verbatim.

Input formats. Besides a JSON-RPC request (with or without `jsonrpc`/`id`),
the core reads, with the same strictness for the fields themselves: a bare
transaction object (`from`/`to`/`value`/`data` or `input`/gas and fee
fields/`nonce`/`chainId` as hex, decimal or a JSON number/`type`/
`accessList`/`authorizationList`; `data` and `input` disagreeing is an
error); a bare EIP-712 object (typed data v4, signer not stated: the
signature section then says "Who signs it" is not determined and drops what
compares with a signer); a bare ERC-4337 user operation (v0.6 or v0.7
fields, EntryPoint not stated unless present); a Safe transaction as Safe
exports it (the SafeTx reading, its Safe and chain not stated unless given);
any of these in a one-element array. The report states how it was read: a
fact "Envelope: none: read as … because it has `to`, `data`, `value`" (basis
Inference), "Method: not stated…", and for a transaction "Broadcast: not
stated: a bare transaction object does not say whether it is sent or only
signed". An object that fits two shapes is an error naming both; no shape
is an error listing the shapes read. Hex alone is an error: "calldata only:
add the address it is sent to", or a raw transaction envelope (EIP-2718
type N, or legacy RLP), which is not decoded yet.
`Gist.needs_chain` is true when the request names no chain and none is set
(not for personal_sign, eth_sign or v1 typed data); the sections then say
NoChain until the chain field gives one. `ViewModel.chains` lists the chains
the core has built-in RPCs for, with names (7: Ethereum, OP Mainnet, Gnosis,
Polygon, Base, Arbitrum One, Sepolia); the private RPC's chains are the
shell's (`src/lib/server/alchemy.ts`). More than one asset on a
side stays separate Send and Receive items. ETH the signer sends goes to
where the request sends it (its calls carrying value), not to a hop inside
the run; tokens to where their own Transfer event from the signer says.

Round 8 (second adversarial review).

- Only true restatements collapse (one grant, one control change stated
  twice); movements stated twice are counted: a group has `count`,
  `members` and `total: Option<GistAmount>` (the members' amounts summed).
- A Safe export without `safe`/`chainId`: `TypedData.undetermined` lists the
  missing domain fields; the signature section then states "What is signed"
  as not determined (no digest, no domain separator) and no domain risk
  ("Not bound to a chain", "No verifying contract") is made of the absence.
- Balance reads are capped (48 pairs): the signer's own pairs are read
  first; "Not every balance was read" is a gist gap and blocks `Swap` and
  `NoMovement`. A `Swap` counts every Send and Receive of the signer (an NFT
  or an amountless one included). `counter_min`/`counter_quoted` are always
  `Inference` (read from an argument's name).
- JSON numbers above 2^53 are refused for quantities ("send it as a string").
- `Identity::KnownProtocol` is Verified only on the chains elume's table lists
  the address for (UniswapX's reactors per chain; CoW's contracts on the
  chains its API serves; every other table mainnet's). Elsewhere it is a
  Claim named "same address as … on chain 1". An address with no code has no
  protocol name; its section says "No code at a listed address".
- A Safe's ETH sent by its own call goes to that call's target (the SafeTx's
  `to`), also when run through execTransaction; several recipients: none.
- Structured fields: `GistItem.operation: Option<GistOperation { Call,
DelegateCall }>` (Execute, Call), `control: Option<ControlKind { Implementation,
Owner, Owners, Threshold, Module, Guard, FallbackHandler, Delegate, Admin,
Role, Assets, Settings }>` (Control), `account_kind: Option<AccountKind { Safe }>`
  (from the request's shape: a SafeTx, a call to execTransaction).
- The simulation's "Run in" fact states the reads made ahead because the
  request names the accounts. The consistency check is structural: one
  statement states each item whole (each amount as a whole token of it, its
  direction, its party; the item no stronger), a group's total is its
  members' sum, every signer token balance change is exactly one item,
  member or swap leg. The golden normalises only the counts of rounds and
  reads.

Round 9 (a core developer's review).

- EIP-7702: each authorization tuple is judged as the protocol does
  (`Authorization` now carries `nonce`, `y_parity`, `r`, `s`): the signer is
  recovered (keccak(0x05 ‖ rlp([chain_id, address, nonce])), low s, y parity
  0/1), chain 0 is the risk "An authorization valid on every chain", a tuple
  that cannot apply is "An authorization would be skipped" (or "Whether an
  authorization applies is not determined"); signed tuples are run as signed
  (revm applies or skips them against the authority's nonce and code at the
  block; "An authorization is skipped" says which and why, from the nonce
  read), the unsigned ones assumed as before. A skipped tuple has no
  `Delegate` item, only the gap.
- A batch calling one contract twice: each call's rendering is checked
  against its own call's check (paired by calldata).
- eth_sign: "Blind signature" says both ways a wallet may sign (with the
  "\x19Ethereum Signed Message:\n32" prefix, or the bytes as they are), its
  basis Inconclusive.
- Bytecode scans walk instructions: PUSH data, bytes after a halt until a
  JUMPDEST, and the Solidity metadata trailer are not code (Seaport 1.1 does
  not delegate).
- Contract checks read code, slots and calls at the position given (the
  parent of the transaction's block, or the block), pinned by hash
  (EIP-1898): a "Read at" fact, `ContractCard.read_block`; channel rows say
  "(as the channel has it today)"; a position that cannot be read is said
  ("Read at the latest block, not the position asked for").
- `GistItem.standing: Option<GistStanding { Usable, Expired { at },
NonceUsed, NotYetEffective { why }, NotDetermined }>` and `standing_basis`,
  for a signature's items, from its chain view (deadlines against the time
  of the block read, stated by number and UTC).
- `ControlKind::Delegate` with `GistItem.scope` (round 10): a delegate named for the
  signer's own account at a contract (Venus's `updateDelegate`), `account`
  the signer's; Compound-style Unitrollers are a proxy kind of their own
  (`comptrollerImplementation()`).
- A delegated account's card is the account's (`ContractCard.delegated_to`,
  no name or sources of its delegate's); `ContractSection.delegate_card` is
  the delegate's.
- A transaction's or batch's spenders and recipients (as its data names
  them) have their code read with the chain reads (`AccountCard.is_contract`).
- A balance change's basis is the balance read (Simulated); a counterparty
  from a token's event is a Claim on `GistItem.party_basis` alone.
- Every off-chain message signature states "What accepts this signature" and
  "Where this signature is used" as not determined; text mentioning
  addresses, amounts or transfer wording is said to ("The message mentions
  what a transaction would"), neutrally.
- A mixed-case address failing its EIP-55 checksum: "An address fails its
  checksum".
- Seaport: whether Seaport (no conduit key) or OpenSea's conduit may move
  each offered collection is read (`isApprovedForAll`); not approved, "The
  order cannot be filled yet" and `standing` NotYetEffective.
- One threshold for "unlimited in effect" (2^128 raw units) in every row; a
  section states each identical finding once.
- A SafeTx DELEGATECALLing Safe's MultiSend/MultiSendCallOnly (known by its
  code read on chain, or by its address on mainnet), its batch holding no
  DELEGATECALL: the grant lists each "Batch call N" as decoded, and the
  batch's calls are the items (each payment with its recipient, `account`
  the Safe, `through: Option<GistThrough { address, name }>` the library,
  the DELEGATECALL finding a note); no Execute item for the library. A
  DELEGATECALL to anything else stays an Execute (`operation: DelegateCall`).

Round 10 (the showcase read as a newcomer would).

- Uniswap's Universal Router is a `KnownProtocol` ("Uniswap's Universal
  Router v2", …) on each chain Uniswap's own `universal-router`
  `deploy-addresses/*.json` lists it for (commit 3be05ae, 2026-11-09; table
  `inspect/uniswap_deployments.rs`, source in its header). That repository
  lists no v2/v3 router or v4 contract: none is added.
- A swap through a Universal Router plan takes its bounds from the decoded
  commands: `counter_min` the one swap's `amountOutMin` for the token
  received (its path ending there) or a final SWEEP / UNWRAP_WETH to the
  sender with a minimum above zero; `GistItem.amount_max` an exact-output
  swap's `amountInMax`. Several swaps, an undecoded V4 swap or a sub-plan
  without such a sweep: no bound. Basis Inference.
- ETH sent with no call: its recipient's code is read with the chain reads.
- `Gist.order: Option<GistOrder { items, collections, back, source }>`: an
  order giving several groups for one payment, as a whole.
- The EIP-7702 batch incident holds 10 allowances (nine approve, one
  increaseAllowance): its description said 11; every one is an item.
- `GistItem.scope: Option<GistParty>` (replaces round 9's `at`): the contract
  a delegate is named in, with its identity; `account` whose rights.
- `Gist.plain_transfer`: one Send and nothing else; "Assets leave your account
  and nothing comes back" is never noted on it.
- `GistStanding::NotYetEffective { reason: NotYetReason { NoApprovalToPermit2,
NoApprovalToConduit, NotOwner, EarlierNonce }, why }`; a Seaport listing
  also reads `ownerOf` for each offered ERC-721 item ("The offerer does not
  own an offered item").

Round 11 (a second newcomer test: everyday operations read like thefts).

- `Identity.code: Option<CodeIdentity { Matches, Differs, NotRead, NoHashOnFile }>`
  with `code_basis`: a listed address's code, wherever the report reads it at
  the block (its contract check, the chain reads), compared with the hash on
  file (`inspect/code_hashes.rs`, read from the archive node by
  `record_code_hashes`: 72 entries on Ethereum, OP Mainnet, BNB Chain,
  Polygon, Base and Arbitrum One; Safe's deployments carry safe-deployments'
  own hashes). Matches is the fact "Code on file"; Differs the risk "The
  code at a listed address is not the one on file". Cross-checked: the
  EntryPoint v0.7 has the same code hash on Ethereum, Base and Arbitrum;
  Permit2's differs by chain (its chain ID is an immutable in its code), so
  its hash is per chain.
- `Identity.role_note: Option<ProtocolNote { id, text, source, code_matches, basis }>`,
  only where elume cites the published code: Permit2
  (`Permit2MovesOnlyWhatOwnersGrant`), the Universal Router
  (`UniversalRouterPaysFromCaller`), MultiSendCallOnly
  (`MultiSendCallOnlyCallsOnly`), CoW's vault relayer
  (`CowRelayerOnlyForSettlement`); basis Claim.
- `GistParty.known: Option<PartyKnown { Listed { code }, NamedBySource { reproduced }, Unnamed }>`,
  `is_contract`, `delegated_to`, `source`, `profile` (answered only).
- `GistAsset.decimals`, `GistAsset.from_list`: elume's token list
  (`inspect/token_list.rs`, 17 entries, each issuer's own page cited, each
  token's symbol and decimals checked on chain) shows a token's symbol before
  it is read, stated in the fact "Token … (per elume's list)" (Claim); a
  token answering otherwise is "A token's answer differs from elume's list".
- `ErrorView.calldata` / `calldata_basis`: calldata alone, read as the
  function of the core's own table its selector matches (Inference).
- `Gist.when: When { OnInclusion, OnExecutionByAccount { account },
WhenFilled, OnSubmissionByHolder, Never { why: NeverWhy }, NotDetermined }`
  replaces the gap "Whether assets move: only once the Safe executes it".
- PEPE's description corrected: the drainer's address had no code before
  the incident block (a contract after it).

Round 12 (a second expert test: Simple must not contradict Pro).

- `Report.brief: Brief { lead, also, watch, unknown, when }`, built in
  `inspect/brief.rs` from the gist and the report; each `BriefLine { id:
BriefId, slots: Vec<BriefSlot>, conditions: Vec<BriefCondition>, basis,
sources, generic }`. Every slot carries its role (`AmountRole`,
  `AssetRole`, `PartyRole`, `AccountRole`, `TimeRole`, `CountRole`,
  `TextRole`); `brief::allowed(id)` declares the slot roles and conditions
  each id may carry, written for the shell as
  `src/lib/core/generated/titles/brief-table.ts` (`BRIEF_TABLE`).
- Invariants (`inspect/brief_tests.rs`, run with the gist's consistency
  check on every report of every corpus and on `fixtures/review/expert`):
  each line only the roles and conditions its id declares; each line
  restates statements (sources resolve, basis no stronger, each amount and
  text in them, each address in the report); outcome first (a run that
  fails leads with `Reverts` and its reason, `when` Never, every other line
  `NotOnThisState`; an expired signature leads with `Expired`); another
  account's assets say whose; no "ordinary account" wording anywhere; a raw
  hash leads with `SignRawHash`; a restricted Seaport order carries
  `OnlyWithZoneApproval`; coverage (every item a line of lead/also; every
  finding, note and gap a line of watch/unknown).
- Report fixes: no name off a table's listed chains (no cross-chain
  naming); the Universal Router table drops entries at Uniswap's v2/v3
  router addresses; each heuristic an item restates is named by
  `GistSource.nth` where several share a title; the domain match says only
  what matched; one block vocabulary ("the state after block N", "the 117th
  transaction (index 116) of block N+1"); recipients listed once with their
  counts; no empty path slot; "no code at block N" instead of "an account";
  delegated accounts (code `0xef0100‖addr`) are `delegated_to` on account
  cards and parties; a listed Universal Router whose code matches is decoded
  with Uniswap's published `execute` (`AbiStanding::ListedCode`) and its
  plan read; eth_sign states both digests a wallet may sign, personal_sign
  its EIP-191 digest; a Safe export without its Safe decodes its call.

Round 13 (the brief is the first screen).

- `watch` order: the signature's standing; what the other side can do
  (`CanMoveOnlyAs` with a `Note` slot for a listed spender whose code is the
  published code and carries a role note, else `CanTakeAllUntilRevoked` /
  `CanTakeUpToUntil`); who it is (one line per party); the items' own
  findings; the counterparties' contract findings; the rest; generic last.
  `BriefLine.restates_lead` marks findings that say what the lead says
  (listed after the others); `generic` covers token upgradeability, the
  simulation's limits and self-reported events.
- One line per fact per address: "Not a contract", "The spender has no
  code" join the `NoCodeNow` line for that address (its sources).
- `Brief.conditions`: conditions every line of lead and also shares, stated
  once; each line keeps only its own.
- A grant's lead restates the request's own statement (the scan's finding)
  first and carries no `InThisSimulation`; amounts only the run gives keep it.
- Reasons as data: `BriefSlot::Revert { revert: RevertKind, text }` (the raw
  reason only, "TF"), `Skip { skip: SkipReason }`, `NotYet { not_yet:
NotYetReason }`, `Count { CallIndex }`; `UsableUntil { text_utc, never }`.
- Lead priority: outcome first, then control and delegation, grants,
  swaps and orders, sends, signatures, deployments; a wrapper (a Safe
  transaction's own call without value) joins the line it wraps; a
  many-collection order leads with the whole (`OrderMany`, no member in it),
  each group an `Order` line.

Round 14.

- A SafeTx handing over another contract's control: that contract is the
  Control item's `account` (no `account_kind`); the brief names it as the
  `HandControl` line's `Party.Target`, never as whose assets these are. An
  invariant holds every account labelled a Safe to the request's Safe.
- A listed contract whose code is on file, and a party whose access a
  revocation removes: its contract section's findings are `generic`.
- Several parties without code at the block: one `NoCodeNow` line, each a
  `Party.Subject`, with `Count.Members`.
- A transaction carrying another owner's grant (Permit2.permit submitted for
  its owner): the grant is an Allow item (`account` the owner), not a Call.
- `RevokedCannotMove`: after a revocation, the party can no longer move the
  asset of its owner.
- Parties in the brief carry no `source` or `profile` (prose lives in the
  report's cards).

Round 15 (a third expert test).

- Brief invariants over every corpus and review report: (I1) a line resting
  on the run carries `InThisSimulation`; (I2) under a lead that says nothing
  takes effect (`when: Never`) every consequence line carries
  `NotOnThisState`, and for a signature not effective yet
  `OnlyIfItBecomesEffective { reason }`; (I3) `AmountsDiffer` compares the
  movement's total with the total of its events; (I4) an owner marked the
  signer is the signer. Each review request (`fixtures/review/expert3`,
  recorded) is a case.
- `GistAmount.near`: the round amount the events report, within 2 units of
  the last decimal (stETH's rounding). `FeesAside` only where the signer
  sends the transaction. `AcceptsAnyAmount` for a least return of zero.
- An authorization signed by another account: the Delegate item's
  `account` (and the brief's `Account.Owner`) is that signer; a skip whose
  cause the run does not establish is `SkipReason::NonceOrCode`; a tuple
  whose signature recovers no signer is not said valid on every chain.
- `RevertKind::Validation { validation: ValidationReason }` for a
  transaction refused before it runs; Permit2's custom errors are named
  ("custom error InvalidSignature() (0x8baa579f, Permit2's)"); a failing
  router swap keeps its decoded swap (from the plan's calldata).
- `GistStanding::DomainMismatch` / `NeverWhy::DomainMismatch` /
  `BriefId::DomainMismatch`: the token's own domain separator is not the
  signed one.
- A restricted Seaport order's grant says who may fulfil it (no "anyone").
- Role notes: Permit2's covers standing allowances and earlier permits;
  MultiSendCallOnly's cites its own version; `ProtocolNote.code_basis`
  says how the code was read.
- `SimulationSection.position` and `ContractCard.position`:
  `StatePosition { parent_block: BlockRef { number, hash }, block, index
(0-based), applied_earlier, sentence }`, the one canonical sentence.

Round 16 (a bare transaction to a contract elume has no reading for).

- A decoded call reaches the gist and the brief: `GistItem.decoded_call:
GistFunction { name, signature, args: [GistArg { name, ty, value, note,
note_basis }], abi: AbiStanding, source }` (not `function`: a reserved
  word in the generated TypeScript; typegen now refuses such fields),
  filled where a contract section decoded the call with an ABI (not with the selector database).
  `BriefId::CallFunction` (Party.Target, Text.Function, Count.Args, the
  `Args` slot) replaces `CallUnknown`, which stays for calls no ABI names;
  `PerChannelAbi { channel }` where the ABI is a source channel's claim.
  `ArgNote`: `TheSender`, `Named { name }` (a listed protocol or token, or a
  party the report names), `UtcTime { text_utc }` for a deadline-like
  argument holding a plausible unix time (basis Inference), `Bytes32 {
short }`. Amount-like integers carry no note: their unit is not guessed.
- Custom errors are decoded with the ABI of the contract that defines them:
  the `error` entries of the called contract's ABI and its implementation's,
  for every call whose revert data is not `Error(string)`/`Panic`. The
  simulation states a "Revert, decoded" fact (per call: "Call N revert,
  decoded") and `SimulationSection.errors: [DecodedError { call, name,
signature, args, contract, abi, label }]`; the brief's revert slot is
  `RevertKind::CustomError { decoded }` with that fact as a source. An
  undecoded selector stays as before; the selector database covers
  functions, not errors. Which inner frame reverted is not traced.
- A chain elume lists no name for: one request per inspection for the
  chain directory's `/chains/eip155-{id}.json`; the fact "Chain: NAME (per
  ethereum-data.getvela.app); its native coin SYMBOL, N decimals" (basis
  Claim), `ChainOption { native_symbol, per_directory }` for that chain, and
  native amounts named with that symbol (only at 18 decimals, the unit
  amounts are read in): `GistAsset.from_directory`, brief condition
  `PerChainDirectory`.

## Contract 5: two audiences, the showcase, scanning (owner's brief, 20 Nov)

The owner is not satisfied with the interface, its speed, the AI explanation,
or how the signing INTENT is shown. Two kinds of user must both be served by
the same data:

1. **Newcomers** — use stablecoins, Uniswap, a Safe; know little. They need
   the intent in everyday words, a picture of who gets what, and at most two
   things to watch, each explained without jargon. No hex, no basis words.
2. **Core developers / experienced users** — want the verification steps,
   raw data, bases, digests, logs, and to compare with their wallet.

Decisions:

- **Mode switch** `Simple | Pro` (简明 | 专业), persisted, `?mode=`; default
  Simple. Same report, two renderings. Nothing in Simple may contradict or go
  beyond Pro; whatever Simple hides is one tap away in place.
- **Intent first**: one deterministic sentence from the gist (templates per
  kind and locale — "你要用 0.1054 ETH 换大约 183 USDC"), then a **flow
  picture** (你 → 资产 → 对方 / 对方 → 资产 → 你; for permissions: 你的 USDC
  ⇢ 可被 X 动用), then the watch-list.
- **Raw vs Elume**: everywhere a request is shown, the raw request (what a
  wallet would show) can be put side by side with Elume's reading.
- **Showcase** (`/cases`): classic incidents (what was signed, what the
  wallet showed, what Elume shows) and everyday operations. Rendered
  instantly from RECORDED reports (`src/lib/ui/showcase/snapshots/*.json`,
  generated from the core's replay corpora, each labelled "recorded at block
  N on <date>"), with "run it live" beside it. Incident facts (date, loss,
  what happened) only from the corpus metadata and its cited sources.
- **Scanning** (`/scan`, and a Scan button beside Paste): receive a request
  over Lumen Code (lumencode.link — one-way screen→camera transfer of a file
  or text; MIT; reference JS in github.com/mondaylabsltd/lumen-code
  `src/core/`, vendored at a pinned commit under `src/lib/lumen/`), then
  inspect it. Camera frames never leave the page.
- **Speed**: recorded cases are instant; live requests show the calldata-level
  ticket < 0.5 s and a settled ticket as fast as the RPC allows: reads of one
  simulation round go out as ONE JSON-RPC batch; profile before optimising
  further. An optimisation changes cost only, never a conclusion.

## Contract 6: one page — an overview, then the four layers (owner's brief, 21 Nov)

The owner, after using the Simple / Pro result: the two modes show the same
content in two formats; Simple is still too technical and Pro shows no value;
the watch list and the unknown list read like disclaimers with little
information; a failed simulation hides what the request is trying to do; and
the four layers of `docs/draft.md` §4 cannot be felt anywhere. Decision:

**There are no modes.** One page, two depths.

1. **Overview — understood in one second.** What Elume thinks the request
   does, in one sentence (deterministic, from the core), with its outcome on
   the next line when the outcome matters (fails / does nothing yet / expired /
   happens only when the Safe executes). The intent is stated even when the
   simulation fails: "这笔交易想调用 MerkleDistributor 的 claim，领取账户是你
   自己。按当前链上状态会失败：NothingToClaim。" Several like actions are summed
   ("Safe 向 3 个地址付款，共 0.000199 ETH"), never listed one by one. At most
   one request-specific line under it (the single most consequential finding,
   chosen by the core). The AI explanation (1–3 lines) appears here by itself
   when the visitor is signed in and has points to spend; otherwise a
   quiet link. Nothing else: no watch list, no unknown list, no conditions
   block, no tags.
2. **The four layers — for whoever wants to dig**, each a row with a one-line
   conclusion that expands in place (the overview stays where it is, and what
   it said is found again inside the layers, word for word, with its basis):
   - **事实 Facts** — what the request literally is and what was read or
     computed: the decoded call (function, arguments), the parties and their
     code, the fields; chain state as an RPC returned it is marked as such.
   - **模拟 Simulation** — what running it changed: outcome, balance and
     allowance changes, the position it ran at.
   - **声明 Declarations** — what third parties say: ERC-7730 descriptors and
     attestations, source channels, a token's own name, an explorer's profile,
     Elume's own lists.
   - **解释 Interpretation** — what is inferred: Elume's own inferences (a
     selector read as a function, an argument read as a deadline) and the AI's
     explanation with its citations.
   - plus **未知 Not known** — what could not be established, specific to this
     request first; the limits that hold for every simulation are one line.
     A statement lives in exactly ONE layer — the one its basis says (Verified /
     Rpc → Facts; Simulated → Simulation; Claim → Declarations; Inference →
     Interpretation; Inconclusive → Not known). Layers never borrow from each
     other: that is the product's promise ("四层证据不能互相冒充").
3. **Each layer is short.** Its header says the layer's conclusion in ≤ 12
   words; inside, the few rows that matter first, the rest behind one "more".
   A finding is shown in its layer, at the row it concerns — not in a separate
   list of warnings.

The core produces the overview and the layers as data (`Report.overview`,
`Report.layers`), with the same kind of invariants as the brief; the shell
renders. `brief` remains for API consumers until `overview` replaces it.

### Contract 6, amended (owner's reference, same day)

The overview answers three questions, in this order, and declines the fourth:

| Question                                              | What goes there                                                                                                                                                                                                                             | Evidence grade it shows            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 你要签署什么？ What are you signing?                  | the meaning of the request: what operation it authorises (`overview.what`)                                                                                                                                                                  | Fact or Interpretation             |
| 这次模拟会发生什么？ What happens in this simulation? | what running it on the stated chain state does, or that it fails and why (`overview.now`). For a permit, an order or any off-chain message there is NO on-chain change now: say that, and what the signature grants and its limits instead. | Simulation (or "not simulated: …") |
| 以后可能发生什么？ What may happen later?             | what this makes possible afterwards — for whom, how much, until when (`overview.later`); nothing is predicted                                                                                                                               | Interpretation                     |
| 这安全吗？ Is it safe?                                | fixed: Elume does not judge.                                                                                                                                                                                                                | —                                  |

Every statement carries one of three evidence grades, shown wherever the
statement is shown: **事实 Fact** (read from the request or the chain, or
computed; code that was verified), **模拟 Simulation** (what revm did on a
stated block state — conditional, not a promise), **解释 Interpretation** (what
an ABI, an ERC-7730 descriptor, a third party's declaration, Elume's own
inference or the AI says it means — always with its source and its
uncertainty). The four layers of the page are the four ways Elume works
(draft §4): 事实 holds Facts; 模拟 holds Simulation; 声明 and 解释 both hold
Interpretation — declarations of third parties in one, inferences (Elume's and
the AI's) in the other; 未知 holds what no layer established.

The AI's text is kept apart from deterministic results everywhere: its own
block, its own label, never inside the simulation line — above all when the
simulation failed, no ABI was available, the call is a DELEGATECALL, or the
request is an off-chain signature. Fluent prose must never read as a verified
outcome.

### Contract 6 in the core (round 17)

- `Report.overview: Overview { what, now, later: Option, flow, layers:
LayerCounts, complete }`. Each line is an `OverviewLine { id: OverviewId,
slots: [BriefSlot], conditions, basis, grade, as_rpc_returned, sources,
happens, point }`; ids, slots and conditions per the generated
  `OVERVIEW_TABLE` (`overview::overview_allowed`).
  - `what` (always): the request's action lines, like ones summed: sends of
    one asset from one owner are one `SendMany` (each `Amount.Give`, their
    `Amount.Total`, `Count.Members`); allowances of several tokens to one
    spender one `AllowMany` / `AllowManyUnlimited`; other, unlike actions
    are `Count.Others` (their rows are in the layers). A decoded call keeps
    the arguments the overview can name: an address the report names (the
    sender, a listed party), a time, a small count (an unsigned integer below
    65536 not named as an amount, price, fee or id); at most three.
    `happens: false` when `now` fails or does nothing yet ("is trying to").
  - `now` (always): the outcome (`Reverts` with the typed, decoded reason,
    `Refused`, `Skipped`, `Expired`, `NonceUsed`, `DomainMismatch`,
    `NotYetEffective`); else what the run does (`RunSucceeds`, the signer's
    balance changes as `Text.Change` rows, `Count.Changes`; `WhenExecuted`
    for a Safe signature: once executed, `OnlyOnceExecuted`); else for an
    off-chain signature `OffChainSignature` (nothing changes on chain by
    signing; the grant's limits as slots and conditions); else
    `NotSimulated { NotRun: NoNetwork | Pending | Failed | NotRunnable }`.
  - `later`: `MaySpendAllUntilRevoked`, `MaySpendUpTo`, `MayMoveOnlyAs` (a
    listed spender whose code matches: its role note), `NoLongerMay`,
    `MayControl`, `MayRunAsAccount`, `MayFill`, `MayUseSignature`; never
    stronger than Inference; absent when nothing follows, and under a
    failing outcome (except with `OnlyIfItBecomesEffective`).
  - The point (`point` on `later`, or on `now` when it concerns the run or
    there is no `later`): in order, control of an account changes; a
    DELEGATECALL to code elume does not list; an unlimited or all-assets
    permission to an unnamed / no-code counterparty; assets leave and
    (almost) nothing comes back; a minimum far below the run; an
    unidentified counterparty when value leaves; a domain or standing
    problem not already the outcome. Never generic; none if nothing
    qualifies.
  - `flow`: `FlowEdge { kind: Pays | Permits | Controls, from, to, asset,
amount, count, happens }`, summed per (kind, from, asset, to).
  - `complete`: every notable row is cited by the overview and the unknown
    layer holds nothing specific to the request.
- Grades: `Grade { Fact, Simulation, Interpretation }` from the basis
  (Verified, Rpc → Fact, Rpc flagged `as_rpc_returned`; Simulated →
  Simulation; Claim, Inference → Interpretation; Inconclusive → none), on
  overview lines, layer rows, gist items and brief lines.
- `Report.layers: Layers { facts, simulation, declarations, interpretation,
unknown }`, each `Layer { headline: LayerLine { id: HeadId, slots,
conditions }, groups: [LayerGroup { subject, essential, more }], generic
}`. A statement is every fact and finding of every section, every run row
  (balance change, movement, creation, storage), every grant, every decoded
  call (structured `args`, `descriptor: Option<bool>`), every card claim
  (code, source, name, proxy, profile), every descriptor rendering, and the
  gist's gaps: each a `StatementRef { key: (section, title, within, nth),
label, value, parts, basis, grade, as_rpc_returned, claimant, notable,
generic }`, in exactly the one layer its basis says. Subjects: the
  request, each call, each party, the run, each token. Essential: notable
  findings and whatever the overview cites, everywhere; facts: decoded
  calls, contracts' code, From / To / a non-zero Value / a set Chain ID
  and Nonce; simulation: the outcome, a decoded revert, the state read, the
  signer's balance changes; declarations: a descriptor's rendering, the
  called contracts' source standing and name; interpretation: the called
  function as an ABI names it; unknown: everything not generic. Headlines
  per the generated `HEAD_TABLE`.
- Invariants over every corpus and review report: `what`'s sources exist;
  `now` is the outcome whenever nothing takes effect; no on-chain change
  for an off-chain signature or a Safe signature before execution; a
  failing `now` ⇒ `what.happens` false, every flow edge not happening, no
  live `later`; Simulated ⇒ `InThisSimulation`; whose assets; a sum equals
  its members' sum; every overview source is found in a layer; every
  statement placed once, in its basis's layer, keys unique; nothing
  essential generic; the Simulation headline reverts iff `now` does;
  `complete` as defined.
- `brief` is still computed (its lines now carry `grade`; a bare object's
  "Broadcast" fact is an unknown line).

### Round 18 (the overview says the right thing, concisely)

- Generic, widened: every statement true of every run or request of its
  kind is `generic` (shown as one line): the run's modelled limits (fees,
  nonce and block; execution contexts; chain rules), the trust mode ("not
  verified locally"), "descriptor not attested", a registry or explorer not
  answering (profiles), a contract's missing ABI, the gist's gaps that
  restate a statement made elsewhere, "the request fails in simulation" (it
  is the outcome), and an implementation's statement as the proxy's.
  Specific unknowns are only: an undetermined standing (the signature
  section's unknowns, a blind signature), unread code, a missing network, a
  failed decode, a run that could not run or finish for this request, an
  unverified app-data document, an unknown function (only when nothing
  names the call). Over all 256 corpus and review reports: specific
  unknowns median 7 → 0, p90 12 → 2, max 15 → 6; `complete` 0 → 153.
- `what` is never graded Simulation: a line resting on the run (its
  sections, a token's events included) is grounded again on the request's
  statements (the decoded call, else the request's `To`), graded from them;
  the run's read-back moves to `now` (`Text.Title`, e.g. "Grants an
  allowance"). Invariant.
- `now.restates_what`: the run succeeded and shows only what `what` states
  (a payment: the signer's one change is the stated total of the stated
  asset; a grant or revocation: no balance change), with no `AmountsDiffer`,
  no other actions, no point. `NotRunReason::Inconclusive` for a run that
  reached what it cannot model.
- `later` for a payment to a recipient elume cannot identify (unnamed, or no
  code at the block): one `RecipientUnidentified` line; none for a listed
  party or the signer's own account. The point "assets leave and nothing
  comes back" is not raised for a request that only pays.
- Headlines: `CallsFunction` names the function with `Abi { by: NamedBy {
ElumeTable | SignatureDatabase | ChannelAbi | ReproducedAbi | ListedCode
} }` (elume's selector table names approve and the other functions its
  scan reads); `CallsUnnamed` only when nothing names it. `RunSucceeds`
  carries whose changes (`Account.Owner`) and to how many it pays
  (`Count.Members`); `Declared` the token claims (`Count.TokenClaims`);
  `Inferred` how many the overview cites (`Count.Cited`); the unknown
  layer's `NothingSpecific` when nothing specific remains.
- Overview amounts carry `value` (and `near` where the gist set it); times
  are `Time` slots with unix and UTC text (invariants).
- Which frame reverted: the inspector records, for a revert whose data
  reaches the top unchanged, the frame it came from
  (`CallResult::Revert.origin: RevertOrigin { address, code, depth }`); the
  simulation states "Reverted in" (per call), and error decoding tries that
  contract's ABI (and its implementation's) first.
- The chain directory's file is requested once per inspection and shared
  (the chain's name, every check's public RPC list, ERC-7730's chain info):
  `rpcs::directory_file`.
- `fixtures/review/showcase/`: the showcase's requests no corpus held
  (approve-permit2, permit2-signature, send-eth, send-usdc, siwe,
  uniswap-swap, uniswapx-order), recorded at their positions; they join the
  review invariants.

## Contract 7: Rabby's card on Onay's proof (owner: "learn Onay's essence and Rabby's friendliness")

**Onay's essence**: every statement is either checked here or labelled with
whose it is; the checking is visible (numbered steps, a one-line outcome each,
logs on demand); an unknown always comes with its reason; the review ends by
comparing with the wallet. **Rabby's friendliness**: one card per action, the
same shape every time; values are things, not sentences (token logo + amount,
counterparty avatar + name + a few small tags); label left, value right; a
note sits on the row it concerns. Elume combines them and adds what neither
has: what the signature makes possible later, an AI reading of the contract's
source that can be checked line by line, and incidents replayed in place.

The result page is therefore two parts, on one page:

1. **The card** (Contract 6's three answers, as rows):
   `内容` what is authorised — asset(s) with logo, amount, limit ·
   `对方` the counterparty — avatar, name or short address, tags from its
   profile and the lists (listed protocol · code matches / on <block list> /
   on no list · contract or no code · deployed N days before this block) ·
   `模拟` what the run did, or that it fails and why, or why there is none ·
   `以后` what it makes possible later.
   One title above (the action word or one short sentence). Every VALUE carries
   a small mark of its evidence grade (事实 / 模拟 / 解释) that opens the step
   it comes from. No prose paragraphs on the card.
2. **The steps** (draft §4's layers as numbered checks; each a row with its
   one-line conclusion, expanding in place, with its log):
   ① 请求与合约 (facts) ② 模拟 ③ 声明 (ERC-7730, lists, profiles, GoPlus)
   ④ 解释 (Elume's inferences, the AI's lines with their cites)
   ⑤ 与钱包核对. Not known items are stated inside the step they belong to,
   each with its reason.
   While checks run: the card appears at once from the calldata; steps light
   up as they finish.

A step's mark means only "this step established what it checks" or "it could
not, or there is something to read here" — neutral ink, never green/red, never
a statement about whether to sign.

Targets (docs/benchmark.md): understand-fast ≥ 22/24 (Rabby's score), verify
≥ 17/21 (Onay's); zero wrong statements in an expert blind test; every string
on screen is specific to the request or a label of ≤ 4 characters.

**For the showcase (snapshots must carry `overview`).** The card is drawn
only from the core's `Report.overview`; the shell no longer guesses one from
the brief or the gist. A snapshot (or a live report) without `overview` shows
the caption and the network chip, then the steps — no card. Every snapshot in
`src/lib/ui/showcase/snapshots` must be recorded with `report.value.overview`
(and the cards' `context.tags`, which the card's 对方 row shows);
`src/lib/ui/result/overview.spec.ts` fails on one that does not.

### Core gaps for the UI

The steps' digests (src/lib/ui/result/digest.ts) show only typed data; each
row below is left out, or taken from a statement by its key title, until the
core types it.

- **Labels in the present tense on a past block** — "{} allowance now ({})" says
  "now" for a read pinned to a past block (zh reads "读取时的额度"; en shows the
  core's label). Wanted: "at block N" in the label, or the block as a value.
- **UniswapX · the order's deadline** — `later = MayFill` carries no
  `Time.UsableUntil` for a UniswapX order, so 以后 cannot say until when.
- **③ headline with provider and list claims** — on a send to an OFAC-listed,
  GoPlus-flagged recipient, step ③'s headline reads "没有第三方对它作出声明"
  (`NothingDeclared`) although the list hit and the flags are third-party claims.

- **Lists settings · no catalogue** — /privacy#lists names the five shipped
  lists by id (`src/lib/ui/lists.svelte.ts` `LIST_IDS`) with titles and
  caveats written in i18n, because the core exposes `ListRegistry` only
  inside a finished report (`ListsView`). Wanted: the default `ListSpec`s
  (id, kind, publisher, licence, note) on the `ViewModel` before any
  inspection, so the settings page renders the core's list instead of a copy.
- **Lists settings · no validator outside the core** — a settings JSON the
  core refuses (`settings_error`) blocks every inspection, so the shell
  mirrors `is_https_url` and the known ids to drop what would be refused.
  Wanted: a pure `lists::settings` check the shell can call (or a
  `ListsChanged` that ignores an unusable field with a warning instead of
  refusing the inspection).
- **Lists settings · explorer profiles have no switch** — the settings carry
  only `disabled`, `token_lists`, `goplus`; Blockscout's profile reads
  (and Sourcify's `?fields=deployment`) are always asked, so /privacy says
  "no switch". Wanted: a `profiles: bool` (or per-provider) field if the
  explorer profile is to be optional, as GoPlus is.
- **① 地址档案 · why there is none** — `PartyContext.profile` is `None`
  both while the profile is still read and when it was never asked, with no
  reason; the UI falls back to the legacy `card.profile.status` (a chain
  with no known explorer: `NotAsked { "elume knows no explorer for this chain" }`, though
  the RPC half — code, nonce, balance — needs no explorer). The profile
  is likely never run because the chain is picked after the first
  inspection (profiles are planned with no chain and not planned again).
  Wanted: `PartyContext.profile_status` (NotAsked { why } | Pending | Read).
  Shown by: a bare transaction with no chain.
- **① parties · the sender has no card** — `Report.accounts` is empty for
  a bare transaction, so the signer (also an argument) gets no tags, profile or
  list check. Wanted: an `AccountCard` (with `context`) for every address
  the gist names, as the profiles already are.
- **① tags · a deployer's block-list hit** — added as `OnBlockList { list:
"<title> (its deployer)" }`: whose hit it is lives in the title's text.
  Wanted: `OnBlockList { …, whose: Party | Deployer }`. The core's order
  also puts `ListedProtocol` before `OnBlockList`; the UI keeps the core's
  order (a block-list tag is first only after a listing).
- **① views · pairing** — `CallViews` names its slot's label, not its
  section; the UI pairs a view with `Report.contracts[k]` by title prefix
  (as `call_views` does). Wanted: `CallViews.section: u32`.
- **① views · listed-token rendering** — `TemplateRow.text` and
  `TokenCallRendering.sentence` are English text (shown lang="en"); wanted:
  typed values (amount and unit, address, time) per row. The row's label is
  worded from `TemplateRow.role` and the sentence from `erc20_function` and
  the rows, but an `Amount` row has only `raw` and the text "unlimited in
  effect (115792089237316195…)": wanted `TemplateRow.unlimited: bool` (the
  core's 2^128 rule, as `GistAmount.unlimited`) so 无上限 is not read off the
  number in the shell. Shown by: /cases/curve-dns-approve-2022 (step ①,
  描述文件), /cases/send-usdc ("per Uniswap Labs Default: send 300 USDC to 0x…").
- **① views · ERC-7730 row warnings** — `DisplayRow.warning` is the
  formatter's English message ("Address name could not be resolved"); the
  core has its code (`UNKNOWN_ADDRESS`, `UNKNOWN_TOKEN`, `UNKNOWN_CHAIN`,
  `UNKNOWN_ENCODING`, `UNKNOWN_NFT_COLLECTION`, `UNKNOWN_BLOCK`) and drops
  it. Wanted: `DisplayRow.warning_code` (or a `RowWarning` enum) so the shell
  words it; the descriptor's own labels ("Approve", "Spender") stay its
  author's text. Shown by: /cases/approve-permit2, /cases/aave-borrow.
- **① views · array arguments** — a decoded array's `value` is "1 item" /
  "3 items" (English); its length is countable only from the child rows'
  `depth`. Wanted: `DecodedRow.len: Option<u32>` for arrays and tuples.
  Shown by: /cases/uniswap-swap (`inputs`), /cases/okx-swap-fails (`pools`).
- **Not established · signature unknowns and gaps** — `Signature.unknowns[].detail`
  ("Prices are not known here: compare what the order gives…", "Whether the
  spender is a known contract… is not checked here") and `Gist.gaps[].detail`
  ("The order gives 41 items together for one item paid…") are sentences;
  their titles are translated (brief/titles), the details are not. Wanted:
  an unknown kind (`PricesNotKnown`, `SpenderNotChecked`…) and a gap kind
  with its numbers (`ReturnNotSplit { given, paid }`). Shown by:
  /cases/kevin-rose-seaport-2023, /cases/pepe-permit2-batch-2024.
- **① contract · findings' details** — a contract finding's `detail`
  ("Selector 0x095ea7b3 is not in the ABI above. The call may reach code…")
  is prose under a translated title. Wanted: a finding kind with its values
  (`SelectorNotInAbi { selector }`). Shown by: /cases/eip7702-batch-approve-2025.
- **② simulation · earlier in the block** — the `Earlier in the block` fact's
  value is "not applied: the 69 transactions before it … (elume's RPC
  service: method not allowed; …)". Wanted: whether it was applied, how many
  transactions came before, and each provider with its error, as fields.
  Shown by: /cases/venus-update-delegate-2025.
- **① 余额 · native symbol** — `ChainOption.native_symbol` is set only for
  chain 1 and the directory's chain, so a balance on Base, Arbitrum… is
  shown without its coin. Wanted: the symbol (and decimals) for every
  built-in chain.
- **③ claimant of the context's statements** — the lists', GoPlus's and the
  profile's statements reach the layers with claimant `Other`, so step ③
  shows "Other · N statements". Wanted: `Claimant::AddressList { id }`,
  `GoPlus`, `ExplorerProfile`.
- **Lists · loading in the browser** — in headless runs the list files
  often end as `NotLoaded { "…: no answer in time" }` (the OFAC send on
  mainnet showed the block-list hit in one run and five unloaded lists in
  the next). Worth checking the timeout the core gives `Cached` reads.
- **⑤ digest gaps** — `DigestGap.why` / `covers` are English text (shown
  lang="en"); wanted: a reason kind (NoCalldata, NoTypedData…). Shown by:
  /cases/send-eth ("the call carries no calldata (a plain value transfer):
  ERC-8213 defines a Calldata Digest for non-empty calldata only").
- **① 请求 · what the envelope does not type** (round 16 typed the rest;
  digest.ts / model.ts read `Report.request` and `Report.chain`) — a
  signature's signer, verifying contract, primary type and domain fields,
  and a lone call's selector, are still picked from the facts by title;
  `RequestEnvelope.nonce` is `None` for a user operation although its
  `Nonce` fact is set (the compare step takes that fact). Wanted:
  `RequestEnvelope.signer` (a signature's), the user operation's `nonce`,
  and a typed EIP-712 domain. Shown by: /cases/userop, /cases/kevin-rose.
- **② 结果 · reasons as text** — `RunOutcome::Halted { reason }`, `Refused
{ reason }` and `Inconclusive { reason }` carry the core's sentence; the
  digest shows the kind only. Wanted: a reason kind (OutOfGas, a precompile
  not emulated…).
- **④ headline · whose ABI** — `Inference::CallNamed { by: ChannelAbi }` names
  no channel, and the Interpretation headline carries `PerChannelAbi` only
  sometimes (the replayed claim: "with the ABI Sourcify serves"; /cases/approve-permit2:
  none, so "with the ABI a source channel serves" although ③ says Sourcify).
  Wanted: `NamedBy::ChannelAbi { channel }` (or the condition always).
- **④ headline · signatures infer only `Other`** — a typed message's
  readings ("Seaport order", "Permit2 allowance", "What the descriptor says
  this does") reach the layer as `Inference::Other`, so ④'s headline can say
  only "Elume's own reading of the request" (/cases/kevin-rose,
  /cases/permit2-signature, /cases/uniswapx-order). Wanted: an inference kind
  for what a signed message is read as (its primary type, by which
  template).
- **① 源码 · an implementation's sources** — `ProxyCard.implementation_source`
  has no basis of its own; the digest grades a channel's word on them as a
  claim, and reproduced ones by the proxy card's `source_basis`. Wanted:
  `implementation_source_basis`.
- **① 余额 · decimals** — a profile's coin balance is written in the chain's
  typed decimals (`Report.chain.native`, `ChainOption.native_decimals`), and
  in 18 when neither is set (Arbitrum's `Report.chain.native` is `None` in
  /cases/radiant-2024-arbitrum).
- **Round 17 in the core, not yet generated** — rust/ has `OverviewId` /
  `HeadId` `RunChangesControl` and `RunGrants`; when the types regenerate,
  brief.spec fails until both locales word them (by design: no table id
  renders the core's text).

### Core round 16 after the lists (headlines as conclusions; typed data for the steps)

- Layer headlines say what, not how many. `Declared` carries
  `BriefSlot::Declared { what: Declaration }`: `Descriptor { standing:
Registry { attested } | SelectorTemplate | ListedToken | NoneRegistered |
NotRendered }`, `Sources { standing }` (the called contract's),
  `Name { name, identity }` (a claimed name), `Lists { coverage, on, blocked
}`, `TokensNameThemselves { count }`, `ExplorerProfiles { parties }`;
  `Inferred` carries `BriefSlot::Inferred { what: Inference }`:
  `CallNamed { name, by: NamedBy }`, `ReadFromSelector`, `RequestKind`,
  `RunReading`, `Other { count }`. `Count.Statements` / `Count.Cited` stay
  as numbers only. HEAD_TABLE updated; invariants: a `Declared` headline has
  a declaration, an `Inferred` one an inference. Each Interpretation row
  carries its `inference` kind.
- The run's outcome row names a decoded custom error, selector kept
  ("reverts: custom error NothingToClaim() (0x969bf728, as the ABI a source
  channel serves of 0x99de… defines it)"); it stays in the Simulation layer
  (basis Simulated) and is graded by the weaker basis (`also_rests_on`: the
  ABI's). Invariant: a row's grade is that of the weaker of its bases.
- `overview.what` carries no `NotStatedWhetherSent` (the Facts layer's
  "Method: not stated" says it) and no `NotOnThisState` beside a failing
  `now`: whether it happens is `what.happens` with `now` (invariant).
- Lists feed identity: `PartyKnown::OnList { lists, publishers }` for a
  party an allow or token list names and nothing names better (unnamed, or
  only a channel's name); `BriefId::CounterpartyOnList`, basis the list's
  claim (never a fact). elume's table with a code-hash match and reproduced
  sources stay the stronger statements; a block-list hit stays a fact about
  the list.
- A layer group shows at most `MAX_ESSENTIAL` (3) essential rows (cited
  first, notable next); the rest lead `more`. The gist's gaps that restate
  a report statement are not separate statements (a line citing such a gap
  cites that statement).
- `later` for a named delegate (Venus): `MayActAsDelegate`. Point rules
  added: (4b) part of the proceeds or payments go to others; (8) calldata
  not encoded canonically (also from a listed protocol's quiet section).
  Lines cite what they restate: a grant's `UsableUntil` cites "The allowance
  never expires"; a RunCodeAs `what` cites the DELEGATECALL findings; the
  point "almost nothing comes back" cites "Payments to others". "Arguments
  this rendering does not show" is not notable (a descriptor's display
  limit, in Declarations). Bybit's "Domain has no chain ID" / "Not bound to
  a chain" stay notable and uncited: its overview is not `complete` (the
  explanation covers them); Kevin Rose's and Pepe's / permit2-signature's
  remaining gaps are specific unknowns ("What the items are worth", "Who the
  spender is").
- Typed data for the steps: `Report.request: RequestEnvelope { method
(None: not stated), broadcast: Sent | SignedOnly | NotStated, from, to,
value_wei, chain_id, data_len, nonce, calls }`; `Report.chain:
ChainIdentity { id, name, source: Elume | Directory, native: NativeCoin {
symbol, decimals } }`; `ChainOption.native_decimals`;
  `SimulationSection.outcome: RunOutcome { Succeeds | Reverts { call,
revert: RevertKind, text } | Halted | Refused | Inconclusive }` and
  `gas_used`; `ContractCard.compiler`; `SourceStanding::Reproduced {
channel }`; `ReadableSection.basis` / `claimant`. The party statements'
  labels (`code`, `source`, `name`, `proxy`, `profile`, `age`, `deployer`,
  `lists`) are core titles (`card_label`).
- Typegen refuses two Rust types sharing a name (walking the Inspect app's
  shapes and its effects' operations) and fields named like a TypeScript
  reserved word in unions as well as classes.
- Left: Universal Router `V4_SWAP` params are not decoded: the actions are
  named (`SWAP_EXACT_IN_SINGLE`, `SETTLE_ALL`, `TAKE_ALL`, …) but each
  action's `params[i]` (`ExactInputSingleParams { PoolKey { currency0,
currency1, fee, tickSpacing, hooks }, zeroForOne, amountIn,
amountOutMinimum, hookData }`, `ExactInputParams { currencyIn, PathKey[]
path, amountIn, amountOutMinimum }`, the exact-output pair, `SETTLE_ALL {
currency, maxAmount }`, `TAKE_ALL { currency, minAmount }`, `TAKE_PORTION
{ currency, recipient, bips }`, `SWEEP { currency, recipient }`) stay
  bytes, so a V4 swap has no tokens, amounts or bounds in the gist.

### Core round 17 (the showcase read as a user)

- A payment to a recipient elume cannot identify has no `later` and no
  point (`OverviewId::RecipientUnidentified` removed): nothing can still
  happen after it, and the party's own row says unlisted or no code.
- Control lines name whose account (`Account.Owner`, never the signer's
  when the request acts for a Safe or another owner) and what is handed
  over (`BriefSlot::Control { control: ControlKind }`, the contract as
  `Party.Target`): RunCodeAs, HandControl, NameDelegate, DelegateAccount,
  MayRunAsAccount, MayControl, MayActAsDelegate, RunChangesControl.
- A storage write that changes which code an account runs or who
  administers it (a Safe's slot 0, EIP-1967 implementation / admin / beacon)
  is `now = RunChangesControl` and the run's headline `HeadId::
RunChangesControl`, with `BriefSlot::ControlWrite { write: ControlWrite {
account, slot: ControlSlot, before, after } }`, graded Simulation.
- Each condition once per overview (`what`, then `now`, then `later`);
  `AssetsBelongTo` only on a line that moves or grants assets (invariant).
- An order of several groups: `what` carries `BriefSlot::Gives { items:
[GiveItem { asset, count, amount }] }` (what it gives, by collection),
  `Count.Items` (offered items) and `Count.Consideration` (items it asks to
  be paid); `later = MayFill` carries the same `Gives` and `Time.UsableUntil`
  (the order's end).
- A group of payments: `BriefSlot::Payments { payments: [Payment { amount,
to, to_signer }] }` beside `Amount.Total` and `Count.Members` (the members'
  amounts are no longer `Amount.Give` slots).
- `AllowManyUnlimited` carries one `Amount.Permitted` with `unlimited`.
- An NFT that leaves or arrives in the run is a change of `now`
  (`Text.Change`, counted); invariant: a send whose run moved the asset never
  reads "no change".
- An approval's run: `now = RunGrants` (the grant read back, with its asset,
  amount and spender) and `HeadId::RunGrants`.
- Hindsight: provider and list statements carry `answered_at` (a list's
  fetch time, where known) and, when the inspection reads a past block,
  `answered_after_block: Some(N)` ("answered today, not at block N"); a
  block-list hit is then not the overview's point. GoPlus flags are typed:
  `GoPlusFlag.kind: GoPlusKind` (17 known flags, `Other { name }`).
- Declared headline: what is declared leads (sources by whom, a claimed
  name, list hits); a descriptor only where one exists; `NothingDeclared`
  carries no slots.
- An unlimited grant to a spender created `RECENT_DAYS` (30) or fewer days
  before the block and on no list: the point `BriefId::
NewUnlistedCounterparty` (`Count.AgeDays`, the lists' coverage), from the
  profile's age and the lists.

### Core round 18

- Control changes by event: the run's logs are read for OwnershipTransferred,
  OwnershipTransferStarted, AdminChanged, Upgraded, BeaconUpgraded,
  RoleGranted / RoleRevoked and a Safe's AddedOwner, RemovedOwner,
  ChangedThreshold, ChangedMasterCopy (ChangedSingleton), EnabledModule,
  DisabledModule, ChangedGuard (ChangedModuleGuard), ChangedFallbackHandler
  (`SimulationSection.control_events: [ControlEvent { emitter, event:
ControlEventKind, before, after, role, basis }]`, basis Simulated "by the
  event the contract emitted (its own statement about itself)"; events of a
  contract the run created are its setup, not a change). `ControlWrite` is
  now `{ account, slot: Option<ControlSlot>, event:
Option<ControlEventKind>, before: Option, after: Option, role: Option }`:
  a slot write, an event, or both (the write confirming the event). Either
  makes `now = RunChangesControl`. Statements: section
  `SimulationControlEvents` (by event, within the emitter).
- A revocation's run is `RunRevokes` (and `HeadId::RunRevokes`), with the
  spender and the allowance read back as a typed zero `Amount.Permitted`.
- Typed data's Facts headline: `Text.PrimaryType`, `Party.Verifier` (named
  from its card), and for a Safe transaction `BriefSlot::InnerCall { call:
InnerCall { operation: CALL | DELEGATECALL, target, function, by } }`.
- Under a DELEGATECALL a call named by a signature database or elume's table
  is `Inference::SelectorUnderDelegatecall { signature, by }` (the selector
  matches that signature; the code that runs is the target's), and the
  run's reading leads the Interpretation headline.
- Bytes after a complete canonical encoding are the fact "Bytes after the
  arguments" ("N bytes follow the arguments: they change no decoded
  argument, and the called contract can read them"), not a risk; encodings
  that change what is decoded stay risks.
- A request calling the signer's own account delegated under EIP-7702:
  `what` carries the delegate (`Party.Delegate`, named from its card).
  `NewUnlistedCounterparty` fires on a bound when the creation is not found:
  `Count.FirstSeenBlocks` (blocks since the first transaction seen, on
  Ethereum within 30 × 7200 blocks), said as a bound.
- A user operation's account (`Sender (smart account)`) is the signer the
  lines name. An unnamed asset (an NFT collection) is named from its
  contract's card, and the run's change of it carries the same `Asset.Give`.
- Orders: `Count.ConsiderationToOfferer` / `Count.ConsiderationToOthers`
  beside `Count.Consideration`; the generated `COUNT_MEANING` says what each
  count role counts (`Items`: offered items; `Consideration`: items asked to
  be paid).

### Core round 19 (additions only)

- Every SafeTx Facts headline carries its `InnerCall`, read from the message
  (`to`, `operation`, `data`): the function as the target's ABI names it,
  else the signature database's candidate (`by: SignatureDatabase`), else
  elume's table. A SafeTx's verifying contract is named a Safe: "Safe
  <version>" from its proxy's singleton (slot 0, a published Safe
  singleton) or its own VERSION(), else "Safe" on its getOwners() answer,
  else on the request's type (basis Inference) — never "Proxy".
- The point "(Part of the) proceeds go to another address" carries
  `BriefSlot::Proceeds { items: [Proceed { asset, amount, to, share_bps,
share_ppm }] }` from the order's outputs (decimals from the order's asset
  or elume's token list).
- `PartyTag::ProviderFlag { provider, flag: GoPlusKind, answered_at,
answered_after_block }`: GoPlus's flags as typed tags, marked when the
  inspection reads a past block.
- `Overview.changes: [BalanceChange { account, is_signer, asset, sign: In |
Out, amount, token_id, basis, source }]`: every balance and ownership
  change of the run, the asset as `what` names it.
- `Payment.confirmed` / `GiveItem.confirmed: RunConfirmation { AsStated |
Differently { observed } | NotObserved | NoRun }`; invariant: a member
  confirmed as stated has the matching movement among `changes`.

### Core round 19 (lists), additions

- A party elume lists with its code on file (`ListedProtocol { code:
Matches }`) carries no `OnNoList` tag (its lists' rows stay in the layers).
- Party statements carry `StatementRef.provenance: Provenance { provider:
Blockscout | Sourcify | GoPlus | TokenList | ListPublisher | Rpc, host,
publisher, list }`.
- `AddressProfile.creator_difference: CreatorDifference { deployer (the
creation transaction's sender, per Sourcify), creator (the address that
ran the creation, per Blockscout), creator_was_called }` beside the
  sentence in `differences`.
- `CallViews.names_from: NamesFrom { Descriptor | TokenList |
SelectorTemplate | AbiReproduced { channel } | AbiByChannel { channel } |
ListedCode | SignatureDatabase | Unnamed }`.
- The token list was already asked for as a `CachedGet` list file, like the
  other lists (`lists::wanted` → `CachedGet`); a test now holds it there.

### Core round 19 (typed gaps), additions

- `AddressProfile.address_kind: AddressKind { Eoa | NoCodeYet | Delegated |
Contract }` (no code with a nonce above 0: an EOA; no code and nonce 0 or
  unread: no code yet, possibly counterfactual) and `address_kind_basis`.
- `ProfileGap.reason` and `ProfileStatus::{NotAsked, NotAnswered}.reason:
GapReason { NotAnsweredYet | NoAnswer | ErrorStatus | RpcNull | NoRecord |
ChainNotCovered | SwitchedOff | SkippedForBudget | NotRead }`; GoPlus
  switched off in the settings is now a gap (`SwitchedOff`).
- The typed-data Facts headline of a SafeTx carries `BriefSlot::SafeVersion
{ safe: SafeVersion { version, rests_on: SingletonAtSlot0 | VersionCall |
GetOwners | RequestTypeOnly, basis } }`.
- `later` for allowances of several tokens names every token.
- The brief table declares `Proceeds` on `Finding` (the id the UniswapX
  point carries); invariant: a point's slots are its id's.
- `SimulationSection.attempted: [AttemptedMovement { call, token, from, to,
amount_raw, transfer_completed, basis }]`: the ERC-20 transfers and
  transferFroms a failing call's frames attempted (the inspector reads each
  call's input). The replayed claim attempts none: it reverts with
  NothingToClaim before any transfer, so its payout stays unstated.

### Core round 20 (calls elume has no reading for)

- `what` is what the request asks: for one call to a contract whose function
  elume has no reading for (not in its selector table, not an ERC-20 /
  ERC-721 transfer, not a listed protocol it reads), a line resting only on
  the run (a Swap, a Receive the run's balance changes suggest) never
  becomes `what`; `what` is `CallFunction` (named by whose ABI, with
  `PerChannelAbi`), else `CallUnknown`, and the run's changes are `now`
  (every change of the signer, as `Text.Change`).
- `overview.complete` is false whenever `what` is Unclear, CallUnknown,
  CallFunction or CallAs (the overview names the call, not what it does).
- `CallFunction` picks up to three arguments: addresses first (noted when
  the signer or a party the report names), then amounts, then other
  scalars; never bytes or strings; a struct's first-level fields as
  `struct.field`. (No unit is attached to an amount yet.)
- A proxy whose own sources give a generic proxy name (AppProxyUpgradeable,
  InitializableImmutableAdminUpgradeabilityProxy, TransparentUpgradeableProxy,
  ERC1967Proxy, …) is named by its implementation's contract name
  (`ContractCard.name`, basis saying so), its own kept as
  `ContractCard.proxy_name`; elume's table still wins.
- `fixtures/review/trial/`: Lido submit, Aave borrow and
  setUserUseReserveAsCollateral, okx-swap-fails, utb-swap-fails, recorded
  at their positions; they join the review invariants.

### Core round 21 (descriptor-driven `what`, typed details; additions only)

- `OverviewId::DescribedCall`: a call elume has no model for (`what` would
  be `CallFunction` / `CallUnknown`) that exactly one registry ERC-7730
  descriptor renders for that contract and chain (the call view's
  `names_from: Descriptor`, `DescriptorView::Registry`), and whose section
  has no contradiction or misread: `what` carries
  `BriefSlot::Described { call: DescribedCall { intent: AuthoredText,
interpolated: Option<AuthoredText>, function_name, format_key, provenance:
DescriptorProvenance { owner, legal_name, url, path, attested, view,
section } } }` (`AuthoredText { text, author: TextAuthor::
DescriptorPublisher { owner } }`: the publisher's words, shown attributed,
  never translated), `BriefSlot::Fields { fields: [DescribedField { label,
path, value: DescribedValue, warning: Option<RowWarning> }] }` with
  `DescribedValue::Amount { asset, amount, decimals_from: DecimalsFrom
(TokenContract | ChainDirectory | DescriptorMetadata) } |
AmountUnresolved { raw, asset } | Address { address, note, note_basis } |
Rendered { text, format }`, `BriefSlot::Undisplayed { args:
[UndisplayedArg { arg: GistArg, why: HiddenByDescriptor | NotShown }] }`
  (the decoded arguments the descriptor does not show, with their values),
  `Text.Function`, `Party.Target`. Graded Interpretation (the descriptor's
  claim); `complete` stays false. Lido submit: "Stake 1 ETH" per Lido DAO
  (1 ETH, `@.value`, decimals from the chain directory; `_referral` hidden);
  Aave borrow: "Borrow", 50 USDT by address, decimals from the token itself,
  the debtor the signer, `referralCode` hidden; Aave collateral: "Manage
  collateral", the asset an address, `false` as rendered. Invariant: a
  `DescribedCall` has a call view with `names_from: Descriptor` for its
  target; its amounts are never raw.
- The rendering carries its typed values: `DisplayRow.{warning_code:
RowWarning, path, typed: RowValue (Amount { raw, decimal, symbol, decimals,
decimals_from, native, token, threshold_message } | AmountUnresolved {
raw, native, token } | Address { address })}`; `DisplayView.{
declared_intent, interpolated_intent, format_key, publisher:
DescriptorPublisher { owner, legal_name, url, contract_name }, hidden,
unshown }`; `DescriptorView::Registry.owner` is now set.
- Allowances granted together: `later` carries `BriefSlot::Allowances` with
  the members of `what` that have not expired (none: no `later`), and is
  `MaySpendAllUntilRevoked` only when each is unlimited and never expires,
  else `MaySpendUpTo` (r08: USDT capped at 1, WETH expired → `MaySpendUpTo`
  with USDT only). Invariant.
- A database name whose arguments cannot fit the calldata (a zero-argument
  name with bytes after the selector) decodes nothing: no call view, no
  decoded call, no line names it (r20: `CodeIsLaw…` nowhere). Invariant.
- `HeadId::NotEffectiveNow` with `BriefSlot::Outcome { now: OverviewId }`:
  the simulation headline for a run that does nothing now (a nonce used,
  expired, skipped…), never "succeeds, no change". Invariant: the
  simulation headline agrees with `now`. Run headlines carry `now`'s typed
  `Balance` / `BalanceUnread` slots (an NFT's change by collection and token
  id), beside `Text.Change`.
- A `HandControl` point carries `Account.Owner` (whose control: the Safe's,
  r10). Every line or point with `NoCodeAtThisBlock` carries
  `BriefSlot::NoCode { address }`. Invariants.
- A failing run: `now` carries `BriefSlot::Compared { compared:
ComparedAmounts { argument, argument_raw, received_raw, asset,
short_by_raw, basis, argument_basis } }` when the decoded call has one
  least-return argument (`min…return/out/receive`) and the run's completed
  transfers before the revert gave the signer exactly one token (OKX:
  `minReturn` 128812731, received 127937824 USDT raw, short by 874907).
- userOpHash for EntryPoint v0.6 (`UserOperation.v06: Option<PackedFields>`,
  the gas fields in v0.7's words), on the inspection's chain when the
  operation states none; checked against v0.6's own getUserOpHash.
- A restricted Seaport order's zone is profiled; one with no code at the
  block read is the risk "The order's zone has no code"
  (`StatementDetail::ZoneWithoutCode { zone, block }`).
- `Fact.typed` / `Finding.typed: Option<StatementDetail>` and
  `StatementRef.typed` (the same, on the layer rows): `SignInUriHost`,
  `SignInResourceHosts`, `SignInNoExpiry`, `SignInLongExpiry` (RFC 3339
  times and unix seconds), `TypedDataOtherChain`, `PastDeadline` (an expired
  allowance or deadline: label, token, its time, the block and its time),
  `DelegatecallTargets`, `InitCode { bytes }`, `NoDatabaseNameFits {
selector, candidates }`, `ZoneWithoutCode`, `NoCodeAt { role, address,
block }`, `EarlierInBlock { applied, transactions, accounts,
storage_slots, block, why_not }`, `AllowanceAtBlock { spender, token,
amount_raw, expiration_unix, block }` (hindsight: the block the allowance was read at),
  `ProxyReadingsDisagree { channel, channel_kind, channel_implementations,
elume_implementation, elume_block, when: ReadingsWhen
(ChannelTodayElumeAtPinnedBlock | BothNow | Unknown) }`.
- Profile holdings: `TokenHolding.markers: [HoldingMarker]`:
  `OnNoList { lists }` (no token list loaded for the chain names its
  address) and `LikeListed { held_symbol, listed_symbol, listed_token, list,
likeness: Same | CaseDiffers | HiddenCharacters | LookAlike }` (its
  symbol like a listed token's at another address).

### Core round 21b (additions only)

- `SignRequest::Authorization(BareAuthorization { authorization, shape:
AuthorizationShape (Tuple | ListOfOne | WalletSignAuthorization), signer
})`, `Strategy::Authorization`, `SignMethod::WalletSignAuthorization`
  (`wallet_signAuthorization`, params `[tuple]`, `[address, tuple]` or
  `[tuple, address]`). Read from a bare `{chainId, address, nonce}` (with or
  without `yParity`/`v`, `r`, `s`), a bare `{authorizationList: [one]}`, or
  the method. `what = DelegateAccount` (Party.Delegate), `now =
OffChainSignature`, `later = MayRunAsAccount`; the delegate is probed as
  the 7702 transaction path does ("Delegate (EIP-7702)"). Facts: the tuple,
  its nonce, "Authorization hash (EIP-7702)", the recovered signer
  ("Authorization 1 signed by"; also `RequestEnvelope.from`). Findings:
  chain ID 0 (`StatementDetail::AuthorizationAllChains { delegate }`); the
  nonce against the signer's account nonce from its profile
  (`AuthorizationNonce { signed, current, standing: NonceStanding
(AlreadyUsed | UsableNow | UsableInOwnTransaction | LaterNonce |
NotDetermined), block }`; not determined when the tuple is unsigned and
  no account is named). Recorded: blind4 `r25-eip7702-bare-authorization`.
- Recorded: blind4 `r09-seaport-nft-for-1wei-zone`, a restricted order whose
  zone has no code (`ZoneWithoutCode`).
- Cost: the signer's own profile (on-chain reads only: block header, code,
  nonce, balance) and a restricted order's zone run as profile commands
  beside the checks and the run, never before the card or the simulation;
  a read that fails is a typed profile gap. Counted in the replays: +4 RPC
  requests in one parallel round per inspection whose signer is not already
  a profiled party (blind4: 756 → 788 over 14 inspections; trial: 380 →
  400 over 5), 0 otherwise; still at most `MAX_PROFILES` (4) per inspection.
- Fix: `what` no longer depends on whether the run can pay. A run that does
  not complete (refused for funds, reverted) leaves the gist's fallback
  items, among them the call's `value` as a Send to the contract; for a
  contract call that Send became `what` (Lido submit from an unfunded sender
  read "send 1 ETH"). The value of a contract call is never a plain send in
  `what` (the gist keeps it); invariant `what_does_not_depend_on_whether_
the_run_can_pay` replays trial, blind4, showcase and replayed with the
  sender's balance answered as zero.
- Typed: `StatementDetail::DelegationAssumed { delegate }`, `OtherEvents {
logs }`, `RegistryUnread { reason }`;
  `DescriptorView::NoDescriptor.reason: Option<NoDescriptorReason
(NoneRegistered | NoCodeAtAddress)>`. `StatePosition` already carries its
  values (`parent_block`, `block`, `index`, `applied_earlier`); profile
  status and gap reasons were typed in round 19 (`GapReason`).

### Core round 21c (showcase regressions, follow-ups; additions only)

- A user operation is judged unread by the calls its account forwards
  (its sections "… › call N"), not by its account's own `execute`: a
  forwarded ERC-20 transfer is read, and the run's Send is `what` again
  (was `Unclear`). An unread operation's `what` is the call to its account
  (`CallUnknown` / `CallFunction`, from "Sender (smart account)"), never
  `Unclear`. Invariant: `what` is never `Unclear` when the gist leads with a
  modelled item.
- `ground`: a line resting on the run stays an Inference only for a call
  elume has no reading for (or when nothing in the request states it); a
  read call rests on its decoded call (send-usdc, bayc: the ABI's Claim), a
  plain value send on the request's To and Value (send-eth: Fact).
- `unnamed` is settled once over the whole report (gist, brief, overview,
  flow, changes): an asset named anywhere in the report is named everywhere
  (its symbol, identity and their standing copied), so `unnamed` is the same
  for one address in one report. Invariant.
- A described field's address that is the signer carries no
  `UnknownAddress` warning; its token is named by elume's token list where
  it lists it (`from_list`), as every other asset.
- `ArgNote::InferredAmount { asset, amount }` (note_basis Inference): the
  least-return argument `Compared` pairs, in the unit of the token the run
  paid out (OKX: `minReturn` 128.812731 USDT, at least).
- `DescriptorProvenance.{file, registry: DescriptorRegistry (Official),
via_implementation}` beside `path`.
- `StatementDetail::RunEnvironment { own_header, time_shift_seconds, rules,
chain, rules_are_ethereums }` ("Fees, nonce and block"),
  `OrdersRefused { tried, named_controllers, named_controllers_tried }`
  ("Orders from another address"); the transaction path's chain-0
  authorization carries `AuthorizationAllChains`.
- A bare authorization's hash is a comparison digest (term
  "EIP-7702 authorization hash").
- `what_does_not_depend_on_whether_the_run_can_pay` also covers the benign,
  permits, delegations and userops corpora (the incidents' harness aliases
  pinned answers and overlays traced state: not covered).

### Core round 21d (additions only)

- A descriptor row's "address name not resolved" warning is dropped where
  the row is built when the address is the signer's own (`DisplayRow` and
  the `Fields` slot then agree; invariant: a described field's warning is
  its display row's `warning_code`).
- `ArgNote::InferredAmount { asset, amount, because: InferredFrom
(RunMovedExactly { sign } | LeastReturnCompared) }`: an unmodelled call's
  uint argument (at least 1000 raw units) equal to exactly the raw amount of
  one token the run moved from or to the signer (the attempted transfers of
  a run that reverted), never when two tokens moved that amount; in the
  token's units where its decimals are known (elume's list, the run's
  reads: `SimulationSection.tokens: [RunToken { token, symbol, decimals }]`),
  else in raw units (`amount.raw`). OKX's `amount` is 4000000000000000000000
  raw units of 0x1b37…: a reverted run reads no token's decimals. Invariant:
  an inferred amount is its argument's raw value.
- After a run whose call fails, the tokens of its attempted transfers (at
  most 4) get their `symbol()` and `decimals()` read in the same post-run
  probe batch as a completed run's (the token's own claim); if that batch
  fails, it runs again without them, so the result is never lost.
  `SimulationSection.tokens` is filled for failed runs too, and
  `AttemptedMovement.{symbol, decimals}` carry them. OKX's `amount` is now
  4000 NAORIS (`symbol_is_claim`). Cost in the OKX replay: +6 RPC requests
  (the token contract's account and 3 storage slots) inside the existing
  probe stage, before the result: not after it.
- A transaction first in its block: `ReadAt.before_index` (its index); the
  "Read at" fact and `StatePosition.sentence` no longer say earlier
  transactions are not applied, and `applied_earlier` is false at index 0.
- `RpcRefusal { endpoint, kind: RefusalKind (UsageLimit | MethodNotOffered |
StatePruned | AnswerTooLarge | Timeout | Other), message }`, classified by
  code and phrase (`refusals_in`); on `StatementDetail::EarlierInBlock.
refusals` (the trace of the block's earlier transactions refused).
- Showcase approve-permit2: a new source, index 0 in its block, recorded.

### Core round 22 (the round-5 blind test and review 6; additions only)

- Review 6, finding 1: a registry descriptor is bound through a proxy's
  implementation only when elume read the implementation itself (an
  EIP-1967 / EIP-1822 / ZeppelinOS slot, or a minimal proxy's code), never
  from the contract's own `implementation()` / `masterCopy()` getter, and
  only when the implementation's code does not DELEGATECALL in turn
  (`ContractCheck.implementation_delegates: Option<bool>`, new). Otherwise
  no descriptor is bound and `what` stays `CallFunction` / `CallUnknown`.
  Regression tests `review6_tests.rs`.
- Review 6, finding 2: `value::MAX_DECIMALS` (77) and `usable_decimals`;
  descriptor `metadata.token.decimals`, a `unit` format's `decimals` and a
  chain directory's `nativeCurrency.decimals` above 77 are refused where
  they enter; `with_decimals` is total (`12345e-70000`). Fuzz:
  `clear_signing::tests::hostile_descriptors_and_directories_never_panic`.
- One source of truth (`inspect/agree.rs`, run after the overview):
  `brief.when` is `Never` only when `overview.now` fails, graded; a
  reverted EIP-7702 transaction whose authorization applies is
  `OnInclusion`, its `DelegateAccount` line without `NotOnThisState`,
  `what.happens` true and the `Controls` flow edge happening; a run the
  EntryPoint refused (then ran without it) is `NotDetermined`, its line an
  ungraded unknown, `now = Refused` ungraded; `When::IfSubmittedTo {
contract }` (new) for typed data with a verifying contract and for a
  32-byte `personal_sign` payload; an expired allowance carries
  `BriefCondition::AlreadyExpired { at }` (new) on its grant and
  consequence lines, never leads, never feeds `later`, and Permit2's
  "Unlimited Permit2 allowance" statement says it expired; graded lines
  leave `brief.unknown` (to `watch`, or into the lead they restate), "Broadcast"
  is ungraded; one watch line per finding, its contracts as `Party.Target`
  slots and `Count.Contracts` (new). Invariant over every review set and
  replay corpus: `agree_tests::the_summaries_agree_with_the_overview_everywhere`.
- EIP-3009: `GistKind::AuthorizeTransfer` / `CancelAuthorization`,
  `BriefId` and `OverviewId` of the same names, `later =
MayTransferWithSignature`; slots `Asset.Give`, `Amount.Give`,
  `Party.Recipient`, `Party.Caller` (new; ReceiveWithAuthorization),
  `Account.Owner`, `Time.UsableFrom` (new) / `Time.UsableUntil`,
  `BriefSlot::AuthorizationNonce { nonce, used: Option<bool> }` (new; from
  `authorizationState` at the block), `BriefCondition::AmountIsWholeBalance
{ block }` (new; from `balanceOf(from)`); the domain against the token's
  `DOMAIN_SEPARATOR()`. Typehashes checked in USDC's FiatTokenV2_2 code.
  `GistItem.usable_from`, `GistItem.caller` (new, optional).
- Typed data elume has no model for: `OverviewId::DescribedMessage` (the
  registry EIP-712 descriptor's reading, `Described` / `Fields` slots,
  graded as the publisher's), else `OverviewId::SignForContract` when the
  domain names a verifying contract (never "moves nothing"); Safe's
  `SafeMessage` is `OverviewId::ApproveSafeMessage` with `Count.Threshold`
  and `Count.Owners` (new) read at the block; its 32-byte inner message
  "Data may be a hash" is the point.
- Authority grants: `SimulationSection.approval_events: [ApprovalEvent {
token, owner, spender, amount_raw, for_all, basis }]` (new); a run that
  moved none of the signer's assets and whose last approval from the
  signer stands is `now = RunEmitsApproval` (new, graded Simulation,
  `BriefCondition::PerTokenEvent { token }`, new), with `later`
  `MaySpendAllUntilRevoked` / `MaySpendUpTo` as an inference when nothing
  else follows; no `NoMovement` item for a non-standard call whose token
  emitted the signer's approval. Models (`permissions.rs`, sources cited):
  Comet `allow` / `allowBySig` (CometExt), Morpho Blue `setAuthorization` /
  `setAuthorizationWithSig`, Aave V3 `approveDelegation` /
  `delegationWithSig`, each `NameDelegate` (`later = MayActAsDelegate`).
- D: a sign-in's fields are read by position (`report::siwe_fields`), hosts
  only for http(s)/ws(s) URIs (`report::uri_host`: backslash, user info,
  IPv6); a long expiry is 365 days of RFC 3339 time; the URI's other host is
  `Text.UriHost` (new) on `what` and the point; the "not parsed" wording
  only when it was not. A proxy created in the run whose implementation slot
  is set from zero is the fact "Account created with its implementation",
  not a control change. Precompiles (`contracts::precompile`: 0x01–0x0a,
  BLS12-381 0x0b–0x11 on Ethereum, P256VERIFY 0x100 on 1 / 10 / 8453 /
  42161 / 137): the card's fact "Precompile" (`StatementDetail::Precompile
{ address, name }`, new) and `BriefId::Precompile` with
  `BriefSlot::Precompile { address, name }` (new), never "no code".
- E: chain-0 authorizations say a zero address clears the delegation
  everywhere and that the delegate was looked up on the request's chain
  only; a uint32 time's largest value (CoW `validTo`) is a date (2106),
  not never; "One owner can act alone" when a Safe call leaves threshold
  1; `Note::DuplicateKeys { keys }` and `Note::HiddenCharacters {
code_points }` (new) as findings; a proxy read at a past block is
  described "as it was at the block read".
- Recorded: `fixtures/review/blind5/` (20 cases, `record_blind5_replays`,
  `ELUME_RECORD_BLIND5=1`, `ELUME_CASE`); joins `REVIEW_SETS`. Helper
  `dump_sets` (`ELUME_SETS_DUMP=<dir>`).

### Core round 23 (review 6's rest, round 22's gaps, naming; additions only)

- Review 6, 3: an EIP-7702 tuple given with the legacy `v` (27/28) is read
  as parity `v − 27`; one with a high s is refused as written but its
  standard s-flip (anyone can make it) is the signer's valid authorization:
  the signer is named, the delegation can follow (`what = DelegateAccount`),
  in a transaction that tuple is skipped as written. `Tuple::Signed.form`,
  `StatementDetail::AuthorizationSigner { index, signer, is_sender, form:
SignatureForm (YParity | LegacyV { v } | HighS) }` (the "signed by" fact),
  `StatementDetail::AuthorizationHighS { index, signer, in_transaction }`
  (finding "An authorization is signed with a high s").
- Review 6, 6 / 11: a chain-0 tuple's nonce stands "on chain N" (the chain
  read), never everywhere (`AuthorizationNonce.on_chain`); "not signed"
  only for an unsigned tuple.
- Review 6, 15: `untrusted::clean` caps and cleans third-party text where it
  enters (`abi_string` / `readable::read_string` for `symbol()` / `name()`,
  descriptor intent, labels, metadata and rendered values, explorer and
  channel text, sign-in fields; revert reasons capped, hidden characters
  escaped): `untrusted::TextCleaning { removed: ["U+202E"], cut_from }` on
  `RunToken.symbol_cleaning` and `DisplayView.text_cleaning`. Caps: symbol
  32, name 96, label 160, text 600 characters. Invariant: no overview or
  brief string over the sets carries a hidden character.
- Review 6, 9: refusals are carried typed from the RPC layer
  (`RpcFailure.refusals: [EndpointRefusal { endpoint, message, code }]`,
  `Position.before_refusals`), never parsed from prose; `RpcRefusal.code`
  (new); "429" only as a word; -32601 / -32005 by code.
- Review 6, 13 / 14: "run moved exactly" compares raw deltas
  (`ChangeRow.change_raw`, new); `Compared` / `LeastReturnCompared` only in
  the call's decoded output token (`overview::output_token`): OKX's
  `uniswapV3SwapTo` names none, so nothing is compared there now.
- Review 6, 16: `ZoneWithoutCode` only for Seaport's own order types
  (`restricted_seaport_zone`), worded per version (1.1 exempts the offerer;
  1.4 and later only the zone, per ZoneInteraction.sol / seaport-core),
  `ZoneWithoutCode.seaport`; a sign-in with no Issued At is measured from
  the block read (`SignInLongExpiry.from_block / from_block_unix`, the
  signer of a sign-in now profiled); `$.metadata.token` without an address
  is never the native coin; the probe retry has its own rounds and reads;
  profiles (and holdings markers) are assembled once per report.
- Review 6, 10: look-alike symbols: confusables mapped before case folding
  (BIT ≠ BLT), compatibility forms (full-width, mathematical alphanumerics,
  circled, letter-like), small capitals, the wide hidden set, combining
  marks; the strongest likeness over the lists.
- Review 6, 8: `DescribedCall.interpolated_parts: [InterpolatedPart (Literal
{ text: AuthoredText } | Value { field: DescribedField })]`; empty when the
  template cannot be split; `DisplayView.interpolated_template`.
- Brief ids `SignForContract`, `ApproveSafeMessage`, `DescribedMessage` lead
  their readings (`agree::message_lead`, invariant); `ValueToPrecompile`
  (slots `Precompile`, `Asset.Give`, `Amount.Give`) is the card's point for
  value sent to a precompile.
- The EIP-712 authority grants (Comet `Authorization`, Morpho Blue
  `Authorization`, Aave V3 `DelegationWithSig`, typehashes as their
  published sources define them) read as their transaction forms:
  `what = NameDelegate` (`NameDelegate` may carry `Account.Owner`,
  `Amount.Give`, `UsableUntil`, `RawUnits`).
- Safe's `signMessage`: a SafeTx DELEGATECALLing SignMessageLib's
  `signMessage(bytes)` has the effect "The Safe marks a message as signed"
  (`StatementDetail::SafeSignsMessage { safe, message_bytes, message_hash,
may_be_hash }`, the hash computed as getMessageHash does).
- Expert S3: bytes after every argument are never "every argument shown"
  (`StatementDetail::TrailingBytes { bytes }`); a Seaport price falling to
  zero is the risk "A price falls to zero" and the chain view's price at the
  block (`StatementDetail::DutchAuction`); an approve to a no-code target's
  grant line is shown last, never the point; a 7702 delegation replacing the
  signer's current one carries `Party.PreviousDelegate`.
- Naming: `symbol_is_claim` is settled per address per report (a listed
  token never only its own claim; invariant); elume's table of well-known
  deployments (`inspect/well_known.rs`, each with its source URL) names
  counterparties the lists miss (identities `KnownProtocol`, named, not
  modelled); "it has no name" is not said while a name source is pending,
  and an explorer's name is the party's `IdentityKind::ExplorerName` claim.
- `Overview.signer_delegation: Option<SignerDelegation { account, delegate,
block, basis }>` (and `StatementDetail::SignerDelegated`); UniswapX
  proceeds to others are the point only when material
  (`signature::proceeds_share_is_material`: more than 1% of the token's
  outputs, or the signer paid none of it), else the fact "A fee output to
  another address" (`StatementDetail::ProceedsShare { outputs:
[ProceedsOutput], material }`); a first-seen age in blocks carries
  `Time.FirstSeen` and `Time.BlockRead` (`AddressProfile.at_time`, new).
- English, typed: profile rows `StatementDetail::ProfileRow { address,
field, deployer }` / `ProfileGap`, "Read at" `ReadAt { block, hash, chain,
latest, before_tx, tx_index, earlier_applied }`, "Source channels"
  `SourceChannels { implementation, channels: [ChannelAnswer { channel, kind:
ChannelAnswerKind, text }] }`, "Sources" `SourcesFound`, "Called function"
  `CalledFunction`, "Arguments" `ArgumentsDecoded`.
- Helper: `golden_replay::print_golden_ids` (`ELUME_IDS_OUT`) writes each
  corpus report's card and brief ids, for diffs between builds.

### Core round 24: messages

The core's own sentences become data, so the zh page reads Chinese and the en page English (the rule: other-language text only for technical terms and identifiers, or a third party's words shown as a quote with its source; never the product's own sentences; the end state is zero, enforced structurally).

- **Mechanism.** A statement's prose is built from a `Msg { id: MsgId, slots }` (`rust/crates/elume-core/src/inspect/msg.rs`). `MsgId` is one enum, one variant per sentence pattern, each with its English template in one line of `messages!` (`inspect/messages.rs`, grouped by area); slots are named and typed (`MsgValue`: address, amount as raw + decimals + symbol, count, big number, hash, selector, function, block, time, duration, bytes, hex, identifier, a third party's quote with who said it, a nested message, a list, a closed-set word `MsgWord`). `Msg::text()` renders the API's English from the template, so the English is what it was; the message travels beside it: `Fact.msg`, `Finding.msg`, `StatementRef.msg`, `DigestRow.covers_msg`. Helpers that take a text take `impl Into<Said>` (a `String`, or a `Msg` and its English), so a conversion replaces `format!(…)` with `msg!(Id, slot: kind(value), …)`; `Said::checked(m, text)` keeps the old text where a message does not reproduce it byte for byte.
- **Shell.** `src/lib/ui/msg/`: `en.ts` and `zh.ts` hold a template per id (`satisfies Record<MsgId, …>`: a missing one fails the type-check), `words.ts` the closed-set words, `render.ts` renders slots by type (short address chips, exact grouped amounts, local times, `2^256 − 1` for a type's largest value, quotes isolated in their marks, identifiers as code, the zh spacing convention between Chinese and Latin text applied at every slot), `Msg.svelte` is the component the statement log uses (`Layers.svelte`, ahead of the older wordings). `elume-typegen` writes `src/lib/core/generated/titles/msg-table.ts` (id → English template → slot names); `msg.spec.ts` holds en, zh and the core's template to the same slots.
- **Gates.** Core: `msg_tests::every_message_has_its_slots_and_renders_its_text` and `no_statement_is_prose` over every offline corpus (no statement may be the core's English: each is worded by a typed detail, a message or a bare value; stage 2 took the former pinned count to zero, and `print_prose` lists any that appear); `every_field_message_renders_its_field` (each `<field>_msg` renders its field); `string_fields_are_only_where_pinned`, the second gate, over every string field of a serialised report (allowed: bare values, fields beside their message, and the keys and fields listed with a reason in `QUOTED_KEYS` / `QUOTED_FIELDS`), pinned and lowered as it goes; `showcase_snapshots_are_in_step` (the recorded snapshots carry the current messages: `node scripts/showcase/refresh-offline.mjs`). Shell: `msg/gate.spec.ts` over the recorded snapshots and the replayed review sets: zh rows with a run of four Latin-letter words outside quotes and identifiers, en rows with Chinese, pinned per case and lowered as it goes.
- **Adding a sentence** (e.g. EIP-5792's): (1) a line in `messages!` (`Id = "English with {slot}",`); (2) build it with `msg!(Id, slot: addr(x), …)` where the text was; (3) the id in `src/lib/ui/msg/en.ts` and `zh.ts` with the same `{slot}` names; (4) `node scripts/build-core.mjs`, `cargo test -p elume-core msg_tests`, `npx vitest --run src/lib/ui/msg`. The doc comment of `msg.rs` says the same.
- **Proof of purity.** `ELUME_TEXTS_OUT=<dir> cargo test -p elume-core print_texts -- --ignored` writes every report's statement texts and its JSON without its messages; two runs compared with `diff -r` show a conversion changed no English.
- **OKX "why it fails".** `ComparedAmounts.unit`: `NamedOutput` (the call names the token as its output, as before) or `IfSameToken` (it names none; exactly one token reached the signer or the call's receiver and the signer did not give it): said as a conditional inference ("if minReturn is in that token, it asks for at least …"), never typing the argument's unit and never the title; none with two candidate tokens, a token the signer gave, or no argument a minimum by name.

### Rounding of share-based tokens

- A token's events and its balance that differ by at most 3 base units and
  by at most 0.1 ppm of the amount (stETH crediting 1 wei less than its
  Transfer says) are the simulation fact "A token's events and its balance
  differ by rounding" with both values and the difference: not a heuristic,
  not notable, not a point. A larger difference (fee-on-transfer, a token
  crediting less than it emits) stays the heuristic "A token's events and
  its balances disagree". Both typed in `SimulationSection.event_differences:
[EventBalanceDifference { token, holder, event_amount, balance_change,
difference, rounding, basis }]`.

### Review fixtures: public requests only

- The bare-transaction review set is `inspect/fixtures/review/replayed`
  (module `inspect::sets_replay`, recorder `record_replayed_replays`,
  `ELUME_RECORD_REPLAYED=1`): `claim-already-made`, a mined Ethereum
  transaction (MerkleDistributor `claim(uint256,address,uint256,bytes32[])`,
  `0x2e7ba6ef`, to `0x99DE5409DDA9aea2b464bf0A4Ae7265365725302`, mined as
  `0xa358212f…ed27` in block 26463423) sent again as a bare object at the
  start of block 26463424: it reverts with `NothingToClaim()` (`0x969bf728`)
  from the ABI Sourcify serves, the sender being the `account` argument.
- The chain directory's naming and the one directory request per
  inspection are tested on a made-up chain (990001) with a directory file
  written in the test.
- The profile fixture with a non-mainnet Blockscout instance, a creation
  from Sourcify's deployment record and a deployer that is not the creator
  is Permit2 on Sepolia (`profile/fixtures/permit2-sepolia.json.gz`),
  deployed through the deterministic CREATE2 deployer.
- The calldata-digest vector beside ERC-8213's own is the mined claim's
  calldata, its digest computed with pycryptodome's Keccak-256 and Foundry's
  `cast keccak`.

### Review 5 (core defects), fixes

- 1. `ContractCard.read_block` is set only for a pinned read (a position
     asked for), as its doc says; the head read is the present state (its
     block in `position`). So a block-list hit is the point of a normal
     inspection again, and no claim or GoPlus tag is marked "answered after
     block N" unless a past block was asked for. `NoCodeNow`'s `AsOfBlock`
     reads `position`.
- 2. A SafeTx's `message.data` is sliced only where it is ASCII. Test
     `fuzz_tests::hostile_input_never_panics`: every corpus request, each
     string (typed data inside strings included) mutated (non-ASCII early and
     late, odd-length, empty hex, huge, negative and overflowing numbers;
     calldata cut at word boundaries), inspected end to end; by hand every
     leaf: `ELUME_FUZZ_FULL=1`.
- 4. Per-inspection state in `contract_source/rpcs.rs` (the head block,
     chain files, relay-down) is keyed by the inspection's number, carried in
     `Settings.inspection` (set once when the inspection starts, kept in its
     inputs); `inspection_started()` returns it; `directory_file` takes it.
     No "current inspection" global.
- 5. Whether a call is unread is decided per call for every request kind
     (a transaction, each call of a batch, a user operation's account call);
     `ground` never raises a line resting only on the run above Inference.
- 7. A call view takes a reading by title only, or by position when the
     request has one call; never another call's.
- 12, 13. `now` carries `BriefSlot::Balance { change: BalanceChange }` per
  change of the signer's (asset by address, `symbol_is_claim`), and
  `restates()` compares by address. A signer's balance the run could not
  read is `BriefSlot::BalanceUnread { token }` and `now` then carries no
  `Count { Changes }`.
- 15. `StatementRef.claimant` comes from the typed provenance where there
      is one (`Claimant::ListPublisher`, `Claimant::GoPlus` new); hosts and
      URLs in a source's text name no claimant.
- 16. The token template's disagreement sentence says whose units the
      amounts use (`units_from`).
- 17. A control change beside a grant keeps the grant's slots.
- 18. `SafeEvidence::SingletonAtSlot0` is produced when the proxy's slot-0
      implementation is one of Safe's published singletons in elume's table
      (mainnet).
- 21. No code with the nonce unread: `address_kind` None. Typed data that
      does not parse gets a digest gap.

### Blind test 4

- `fixtures/review/blind4/`: the testers' requests (`requests/`), and the
  recorded replays (`cases.json`, `ELUME_RECORD_BLIND4=1`); the replays
  join the review invariants.
- S1-1: a known control slot written in any account the run writes (a
  Safe proxy's slot 0 whose old value is a published Safe singleton,
  EIP-1967's implementation, admin and beacon) is a storage row and so a
  `RunChangesControl` row with its `ControlWrite`, whoever the request
  names as its account (a raw `execTransaction` included).

### UI test debt: the legacy full report

The legacy full report (`?view=full`, `#full`, the tests' saved view) is compiled
out of the shipped bundle: it exists only where `__ELUME_LEGACY_VIEW__` is true
(the e2e build, `PUBLIC_ELUME_LEGACY_VIEW=1` in playwright.config.ts's
webServer command, and the dev server). About 90 e2e tests (inspect,
clear-signing, signature, simulation, contracts, budget, privacy) still read the
core's results through it; they should move to reading the typed report and the
new steps (card, ①–⑤), after which the flag and the legacy view go.

- S1-1 (finished): a raw `execTransaction` to a Safe gets the SafeTx path's
  `Execute` item (target, value, CALL or DELEGATECALL; `what` is RunCodeAs
  for a DELEGATECALL), and its changed implementation is read after the
  run as for a SafeTx ("That address has no code: the Safe would run
  nothing from then on"). Invariant over r10 / r11-n1697: the same `what`,
  `now`, ControlWrites, point and `later`.
- S1-2: a Permit2 batch item whose own allowance expiration is past is the
  finding "An allowance has already expired" for that token (its gist
  item's standing Expired); `Expired` leads only when every item is.
  `BriefSlot::Allowances { members: [AllowanceMember { asset, amount,
until, expired_at }] }` on AllowMany. Invariant: every member's amount is
  its asset's in the statements.
- S2-1: an allowance read that answers no word is "not determined", never
  0; `later` carries `NoCodeAtThisBlock` when the verifying contract has
  no code at the block read; `TypedData.wallet_chain` (the envelope's
  `chainId`, which shells may pass) and the finding "The typed data is for
  another chain" when it differs from the domain's.
- S2-2: a reverting run of a transaction with a valid EIP-7702
  authorization: `now` carries `BriefCondition::DelegationStays { delegate }`.
- S2-3: a SafeTx refused for a used nonce leads `NonceUsed`, never Reverts;
  no "it can execute now".
- S2-4: a call to an address with no code gets no descriptor.
- S2-5: the declarations headline is NothingDeclared only for an empty
  layer (invariant).
- S2-6: EIP-4361 findings: URI on another host, resources on other hosts,
  no or a far expiry; the domain is the message's claim (an inference).
- S2-7: an Approval-like event from a call whose function is none of the
  token standards' approvals is not read as an allowance.
- S2-8: a DELEGATECALL inside a MultiSend batch row is the target's code
  running as the Safe; the finding "A call in the batch is a DELEGATECALL"
  names code elume's tables do not list.
- S3: a creation's data is "Init code" (no selector); a signature
  database's name whose arguments cannot fit the calldata is rejected; a
  listed protocol's custom error is named only when its code raised it
  (`revert_reason_from`); a reproduced ABI's call is not hedged as "read
  from its selector"; `ArgNote::LowBitsAreTheSender` for a uint256 whose low
  160 bits are the sender (an inference).
- Omissions: the userOpHash among the comparison digests (v0.7+; a gap
  otherwise).

### Blind test 4, leftovers (additive types)

- `GistAsset.unnamed`: no symbol and no identity (not the native coin),
  settled on every overview line and gist item (invariant).
- An attempted transfer is recorded per CALL frame only (a DELEGATECALL
  runs for the frame that called it): OKX's one transfer is listed once.
- `SimulationSection.current_nonce` (a Safe's nonce() at the block read)
  and `BriefSlot::CurrentNonce { nonce }` on `now` NonceUsed.
- The finding "A call in the batch is a DELEGATECALL" is typed
  `Inference::SelectorUnderDelegatecall`; layer rows keep a typed
  inference made where they were built.
- "Proxy readings disagree" says which reading is which (the channel's
  today's, elume's at the inspected block).
- The signer's own EIP-7702 delegation is the fact "The signer's account is
  delegated (EIP-7702)", and for a signature the inference "The signature
  may be checked as a contract's" (ERC-1271).
- r12's MultiSend inside a raw `execTransaction` reads as the signed one
  (`what`, its target, `now`).

## Analytics (owner: "elume.dev needs global statistics", 22 Nov)

**What is loaded.** The owner's Rybbit tracker, `https://tj.appsdata.org/api/script.js`,
site id `24ae5b823698`, as a `<script>` the root layout appends to `<head>`
(`src/lib/analytics/analytics.ts`, called from `src/routes/+layout.svelte`). Vetted copy:
`last-modified: Mon, 27 Jul 2026`, 32 875 bytes, kept as
`src/lib/analytics/rybbit-script.vetted.txt` for the e2e test. The script is remote and
mutable (4-hour cache, no version in its URL): re-read it when it changes.

**Settings.** `PUBLIC_ANALYTICS_SCRIPT`, `PUBLIC_ANALYTICS_SITE_ID` and
`PUBLIC_ANALYTICS_ORIGIN` in the `vars` of `wrangler.jsonc`, read at build time by
`vite.config.ts` (the CSP and the prerendered pages are built, not served by the Worker).
Any of them empty or malformed: no analytics.

**Where.** Only when all hold: the page's origin is exactly `PUBLIC_ANALYTICS_ORIGIN`
(`https://elume.dev`: never localhost, `vite dev`, the e2e suite, a preview URL or another
deployment); not `/embed`; no Global Privacy Control, no Do Not Track, no
`localStorage['disable-rybbit']`; the path is a counted page (`/`, `/inspect`, `/scan`,
`/cases`, `/cases/<id>`, `/privacy`, `/docs`, `/account`); every query parameter is one of
`lang view mode shelf settings utm_*` (so a URL still carrying `sub3state` waits); the
referrer does not carry `sub3state`; and the dashboard's public tracking configuration has
every feature below explicitly `false` (Elume GETs it first; otherwise the tracker is not
loaded at all).

**The tag.** `src`, `data-site-id`, `data-skip-patterns` (one `re:` pattern skipping every
path not counted, so a fragment beginning `#/`, which the tracker would use as the path, is
never sent), `data-replay-sample-rate="0"` (the tracker loads no recorder). The CSP's
`script-src` allows exactly the script's URL (a path source: exact match in CSP3, Chrome,
Firefox and WebKit), so its separate `replay.js` cannot load either. `connect-src` stays
`https:` (user-chosen RPCs): it cannot stop what an allowed script posts.

**What is sent** (browser only, every page load on elume.dev, before anything is pasted):
`GET /api/script.js`; `GET /api/site/tracking-config/<site>` (twice: Elume's check, then the
tracker's); `POST /api/track` per page view (`site_id`, `hostname`, `pathname` (never the
fragment), `querystring` (only the safe parameters above), `page_title` (static per page),
`referrer` (empty from Elume's own pages: `Referrer-Policy: no-referrer`; never a
fragment), `language`, `screenWidth`, `screenHeight`, `_bs`/`_bsm` (a bot score and its
bitmask, computed in the page), `type: "pageview"`, `event_name: ""`), again after each
`pushState`/`replaceState`/`popstate`/`hashchange` (debounced 500 ms). No cookies are sent
with these requests (`credentials` omitted or same-origin); the script request itself is a
plain no-cors fetch. The tracker stores `rybbit-visitor-id` in localStorage; page views do
not carry it.

**Dashboard settings the privacy page depends on** (each must stay off; Elume refuses to
load the tracker otherwise): Session replay (records the DOM and the full URL, fragment
included); Track outbound links (on today: posts each external link's URL and text, which
can carry an address); Track errors (messages and stacks can quote pasted text); Track
button clicks (button text); Track copy (the copied text); Track form interactions (field
names, form actions); Web vitals (not a page view); Feature flags (posts the visitor id and
the whole query string). URL parameters may stay on: every parameter that can be sent is
listed above. Residual: the tracker reads the configuration again a moment after Elume's
check, and if that read fails it falls back to its defaults, where outbound links are on.

## SignThis requests (signthis.dev SPEC §4.1, 26 Nov)

SignThis is a passkey signing page (same owner). Its "Understand this request" hands Elume the
request, byte for byte: a link `https://elume.dev/inspect#r=<base64url(request bytes)>`, or a
Lumen Code of the file `signthis-request.json`. Elume must build the challenge from the recipe
itself and show its **fingerprint** (SPEC §4, defined by the core: the challenge's first 4 bytes,
or those of its SHA-256 for a `text` or top-level `packed` challenge); the person compares
fingerprints. Elume's rule
holds: it explains, never gives a verdict, and a derived statement never carries more certainty
than its basis.

**One meaning of "the challenge".** SignThis's `src/core/` (and `src/page/reading.ts`) is
vendored unmodified at a pinned commit in `src/lib/vendor/signthis/` (VENDORED.md: commit,
per-file sha256); every vector of its `recipes.json` and `policy.json` runs in Elume's runner
(`src/lib/signthis/vectors.spec.ts`). Elume re-implements no rule of SPEC §3 or §5.

**The link.** Elume's own `#r=` carries base64url of `{ "request": … }`; SignThis's carries
base64url of the request itself, `{ "v", "id", "method", "params": { "challenge", "expect" }, … }`.
They cannot be confused: SignThis refuses an unknown field (so never has `request`), and a
JSON-RPC request's `params` is an array. `/inspect` tries SignThis first (`signThisInFragment`:
strict unpadded base64url, the shape above), so the signing page's link works as it is: nothing
for SignThis to change. The URL keeps the signing page's link (it is not rewritten into Elume's
form) and "Copy link" copies it.

**What is shown** (`SignThis.svelte`, above the usual report): the fingerprint, large, the
instruction to compare it (and, for a SHA-256 one, that it is the start of the challenge's
SHA-256), the full challenge built here beneath it, whether it equals `expect` (a differing one
is still built and shown: the signing page answers `mismatch`); a request the page would not
show (malformed, unsupported, refused) with SignThis's reason token and what the rule is; the
reading (the vendored `readingOf`), every name tagged signed / worked out / requester's claim; the
SafeOp's fee, validity and initCode; the claims and rpId as the requester's; all values. The rpId
is not checked (only the signing page has one).

**What the engine is given** (`derive.ts`), each derivation checked by building the challenge
again from the engine request alone (`checks`; a failing one is not explained):

| Recipe                              | Engine request                                                       |
| ----------------------------------- | -------------------------------------------------------------------- |
| SafeOp, `executeUserOp`… a call     | `eth_sendTransaction` from the Safe                                  |
| SafeOp, delegatecall to MultiSend   | `wallet_sendCalls` from the Safe, `atomicRequired`                   |
| SafeOp, other callData (or offered) | `eth_signTypedData_v4` [safe, the SafeOp]                            |
| SafeTx                              | `eth_signTypedData_v4` [the Safe, the SafeTx]                        |
| SafeMessage over `eip191`           | `personal_sign` [message, the Safe]                                  |
| SafeMessage over `eip712`           | `eth_signTypedData_v4` [the Safe, the typed data]                    |
| SafeMessage over a SafeTx preimage  | `eth_signTypedData_v4` [member, the SafeTx]                          |
| `text`, `create`, anything else     | nothing: "can show what is signed, not what a contract does with it" |

**Grades** (`statements.ts`, tested): the challenge, its comparison, "these calls are what the
signed callData encodes" and the highest fee are Verified; claims, names SignThis cannot check
and the rpId are Claims; "the Safe executes these calls" (Safe4337Module's code), "the Safe
counts this as its ERC-1271 signature" (its fallback handler), "this is the member's
confirmation", the assumed signer of a SafeTx, MultiSend's atomicity and "the account pays the
fee" (ERC-4337) are Inferences; that the run does not go through the EntryPoint, the module or
validation, does not apply the validity window, does not deploy an `initCode` account, and who
pays when a paymaster is named are Inconclusive. Nothing here is Simulated: only the engine's
report below says what a run did.

**Privacy.** The request in a link sits in the fragment and is never sent to Elume's server;
reading and the challenge are computed in the page; the explanation reads the chain as for any
request (the panel says so and links to /privacy). The HTTP API is not extended (a SignThis
request posted to `/api/v1/inspect` is refused as no request the core reads).

**Strings.** `src/lib/signthis/i18n/<key>.ts`, one per served locale (all 15 written; en and zh
by the author's own reading, the 13 preview locales need a native reader's review before
`live`), a plain-text table (`locale-files.ts` PLAIN_TEXT), held by the gates.

**Lines in others' files** (each a hook; nothing else changed):

- `src/routes/inspect/+page.svelte`: imports (4 lines); `signthis` state and `loadSignThis()`
  (14 lines after `explainer`); `submit()`: a SignThis text in the paste box is read as one
  (3 lines); `keepInUrl()`: the signing page's link is not rewritten (2 lines); the result
  scroll opens at the SignThis panel (2 lines changed); `fromFragment()`: SignThis first
  (6 lines); `copyLink()`: copies the signing page's link (4 lines); `class:blank` and
  `class:has-result` each gain `signthis.alone`; the panel above `<Result>` and alone when
  nothing is derived (15 lines).
- `src/routes/scan/+page.svelte`: one import; `inspect()` sends a received SignThis request as
  the signing page's link (5 lines).
- `src/lib/lumen/validate.ts`: one import; `ReceivedRequest.signthis` (2 lines);
  `readReceived()` tries `signThisReceived()` first (2 lines).
- `src/lib/locale/locale-files.ts`: `'signthis/i18n/'` added to `PLAIN_TEXT`.
- `docs/locales.md`: one bullet naming the table.

**Round 2 (27 Nov): SignThis core re-vendored**, now pinned to SignThis commit `c2c15a5`
(per-file sha256 in `VENDORED.md`). New there and
followed here: the fingerprint above; a top-level `packed` challenge; Safe 1.5.0 MultiSend as a
listed delegatecall target; a SafeOp's `initCode` read as an account creation; executions in
`execute(address,uint256,bytes)`, three `executeBatch` forms and ERC-7579 `execute(bytes32,bytes)`;
more calls marked as changing control. All four vector files (`recipes`, `policy`, `policy2`,
`accounts`) run in Elume. What Elume adds (`user-op.ts`, `typed.ts`):

| Recipe                                                                                                                   | Engine request                                                                                                                          | Grades                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| SafeOp creating the account                                                                                              | as before (its calls); the creation shown first                                                                                         | what initCode encodes Verified; the address it lands at, what setup's delegatecall does Inconclusive |
| SafeMessage over a SafeTx hash (Safe 1.5.0)                                                                              | `eth_signTypedData_v4` [member, the SafeTx]                                                                                             | as the 1.4.1 approval                                                                                |
| EntryPoint v0.6/v0.7 `getUserOpHash`, by structure and ABI types (never by `names`), chain not 0, every preimage present | the account's calls (`execute`, `executeBatch`, ERC-7579 single/batch, default exec type) from the sender; else `eth_sendUserOperation` | attribution and execution Inference; run, fee payer, deployment as for a SafeOp                      |
| v0.8+ `PackedUserOperation` typed data (domain "ERC4337")                                                                | the same, or the typed data                                                                                                             | as above                                                                                             |
| Calls found inside a hash nothing attributes (no wrapper, chain 0, a packed challenge)                                   | nothing                                                                                                                                 | Inconclusive: "does not attribute these calls to an account"                                         |

Every derivation still rebuilds the challenge from the engine request alone. The owner files'
hooks are unchanged by round 2; the panel's new words are in all 15 locale files, with the
signing page's own term for the fingerprint in each.
