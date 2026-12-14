/** Types for json-schema.mjs (the interface specifications' validator). */
export type Schema = boolean | Record<string, unknown>;

export interface ValidateOptions {
	/** The document `$ref`s resolve in (default: the schema itself). */
	root?: unknown;
	/** Where the value sits, for error messages (default `$`). */
	path?: string;
	/** A name for the value in assertValid's error. */
	label?: string;
}

export function resolvePointer(root: unknown, ref: string): unknown;
export function validate(schema: Schema, value: unknown, options?: ValidateOptions): string[];
export function assertValid(schema: Schema, value: unknown, options?: ValidateOptions): void;
export function assertSupported(schema: Schema, root?: unknown, path?: string): void;
