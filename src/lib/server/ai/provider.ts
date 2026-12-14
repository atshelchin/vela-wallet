/**
 * The model behind the explanation, behind an interface small enough to swap
 * (draft §8.6: the model is replaceable). A provider only transports and
 * meters: it returns the model's message and what the call cost, and decides
 * nothing about what the message means.
 */
import { priceOf } from './budget.ts';
import type { ExplainErrorCode, ExplainReason } from '#lib/explain/types.ts';

export interface ToolCall {
	id: string;
	type: 'function';
	function: { name: string; arguments: string };
}

export type ChatMessage =
	| { role: 'system' | 'user'; content: string }
	| { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
	| { role: 'tool'; tool_call_id: string; content: string };

export interface ToolSpec {
	type: 'function';
	function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface ChatRequest {
	model: string;
	messages: ChatMessage[];
	tools?: ToolSpec[];
	/** Strict JSON-schema output (for a reply without tools). */
	schema?: { name: string; schema: Record<string, unknown> };
	maxTokens: number;
	timeoutMs: number;
	/** Sent only when set (the writer sets it; models such as Claude 5.x refuse it). */
	temperature?: number;
	/**
	 * Reasoning effort; default off. Some endpoints (Claude Sonnet 5.5 through OpenRouter)
	 * refuse "off": the source reader asks for `low`.
	 */
	reasoning?: 'off' | 'low' | 'medium' | 'high';
}

/** What one call cost, as the provider reported it; nothing here is estimated. */
export interface Meter {
	model: string;
	provider: string;
	generationId: string | null;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	costUsd: number | null;
	ms: number;
	ok: boolean;
	error: string | null;
}

export interface ChatReply {
	message: { content: string | null; tool_calls?: ToolCall[] };
	/** `refusal`: the model or a filter declined; `length`: it ran out of tokens. */
	finish: 'stop' | 'tool_calls' | 'length' | 'refusal' | 'other';
	meter: Meter;
}

/** Why a provider call failed, typed (a subset of `ExplainReason`). */
export type ProviderReason = Extract<
	ExplainReason,
	| 'provider_refused_region'
	| 'provider_refused'
	| 'provider_rate_limited'
	| 'provider_error'
	| 'provider_timeout'
	| 'provider_unreachable'
	| 'provider_key_refused'
	| 'cancelled'
	| 'not_configured'
>;

/** A call that failed, with what it is known to have cost. */
export class ProviderError extends Error {
	readonly reason: ProviderReason;
	constructor(
		readonly code: Extract<ExplainErrorCode, 'upstream' | 'not_configured'>,
		message: string,
		readonly meter: Meter,
		reason?: ProviderReason
	) {
		super(message);
		this.name = 'ProviderError';
		this.reason = reason ?? reasonOfMeter(code, meter.error);
	}
}

/**
 * A refusal worth asking again at once: the region refusal and a 5xx are decided per request
 * upstream (another request often lands on another endpoint), as is a dropped connection.
 * Never a refused key, a moderation refusal, a rate limit or a timeout (which would only spend
 * the deadline again).
 */
export const RETRYABLE: ReadonlySet<ProviderReason> = new Set([
	'provider_refused_region',
	'provider_error',
	'provider_unreachable'
]);
/** Retries after a retryable refusal, and the pause before each (short: the deadline is shared). */
export const RETRY_BACKOFF_MS = [300, 900] as const;

/** A failure's reason from what its meter recorded (when the thrower named none). */
function reasonOfMeter(code: ProviderError['code'], error: string | null): ProviderReason {
	if (code === 'not_configured') return 'provider_key_refused';
	if (error === 'no answer in time') return 'provider_timeout';
	if (error === 'could not be reached') return 'provider_unreachable';
	if (error === 'cancelled') return 'cancelled';
	const http = /^HTTP (\d+): (.*)$/s.exec(error ?? '');
	return http ? reasonOfHttp(http[1], http[2]) : 'provider_error';
}

/** An HTTP failure, classified by its status and (for a 403) the provider's own words. */
export function reasonOfHttp(status: number | string, message: string): ProviderReason {
	const n = Number(status);
	if (n === 401) return 'provider_key_refused';
	if (n === 403)
		return /\bregion\b|\bcountry\b|\bterritor/i.test(message)
			? 'provider_refused_region'
			: 'provider_refused';
	if (n === 429) return 'provider_rate_limited';
	return 'provider_error';
}

/**
 * `chat` that asks again, up to `RETRY_BACKOFF_MS.length` times, after a retryable refusal,
 * when the pause and a call still fit in `timeLeft()` (above `minMs`). Every failed attempt
 * is handed to `failed` (recorded, never charged) before the next; the last one is thrown.
 */
export async function chatRetrying(
	provider: ChatProvider,
	request: ChatRequest,
	o: {
		timeLeft: () => number;
		minMs: number;
		failed: (error: ProviderError) => void;
		sleep?: (ms: number) => Promise<void>;
	}
): Promise<ChatReply> {
	const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
	for (let attempt = 0; ; attempt++) {
		try {
			return await provider.chat(
				attempt ? { ...request, timeoutMs: Math.min(request.timeoutMs, o.timeLeft()) } : request
			);
		} catch (error) {
			if (!(error instanceof ProviderError)) throw error;
			const pause = RETRY_BACKOFF_MS[attempt];
			const again =
				pause !== undefined && RETRYABLE.has(error.reason) && o.timeLeft() - pause >= o.minMs;
			if (!again) throw error;
			o.failed(error);
			await sleep(pause);
		}
	}
}

export interface ChatProvider {
	readonly name: string;
	/** Throws `ProviderError` when the call fails; every other outcome is a reply. */
	chat(request: ChatRequest): Promise<ChatReply>;
}

export const DEFAULT_MODEL = 'deepseek/deepseek-v4.1-flash';
/** Another model family than the writer's, so their mistakes are less likely to coincide. */
export const DEFAULT_VERIFIER_MODEL = 'anthropic/claude-haiku-5.5';
const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * The static system prompt marked for the provider's prompt cache where the model's
 * provider wants a marker (Anthropic's, through OpenRouter); others cache prefixes by
 * themselves (DeepSeek) or not at all. Nothing else changes in the request.
 */
const cacheable = (model: string, messages: ChatMessage[]): unknown[] =>
	model.startsWith('anthropic/')
		? messages.map((m) =>
				m.role === 'system'
					? {
							role: 'system',
							content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }]
						}
					: m
			)
		: messages;

interface Completion {
	id?: string;
	model?: string;
	provider?: string;
	choices?: {
		message?: { content?: string | null; refusal?: string | null; tool_calls?: ToolCall[] };
		finish_reason?: string | null;
	}[];
	usage?: {
		prompt_tokens?: number;
		completion_tokens?: number;
		cost?: number;
		prompt_tokens_details?: { cached_tokens?: number };
		completion_tokens_details?: { reasoning_tokens?: number };
	};
	error?: { code?: number | string; message?: string };
}

const FINISH: Record<string, ChatReply['finish']> = {
	stop: 'stop',
	tool_calls: 'tool_calls',
	length: 'length',
	content_filter: 'refusal'
};

/**
 * OpenRouter's OpenAI-compatible chat completions, plain fetch. Routes only to
 * upstreams that honour every parameter sent (tools, strict JSON schema),
 * turns reasoning off, asks for usage accounting, and sends no identifying
 * headers.
 */
export function openRouterProvider(options: {
	apiKey: string;
	fetch?: typeof fetch;
}): ChatProvider {
	const send = options.fetch ?? globalThis.fetch;

	return {
		name: 'openrouter',
		async chat({ model, messages, tools, schema, maxTokens, timeoutMs, temperature, reasoning }) {
			const started = Date.now();
			const meter = (over: Partial<Meter>): Meter => ({
				model,
				provider: '',
				generationId: null,
				promptTokens: 0,
				completionTokens: 0,
				reasoningTokens: 0,
				cachedTokens: 0,
				costUsd: null,
				ms: Date.now() - started,
				ok: false,
				error: null,
				...over
			});

			// A model with no price is never called: its cost could not be bounded (budget.ts).
			const price = (() => {
				try {
					return priceOf(model);
				} catch (error) {
					throw new ProviderError(
						'not_configured',
						(error as Error).message,
						meter({ error: 'unpriced model' }),
						'not_configured'
					);
				}
			})();
			let response: Response;
			let body: Completion;
			try {
				response = await send(ENDPOINT, {
					method: 'POST',
					headers: {
						authorization: `Bearer ${options.apiKey}`,
						'content-type': 'application/json'
					},
					body: JSON.stringify({
						model,
						messages: cacheable(model, messages),
						...(tools && { tools, tool_choice: 'auto' }),
						...(schema && {
							response_format: { type: 'json_schema', json_schema: { ...schema, strict: true } }
						}),
						// The explanation waits on these calls: route to the endpoint answering soonest, among
						// those charging no more than the price table (the run's ceiling rests on it).
						provider: {
							require_parameters: true,
							sort: 'latency',
							max_price: { prompt: price.in, completion: price.out }
						},
						reasoning:
							!reasoning || reasoning === 'off' ? { enabled: false } : { effort: reasoning },
						// Only when asked for: some models refuse a sampling parameter, and
						// with require_parameters that would leave no endpoint at all.
						...(temperature !== undefined && { temperature }),
						max_tokens: maxTokens,
						usage: { include: true }
					}),
					signal: AbortSignal.timeout(timeoutMs)
				});
				// A body that is not JSON (an HTML 502 page) is a failed answer of that status, not
				// an unreachable provider.
				const text = await response.text();
				try {
					body = JSON.parse(text) as Completion;
				} catch {
					body = response.ok ? {} : { error: { code: response.status, message: 'not JSON' } };
				}
			} catch (error) {
				const name = error instanceof Error ? error.name : '';
				const reason =
					name === 'TimeoutError'
						? 'no answer in time'
						: name === 'AbortError'
							? 'cancelled'
							: 'could not be reached';
				throw new ProviderError(
					'upstream',
					`the model provider ${reason === 'cancelled' ? 'call was cancelled' : reason}`,
					meter({ error: reason }),
					reason === 'no answer in time'
						? 'provider_timeout'
						: reason === 'cancelled'
							? 'cancelled'
							: 'provider_unreachable'
				);
			}

			const u = body.usage;
			const metered = {
				model: body.model || model,
				provider: body.provider ?? '',
				generationId: body.id ?? null,
				promptTokens: u?.prompt_tokens ?? 0,
				completionTokens: u?.completion_tokens ?? 0,
				reasoningTokens: u?.completion_tokens_details?.reasoning_tokens ?? 0,
				cachedTokens: u?.prompt_tokens_details?.cached_tokens ?? 0,
				costUsd: typeof u?.cost === 'number' ? u.cost : null
			};
			if (!response.ok || body.error) {
				const status = body.error?.code ?? response.status;
				const error = `HTTP ${response.status}: ${body.error?.message ?? 'error'}`.slice(0, 300);
				// Only 401 is the key. 403 is a refusal of this request (moderation, a model
				// not offered in the region the call comes from): the provider's own words say which.
				const code = status === 401 ? 'not_configured' : 'upstream';
				const reason = reasonOfHttp(status, body.error?.message ?? '');
				throw new ProviderError(
					code,
					code === 'not_configured'
						? 'the model provider rejected the key'
						: status === 403
							? `the model provider refused the request (403: ${body.error?.message ?? 'forbidden'})`.slice(
									0,
									200
								)
							: `the model provider failed (${status})`,
					meter({ ...metered, error }),
					reason
				);
			}

			const choice = body.choices?.[0];
			const finish = choice?.message?.refusal
				? 'refusal'
				: (FINISH[choice?.finish_reason ?? ''] ?? 'other');
			return {
				message: {
					content: choice?.message?.content ?? null,
					...(choice?.message?.tool_calls?.length && { tool_calls: choice.message.tool_calls })
				},
				finish,
				meter: meter({ ...metered, ok: true })
			};
		}
	};
}
