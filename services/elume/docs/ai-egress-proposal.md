# Proposal (not wired): pin the AI calls to one egress region

**Status:** a proposal for the owner. Nothing here is deployed, bound or imported. The
alternative is fallback models (measured separately). Measured on 22 Nov: OpenRouter refused
`anthropic/claude-haiku-5.5` and `anthropic/claude-sonnet-5.5` "for your region" on 8 of 8 runs
around 21:28–21:38 UTC, then on 0 of 321 calls a few hours later from the same machine. The
refusal is decided per request, by where the call comes from.

## What changes

Only the OpenRouter calls move. Everything else stays in the SvelteKit Worker. The AI layer
already takes its `fetch` as a parameter (`explain(view, locale, env, fetcher)`), so the change
is which `fetch` `explainRecorded` in `src/lib/server/handlers.ts` hands it.

1. **A small second Worker, `elume-ai-egress`, holding one Durable Object class `AiEgress`.**
   It is separate because `@sveltejs/adapter-cloudflare` does not export Durable Object classes
   from the app's worker.
   - The object forwards only `POST https://openrouter.ai/api/v1/chat/completions`, with a
     body cap and no other host.
   - The key moves into this Worker's own secret (`openrouter_key`). The app sends the body
     without a key, and the key never crosses the binding.
2. **The app binds it and gets the object with a location hint:**

```ts
// src/lib/server/ai-egress.ts (proposal)
export const egressFetch =
	(ns: DurableObjectNamespace, hint: DurableObjectLocationHint): typeof fetch =>
	(input, init) => {
		// A few objects, so concurrent explanations do not all queue on one; the hint is honoured
		// when an object is first created, so the names are fixed per region.
		const id = ns.idFromName(`openrouter:${hint}:${Math.floor(Math.random() * 4)}`);
		return ns.get(id, { locationHint: hint }).fetch(new Request(input, init));
	};

// workers/ai-egress/index.ts (proposal)
export class AiEgress extends DurableObject<{ openrouter_key: string }> {
	async fetch(request: Request) {
		const url = new URL(request.url);
		if (request.method !== 'POST' || url.href !== 'https://openrouter.ai/api/v1/chat/completions')
			return new Response('not allowed', { status: 403 });
		const headers = new Headers({ 'content-type': 'application/json' });
		headers.set('authorization', `Bearer ${this.env.openrouter_key}`);
		return fetch(url, { method: 'POST', headers, body: request.body, signal: request.signal });
	}
}
```

3. **`wrangler.jsonc` (app):**
   `"durable_objects": { "bindings": [{ "name": "AI_EGRESS", "class_name": "AiEgress", "script_name": "elume-ai-egress" }] }`
   and `"vars": { "ELUME_AI_EGRESS": "enam" }`. With the variable unset, today's direct `fetch`
   stays.
   - **`wrangler.jsonc` (egress Worker):** its own `main`, the same class binding, and
     `"migrations": [{ "tag": "v1", "new_sqlite_classes": ["AiEgress"] }]`.
   - **Secret:** `wrangler secret put openrouter_key --name elume-ai-egress`.
4. **`handlers.ts`:** `const upstream = env.AI_EGRESS && env.ELUME_AI_EGRESS ? egressFetch(...) : deps.fetch ?? fetch`.
   The source fetches (Sourcify, Blockscout) and the RPC read stay direct. Only the provider's
   URL goes through the egress.

## Choosing the region

Hints: `wnam`, `enam`, `sam`, `weur`, `eeur`, `apac`, `oc`, `afr`, `me`.

- Pick one where the measurement below passes for both Anthropic models. `enam` and `weur` are
  the likely first tries.
- A hint is a preference, not a guarantee: Cloudflare places the object in or near that
  region, and an object keeps its place once created.
- `jurisdiction: "eu"` (`ns.jurisdiction("eu")`) is a hard boundary, if the owner prefers one.
- Smart Placement (`"placement": { "mode": "smart" }`) is the cheaper option, with no second
  Worker. But it moves the whole app Worker to wherever its back-end calls are fastest, which
  is not chosen for the provider's region rules. It is unpredictable for this purpose.

## Latency and cost

- **Latency:** one extra hop per model call, from the visitor's Cloudflare location to the
  object's region. Within a continent about 10–40 ms; across an ocean about 80–150 ms.
- **Per explanation:** 4–8 calls, so typically +0.1–0.3 s; +0.5–1.2 s for a visitor on another
  continent. Today's p50 is 5–11 s.
- **Cost:** Durable Object requests and duration (wall time while awaiting OpenRouter, roughly
  2–15 s per call), so a fraction of a cent per thousand explanations at current volume. No
  storage is used.

## How to verify after deploy

1. **Placement:** a `GET /__where` on the object returns its location (for example
   `request.cf?.colo`, or a fetch of `https://www.cloudflare.com/cdn-cgi/trace` from inside it:
   its `colo=` and `loc=`). Expect the hinted region.
2. **Provider:** a tiny strict-schema call to each of the writer, verifier and reader through
   the egress, 20 times each. Expect no `HTTP 403 … region` (`provider_refused_region`).
3. **In production:** `ai_runs.reason` (migration 0007) and the `ai_failed` log lines. Watch
   `provider_refused_region` per day drop to 0, and compare `ms` p50/p95 before and after.
4. **Rollback:** unset `ELUME_AI_EGRESS`. The direct path returns with no redeploy of the
   egress Worker.
