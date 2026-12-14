/**
 * The core's view as plain JSON: the generated classes become plain objects
 * with the same fields, the unions stay the `{ kind, … }` objects the browser
 * reads, and a bigint becomes its decimal string. Nothing is renamed, dropped
 * or reordered, so `ReportJson` has exactly the shape of `ViewModel.result`.
 */

/** JSON as it comes out of `toPlain`. */
export type Plain = null | boolean | number | string | Plain[] | { [key: string]: Plain };

export function toPlain(value: unknown): Plain {
	switch (typeof value) {
		case 'bigint':
			return value.toString(10);
		case 'string':
		case 'boolean':
			return value;
		case 'number':
			if (!Number.isFinite(value)) throw new TypeError('a non-finite number cannot be JSON');
			return value;
		case 'undefined':
			return null;
		case 'object': {
			if (value === null) return null;
			if (Array.isArray(value)) return value.map(toPlain);
			if (value instanceof Uint8Array) throw new TypeError('bytes are not part of the view');
			const out: { [key: string]: Plain } = {};
			for (const [key, field] of Object.entries(value)) {
				if (typeof field === 'function') continue;
				out[key] = toPlain(field);
			}
			return out;
		}
		default:
			throw new TypeError(`a ${typeof value} cannot be JSON`);
	}
}
