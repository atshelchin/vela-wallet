/**
 * /llms.txt: how an agent uses elume, in one fetch. Every step an agent
 * needs is spelled out; the sub3 steps are sub3's own documented ones
 * (https://sub3.dev/llms.txt §7 and §10, https://sub3.dev/spec §2.8–2.9).
 */
import { ETHEREUM_DATA, chainLogoUrl, tokenLogoUrl } from '#lib/hosts.ts';
import { EXAMPLES } from './examples.ts';
import type { configOf } from './handlers.ts';

/** A block indented four spaces (a literal block in Markdown). */
const indent = (text: string) => `    ${text}`;

type Config = ReturnType<typeof configOf>;

/** `links`: the site's pages as Markdown links (#lib/seo/llms-links.ts, given by the route). */
export function llmsTxt(origin: string, config: Config, links = ''): string {
	const sub3 = config.sub3;
	const api = sub3?.api ?? 'https://sub3.dev/sandbox';
	const audience = sub3?.origin ?? origin;
	const billing =
		config.billing === 'off'
			? 'Billing is OFF on this deployment (local development): no token is needed and nothing is charged.'
			: config.billing === 'unconfigured'
				? 'Paid access is NOT configured on this deployment: the paid endpoints answer 503 not_configured.'
				: `Billing: sub3 ${config.billing} (${api}), product ${sub3?.product}.`;
	const audienceLine = sub3
		? sub3.originMismatch
			? `Session tokens: sign in for audience ${audience} (this deployment's configured APP_ORIGIN). This deployment answers on ${origin}, which is NOT the audience: a token issued to ${origin} is refused.`
			: `Session tokens: sign in for audience ${audience} (this deployment's configured APP_ORIGIN, the origin it answers on).`
		: '';
	return `# elume

> Explains an Ethereum signature request (a transaction, an EIP-712 message,
> personal_sign, a UserOperation, an EIP-7702 authorisation) with evidence-labelled
> facts. elume never says whether something is safe or whether to sign.

Base URL: ${origin}
Machine-readable API: ${origin}/api/v1/openapi.json
Configuration (public): ${origin}/api/v1/config
${billing}
${audienceLine}

${links}
## Read the overview and the layers first

\`report.value.overview\` answers what you are signing (\`what\`), what this
simulation shows (\`now\`) and what it makes possible later (\`later\`, or null).
\`report.value.layers\` holds every statement in exactly one of five layers by how
it is known: \`facts\`, \`simulation\`, \`declarations\` (what someone else claims),
\`interpretation\`, \`unknown\` (undetermined, never "none"). \`gist\` and \`brief\`
remain for structured use. The interface shows the \`interpretation\` grade and layer as
"Inference", and a third party's claim within it as "Claim"; the field values do not change.

An overview line is { id: {kind} (OVERVIEW_TABLE), slots[] (role-tagged, as the
brief's), conditions[], basis, grade: {kind: Fact | Simulation | Interpretation},
sources[] }; \`now.restates_what\` is true when \`now\` only restates \`what\`.
Also: \`flow\` (who pays, permits or controls whom), \`layers\` (statement counts),
\`complete\` (true only when the overview and its points cite every notable statement
and nothing specific to the request is undetermined, pending or not run; false: say what
is missing; never the same as \`meta.complete\`). A null or empty field is never "none" by
itself: read \`signer_delegation_state\` (Delegated | NotDelegated | NotRead), \`later_state\`
(Stated | NothingOnThisState | EndsWithIt | Undetermined) and \`changes_state\` (Ran |
Reverted | NotRun). RENDER EVERY CONDITION OF A LINE, OR DO NOT RENDER THE LINE. Each layer is { headline
(a HEAD_TABLE id with slots and conditions), groups[] ({subject, essential[],
more[]}), generic[] (caveats true of nearly every request) }. The closed ids,
their slot roles and conditions: GET ${origin}/api/v1/tables.json.

The overview of an offline run of an unlimited USDC approve (nothing read on
chain, so \`now\` is NotSimulated and \`complete\` is false):

${indent(JSON.stringify(EXAMPLES.overview))}

Each layer's headline in that run:

${indent(JSON.stringify(EXAMPLES.layerHeadlines))}

## The rest of the report

\`request\` (the request as data: method, broadcast, from, to, value_wei, chain_id,
data_len, nonce, calls), \`chain\` ({id, name, source, native}), \`lists\` (the lists
checked and whether each loaded: "on no list" means on none of the lists that
LOADED; a list that did not load is named as not checked), \`accounts[]\` and
\`contracts[].card\` with \`profile\` and \`context\` ({profile, deployer, lists,
list_differences, tags}: ListedProtocol, OnBlockList, OnAllowList, OnTokenList,
OnNoList, Contract, NoCodeAtBlock, DelegatedAccount, DeployedDaysBefore,
SourceReproduced, SourceByChannel, SourceNotFound, ProviderFlag), \`digests\`
({rows, gaps}: the hashes a signer may be shown and what each covers) and
\`views[]\` (each call as descriptor, ABI and raw). 64-bit integers are decimal strings.

## The brief and the gist, for structured use

\`report.value.brief\`: closed sentence ids with typed slots and conditions you
must not drop (the Simple view as data). \`report.value.gist\`: the structured
data behind it. Everything else is evidence.

\`brief\` = { lead (one line or null), also[], watch[], unknown[], when }. Each line
is { id: {kind} (a closed set: AllowUnlimited, AllowUpTo, SendAsset, Swap, Order,
CanTakeAllUntilRevoked, NoCodeNow, Reverts, Expired, Finding, Unknown, …), slots[]
({kind: Asset|Amount|Party|Account|Time|Count|Text, role: {kind}, …}), conditions[]
({kind: InThisSimulation | NotOnThisState | AssetsBelongTo | UsableUntil | RawUnits |
PerElumeList | AsOfBlock | …}), basis, sources[], generic }. RENDER EVERY CONDITION
OF A LINE, OR DO NOT RENDER THE LINE. \`unknown\` lines are undetermined, never
"none". \`when\`: OnInclusion | OnExecutionByAccount | WhenFilled |
OnSubmissionByHolder | Never | NotDetermined. Which slots and conditions each id
may carry, and every enum's variants: GET ${origin}/api/v1/tables.json.

${indent(JSON.stringify(EXAMPLES.briefLead))}

Identities carry \`code\` (Matches | Differs | NotRead | NoHashOnFile), \`code_basis\`,
\`role_note\`; parties \`known\` (Listed | NamedBySource | Unnamed); assets
\`from_list\` (symbol and decimals from elume's token list, not the token's claim).

## The gist behind it

\`report.value.gist\` is the structured data the brief is written from;
everything else in the report is its evidence. It is the core's own statement of what the request does, as data:
\`gist.items[]\`, one per thing that moves, is permitted, is ordered or changes
control, each with \`kind\` ({"kind": "Send" | "Receive" | "Allow" | "AllowOnce" |
"AllowAll" | "Revoke" | "Order" | "Delegate" | "Execute" | "Deploy" |
"SignMessage" | "SignIn" | "Call" | "NoMovement" | "Control" | "Hook"}),
\`asset\` {symbol, address, native, token_id, identity}, \`amount\` {text, value,
unlimited, at_most, at_least, raw}, \`party\` {address, role: {kind}, name,
identity {name, kind, basis}}, \`until\`, \`usable_until\`, \`counter\` (an
order's other leg), \`via\` (a hook), \`basis\`, and \`source\` {section, title}:
the full report's statement it restates. \`gist.gaps[]\` says why there are no
items or why the list may be incomplete: a gap is undetermined, never "nothing
happens". \`report.value.accounts[]\` and \`contracts[].card\` describe the
parties (is it a contract, its name, source, proxy; null = not read).
Enums are {"kind": …} objects, absent options null.

${indent(JSON.stringify(EXAMPLES.gistItem))}

The short answer: add \`"fields": "gist"\` to inspect for \`{ overview, layers (headlines only), brief, gist, accounts, meta }\`
(+ \`explanation\`), same price.

## Read a report correctly

- Every fact and finding carries a \`basis\`: \`Verified\` (checked by elume),
  \`Rpc\` (read from a node), \`Claim\` (someone else's statement), \`Simulated\`
  (what one simulation showed, not a guarantee), \`Inference\`, \`Inconclusive\`.
  Never present a weaker basis as a stronger one.
- \`meta.complete: false\` means the run hit its deadline: the sections named in
  \`meta.pending\` are UNDETERMINED, not absent. Say so; never read them as "none".
- \`meta.ranOn: "server"\`, \`meta.sources: "trusted-channel"\`: the server does not
  compile contract sources; verification shown is Sourcify's or Blockscout's,
  not reproduced. The free browser app (${origin}/inspect) compiles them itself,
  so the two can differ in that label (never in a decoded value). A server run
  takes 15–45 s.
- \`meta.explanationError\` (explain:true gave no explanation): the report still
  stands and the call costs its one point as usual; \`rate_limited\` carries \`retryAfter\` (s).
- There is no safety verdict in any field. Do not invent one from the report.

## Prices

One unit, the point; one rule: one request = ${config.prices.perRequest} point. An inspect
call that returns a report costs ${config.prices.perRequest} point, with or without
\`explain\` (explain adds time, not points); an explanation of a posted report
(/api/v1/explain) costs ${config.prices.perRequest} point when one is made.
Not charged: a run that fails, a request the core cannot read (400), an
explanation with nothing to add or that nothing passed the checks of (on
/api/v1/explain), and the same call repeated by the same account within
${config.prices.sameRequestHours} hours: it is answered with the result stored when it was
made, with no new run (inspect: \`meta.stored: { madeAt, block }\`, the report as of
that block; explain: \`cached: true, madeAt\`; \`charged.reason: "already_counted"\`).
To work it out again send \`fresh: true\`: a new run, ${config.prices.perRequest} point, replacing
the stored result. A plan gives ${config.prices.planPoints}
points a cycle; they expire with the cycle and are spent first. Point packs top
up a plan: their points never expire but are spendable only while a plan is
active (frozen otherwise, never lost), and packs are offered only to an account
with an active plan. In dollars: \`prices.usd\` in /api/v1/config (what a point
costs in the cheapest pack and in the plan), with that pack and plan; null when
the product could not be read.

## As an agent with only a wallet key

### 1. Get a session token (no browser)

sub3's documented headless sign-in (https://sub3.dev/llms.txt §7, spec §2.8):

1. \`GET ${api}/v1/network\` → \`chainId\`.
2. \`POST ${api}/v1/auth/nonce\` with body \`{}\` → \`{ nonce, issuedAt, domain, uri }\`.
3. Build this message exactly (\`\\n\` line ends; the address checksummed;
   ORIGIN is \`${audience}\`: the configured audience, \`sub3.audience\` in
   /api/v1/config, which may differ from the origin you reached this
   deployment on; it becomes the token's audience):

       {domain} wants you to sign in with your Ethereum account:
       {checksummed address}

       Sign in to ${audience} with sub3.

       URI: {uri}
       Version: 1
       Chain ID: {chainId}
       Nonce: {nonce}
       Issued At: {issuedAt}
       Resources:
       - ${audience}

4. Sign it as a personal message (EIP-191, e.g. viem \`account.signMessage({ message })\`).
5. \`POST ${api}/v1/auth/verify\` with \`{ "message", "signature" }\` → \`{ token, expiresAt }\`.
   The token is valid for 7 days. Send it as \`Authorization: Bearer <token>\`.

A complete implementation is sub3's reference agent, \`signIn\` in
https://sub3.dev/examples/agent/agent.mjs. A token issued to another origin is
refused here (401 sign_in).

### 2. Call inspect

    POST ${origin}/api/v1/inspect
    Authorization: Bearer <token>
    Content-Type: application/json
    Idempotency-Key: <8–100 of A-Z a-z 0-9 _ -, optional; one charge per key>

    { "request": { "method": "eth_sendTransaction", "params": [ { "from": "0x…", "to": "0x…", "data": "0x…", "chainId": "0x1" } ] } }

\`request\` takes every shape the paste box takes: a JSON-RPC request, a bare
transaction, typed data, user operation or EIP-7702 authorization object (the
tuple \`{ chainId, address, nonce, … }\` or \`{ authorizationList: [one] }\`), an
EIP-5792 \`wallet_sendCalls\` params object (\`{ version, chainId, from,
atomicRequired, calls }\`), one of these in a one-item array, or the text of any
of them. A batch of more than one call has \`overview.what\` \`Batch\` and each
call's own line in \`overview.calls\`, in order.

\`request\` may also be a mined transaction, as a string: its hash (then
\`chain\` is required) or an explorer link to it (Etherscan, Blockscout, OKLink,
Tenderly… for the 20 networks; a test network Elume does not run, a user
operation or a Safe transaction link is refused by name). It is read, rebuilt
into the request it was (\`report.value.mined.rebuilt\`) and re-run at
\`moment\`: "before" (default: just before it was mined, in its block) or
"now" (as if sent now). \`report.value.mined\` holds the receipt's facts
(status, block, gas, fee) apart from the re-run, and how the re-run compares
(\`agreement\`: a status that differs makes the run inconclusive, never a
verdict). The report speaks of the sender (\`perspective: Observer\`), not to it.
A hash not found there is a 404, no one's request (a deposit) a 422: not charged.

Send quantities as strings ("0x…"): an object \`request\` with an integer beyond
2^53 is refused (400) because JSON cannot keep it exactly; a string \`request\`
is passed on byte for byte and the core refuses such a number in it too.

Optional fields: \`moment\` ("before" | "now", for a transaction entered by its
hash), \`chain\` (if the request names none), \`at\` ("latest", a block
number, or a transaction hash: the state just before it), \`rpc\` (your https
RPC), \`appData\` (a CoW order's app data document, exact bytes), \`auditors\`
(ERC-8176 auditor addresses), \`fields\` ("gist": the short answer, {overview, layers headlines, brief, gist, accounts, meta}),
\`explain\` (true: also a plain-language
explanation; the same one point, more time), \`locale\` ("en" or "zh", the explanation's
language). Unknown fields are a 400.
The body is at most 256 KiB.

200: \`{ report, evidence, explanation, meta }\`; \`meta.charged\` says what was
taken: \`{ kind: "plan" | "pack", points: 1, left, frozen }\` (where the point came
from, what you can still spend, pack points frozen without a plan), or
\`{ kind: "free", points: 0, reason: "already_counted", countedAt, left }\`. A transaction's request facts include
\`Value\` (the native coin amount it sends). An \`explanation\` is
\`{ locale, lines: [{text, cites, basis, template?}] (0–3), more: {risks, unknowns},
verified, degraded, turns, model }\`: what the gist means, never a verdict;
Lines are canonical claims: written and verified once in English with role
tokens (\`tokens\`), then rendered into the locale (\`canonical\` is the English
line; \`fallback: true\`: the rendering failed its checks and \`text\` is the English
line). For a report the server produced itself they are cached for at most 7 days
(never for a posted report); cached or not, an explanation costs the same. \`more\` counts what the lines leave to the report. Usually about 7 s; up to about
20 s the first time a called function's source is read.
\`lines: []\` (outcome nothing_to_add) means the brief already says it all: a
valid answer (on /api/v1/explain no point is used, \`charged: {kind: "free",
reason: "nothing_to_add"}\`; with inspect the call costs its one point), at most 30 an hour.

### 3. Pay when points run out (x402)

A 402 answer is elume's own (it is not an x402 challenge itself). \`reason\` says which:

- \`no_plan\`: the account has no active plan. Points are spent with a plan;
  packs only top one up, so \`purchase\` and \`checkout\` are empty and
  \`subscribe\` holds the plan's sub3 checkout page (for a person with a wallet).
  \`frozen\` counts pack points you hold: usable again once a plan is active.
- \`no_points\`: a plan is active and no points are left: buy a pack (below), or
  wait for the plan's next cycle.

    { "error": "…", "code": "payment_required", "reason": "no_points", "needed": 1, "left": 0,
      "frozen": 0, "pending": 0,
      "purchase": [ { "item": "credits", "name": "100 credits", "price": "2.00", "points": "100",
                      "url": "${api}/v1/x402/<product>/credits?user=<your address>", "checkout": "…" } ],
      "checkout": [ … ], "subscribe": [] }

1. If \`pending\` > 0, a payment is still confirming: wait a few seconds and retry
   the same request. Do not pay again.
2. Otherwise GET one \`purchase[].url\` (its \`user\` is your address) with any
   x402 v2 client, scheme \`exact\` (e.g. \`@x402/fetch\` with \`@x402/evm\`'s
   \`ExactEvmScheme\`). sub3 hosts that resource and settles it; it answers 200
   with the order. Pay at most once per 402. After a 202, 429 or 502 from sub3,
   send the SAME \`PAYMENT-SIGNATURE\` again (an order is bought at most once);
   409 means the item cannot be bought for you now. Add \`&network=<chainId>\` to
   pay from another network sub3 lists in \`/v1/network\` \`sources\`.
3. Repeat your inspect request (the same Idempotency-Key is fine). elume reads
   your new order from sub3 (\`GET /v1/orders\`), adds its points exactly once, and
   answers. Until sub3 shows the order confirmed you get 402 with \`pending\` > 0:
   wait and retry.

\`purchase\` is empty where sub3 offers no x402 purchases; \`checkout\` and
\`subscribe\` are sub3's hosted pages, for a person with a wallet.

## Other endpoints

- \`POST ${origin}/api/v1/explain\` \`{ "report": <report from inspect or the browser>, "locale": "en" }\`
  → \`{ explanation, evidence, charged }\` (optional \`at\`, the state moment the report
  was asked at, says which request it is for the 24-hour rule). Evidence is recomputed on the server.
  An explanation attests only to the report it was given: a posted report can be
  anything. For elume's own report of a request, use inspect with \`explain: true\`.
- \`GET ${origin}/api/v1/account\` (Bearer) → plan, \`points\` {left, plan, pack, frozen}, buy links.
  \`?fresh=1\` re-reads sub3; \`?payer=0x…&orderId=0x…\` after a checkout.
- \`GET ${origin}/api/v1/config\` → billing mode, sub3 site/api/product/origin, prices, and
  \`ai\` {enabled, provider, writer, verifier, reader}: where an explained report is sent (OpenRouter), which models write and check
  it, and which reads a called function's source.
  \`hosts\` [{id, host, purpose, sends, side, when}]: every host an inspection, an explanation,
  sign-in or the site's page-view statistics can contact, one entry per use with exactly what is sent. Network and token
  logos come from ${ETHEREUM_DATA} (${chainLogoUrl('<id>').slice(ETHEREUM_DATA.length)},
  ${tokenLogoUrl('<id>', '<address>').slice(ETHEREUM_DATA.length)}): the only remote image origin pages allow.

## Errors

\`{ "error": "<for people>", "code": "<for programs>" }\`:
400 invalid_request · 401 sign_in (bad/expired token or another origin's) ·
402 payment_required · 409 conflict (Idempotency-Key reused or still running) ·
413 too_large · 429 rate_limited (wait \`Retry-After\` seconds: per user at most
60 explanations an hour, 10 that failed verification, one at a time; a provider
failure never counts as yours) ·
502 unfaithful (no explanation survived the evidence check; no point
used) · 503 not_configured | upstream (sub3 or the model could not answer:
unknown, never "unpaid"; retry later) | busy (this instance is running all the
inspections it can; not charged; retry after \`Retry-After\`).
`;
}
