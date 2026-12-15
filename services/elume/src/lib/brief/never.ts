/**
 * Exhaustive matching over the core's enums: `default: return unhandled(x, fallback)` is a type
 * error while a variant of `x` has no case (so a variant the core adds fails `svelte-check`
 * here, never falls through silently), and at run time — a wasm newer than these types —
 * returns `fallback`.
 */
export function unhandled<T>(value: never, fallback: T): T {
	void value;
	return fallback;
}

/**
 * One word per variant of a core enum, as a table the type checks is complete:
 * `wordOf(kind, { A: '…', B: '…' })`; a variant the table lacks is undefined at run time.
 */
export const wordOf = <K extends string, V>(
	kind: K,
	table: Record<NoInfer<K>, V>
): V | undefined => (Object.hasOwn(table, kind) ? table[kind] : undefined);
