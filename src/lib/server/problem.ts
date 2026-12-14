/**
 * An error that is an HTTP answer: `{ error, code, ...details }` with a
 * status. `error` is for people, `code` for programs (sub3's convention, so
 * an agent reads both APIs the same way).
 */
export type ProblemCode =
	| 'invalid_request'
	| 'too_large'
	| 'sign_in'
	| 'payment_required'
	| 'forbidden'
	| 'not_found'
	/** A transaction entered by its hash that is no one's request (a deposit): its receipt only. */
	| 'not_a_request'
	| 'conflict'
	| 'rate_limited'
	| 'busy'
	| 'not_configured'
	| 'upstream'
	| 'unfaithful'
	| 'internal';

export class Problem extends Error {
	readonly status: number;
	readonly code: ProblemCode;
	readonly details: Record<string, unknown>;
	readonly headers: Record<string, string>;

	constructor(
		status: number,
		code: ProblemCode,
		message: string,
		details: Record<string, unknown> = {},
		headers: Record<string, string> = {}
	) {
		super(message);
		this.name = 'Problem';
		this.status = status;
		this.code = code;
		this.details = details;
		this.headers = headers;
	}

	body(): Record<string, unknown> {
		return { error: this.message, code: this.code, ...this.details };
	}
}

export const isProblem = (error: unknown): error is Problem => error instanceof Problem;
