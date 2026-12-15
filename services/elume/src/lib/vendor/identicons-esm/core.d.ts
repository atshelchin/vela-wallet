/** Types for the vendored identicons-esm core (only what Elume uses). */
export function a(
	input: string,
	options?: { shouldValidateAddress?: boolean; format?: 'svg' | string }
): string;
export function m(input: string): string;
export function u(input: string): { colors: Record<string, string>; sections: Record<string, string> };
