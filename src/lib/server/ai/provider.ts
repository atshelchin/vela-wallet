/**
 * The model behind the explanation, behind an interface small enough to swap
 * (draft §8.6: the model is replaceable). A provider only transports and
 * meters: it returns the model's message and what the call cost, and decides
 * nothing about what the message means.
 */
import type { ExplainErrorCode } from '#lib/explain/types.ts';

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

/** A call that failed, with what it is known to have cost. */
export class ProviderError extends Error {
	constructor(
		readonly code: Extract<ExplainErrorCode, 'upstream' | 'not_configured'>,
		message: string,
		readonly meter: Meter
	) {
		super(message);
		this.name = 'ProviderError';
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
						// The explanation waits on these calls: route to the endpoint answering soonest.
						provider: { require_parameters: true, sort: 'latency' },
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
				body = (await response.json()) as Completion;
			} catch (error) {
				const reason =
					error instanceof Error && error.name === 'TimeoutError'
						? 'no answer in time'
						: 'could not be reached';
				throw new ProviderError(
					'upstream',
					`the model provider ${reason}`,
					meter({ error: reason })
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
					meter({ ...metered, error })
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
