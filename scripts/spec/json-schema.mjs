/**
 * A small JSON Schema validator for the interface specifications under
 * docs/spec/ (VELA-RELAY-API-001's OpenRPC document, SIGNTHIS-PROTOCOL-001's
 * JSON Schemas, ELUME-API-001's OpenAPI document).
 *
 * It implements the subset of JSON Schema 2020-12 those documents use, and
 * refuses any other keyword, so a schema can never quietly say more than is
 * checked:
 *
 *   $ref (a JSON Pointer into the same document, "#/…"), type, enum, const,
 *   pattern, minLength, maxLength, minimum, maximum, minItems, maxItems,
 *   items, prefixItems, properties, required, additionalProperties,
 *   minProperties, maxProperties, propertyNames, allOf, anyOf, oneOf, not,
 *   if/then/else, uniqueItems.
 *
 * Annotations are ignored: $schema, $id, $comment, $defs, title,
 * description, examples, example (OpenAPI), default, format, deprecated, readOnly, writeOnly,
 * contentMediaType, contentEncoding.
 *
 * No dependency, so every consumer can use it: the independent client
 * (node), SignThis (bun test), Elume and the web wallet (vitest).
 *
 *   import { validate } from '…/scripts/spec/json-schema.mjs';
 *   const errors = validate(schema, value, { root: document });
 *   // [] when the value conforms; otherwise "path: what is wrong" strings.
 */

const ANNOTATIONS = new Set([
	'$schema',
	'$id',
	'$comment',
	'$defs',
	'title',
	'description',
	'examples',
	'example',
	'default',
	'format',
	'deprecated',
	'readOnly',
	'writeOnly',
	'contentMediaType',
	'contentEncoding'
]);

const KEYWORDS = new Set([
	'$ref',
	'type',
	'enum',
	'const',
	'pattern',
	'minLength',
	'maxLength',
	'minimum',
	'maximum',
	'minItems',
	'maxItems',
	'uniqueItems',
	'items',
	'prefixItems',
	'properties',
	'required',
	'additionalProperties',
	'minProperties',
	'maxProperties',
	'propertyNames',
	'allOf',
	'anyOf',
	'oneOf',
	'not',
	'if',
	'then',
	'else'
]);

/** The value at a JSON Pointer ("#/a/b") in `root`. Throws when it names nothing. */
export function resolvePointer(root, ref) {
	if (!ref.startsWith('#')) throw new Error(`only local references are supported: ${ref}`);
	const parts = ref
		.slice(1)
		.split('/')
		.filter((p, i) => i > 0 || p !== '')
		.map((p) => decodeURIComponent(p).replace(/~1/g, '/').replace(/~0/g, '~'));
	let node = root;
	for (const part of parts) {
		if (node === null || typeof node !== 'object' || !(part in node)) {
			throw new Error(`unresolvable reference ${ref}`);
		}
		node = node[part];
	}
	return node;
}

function typeOf(value) {
	if (value === null) return 'null';
	if (Array.isArray(value)) return 'array';
	if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
	return typeof value;
}

function typeMatches(expected, value) {
	const actual = typeOf(value);
	return expected === actual || (expected === 'number' && actual === 'integer');
}

function deepEqual(a, b) {
	if (a === b) return true;
	if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
	const ka = Object.keys(a);
	const kb = Object.keys(b);
	return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}

const patternCache = new Map();
function regex(pattern) {
	let re = patternCache.get(pattern);
	if (!re) {
		re = new RegExp(pattern, 'u');
		patternCache.set(pattern, re);
	}
	return re;
}

/** Throws on a keyword this validator does not implement. */
function checkKeywords(schema, path) {
	for (const key of Object.keys(schema)) {
		if (!KEYWORDS.has(key) && !ANNOTATIONS.has(key) && !key.startsWith('x-')) {
			throw new Error(`${path}: unsupported schema keyword "${key}"`);
		}
	}
}

function run(schema, value, path, ctx, errors) {
	if (schema === true) return;
	if (schema === false) {
		errors.push(`${path}: no value is allowed here`);
		return;
	}
	if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) {
		throw new Error(`${path}: a schema must be an object or a boolean`);
	}
	checkKeywords(schema, path);

	if (schema.$ref !== undefined) {
		run(resolvePointer(ctx.root, schema.$ref), value, path, ctx, errors);
	}
	if (schema.type !== undefined) {
		const types = Array.isArray(schema.type) ? schema.type : [schema.type];
		if (!types.some((t) => typeMatches(t, value))) {
			errors.push(`${path}: expected ${types.join(' | ')}, got ${typeOf(value)}`);
			return;
		}
	}
	if (schema.enum !== undefined && !schema.enum.some((e) => deepEqual(e, value))) {
		errors.push(`${path}: ${JSON.stringify(value)} is not one of ${JSON.stringify(schema.enum)}`);
	}
	if (schema.const !== undefined && !deepEqual(schema.const, value)) {
		errors.push(`${path}: expected ${JSON.stringify(schema.const)}, got ${JSON.stringify(value)}`);
	}

	if (typeof value === 'string') {
		const length = [...value].length;
		if (schema.pattern !== undefined && !regex(schema.pattern).test(value)) {
			errors.push(`${path}: ${JSON.stringify(value.length > 80 ? value.slice(0, 80) + '…' : value)} does not match ${schema.pattern}`);
		}
		if (schema.minLength !== undefined && length < schema.minLength) {
			errors.push(`${path}: shorter than ${schema.minLength}`);
		}
		if (schema.maxLength !== undefined && length > schema.maxLength) {
			errors.push(`${path}: longer than ${schema.maxLength}`);
		}
	}
	if (typeof value === 'number') {
		if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: below ${schema.minimum}`);
		if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path}: above ${schema.maximum}`);
	}
	if (Array.isArray(value)) {
		if (schema.minItems !== undefined && value.length < schema.minItems) {
			errors.push(`${path}: fewer than ${schema.minItems} items`);
		}
		if (schema.maxItems !== undefined && value.length > schema.maxItems) {
			errors.push(`${path}: more than ${schema.maxItems} items`);
		}
		if (schema.uniqueItems === true) {
			for (let i = 0; i < value.length; i++) {
				for (let j = i + 1; j < value.length; j++) {
					if (deepEqual(value[i], value[j])) errors.push(`${path}: items ${i} and ${j} are equal`);
				}
			}
		}
		const prefix = schema.prefixItems ?? [];
		prefix.forEach((s, i) => {
			if (i < value.length) run(s, value[i], `${path}[${i}]`, ctx, errors);
		});
		if (schema.items !== undefined) {
			for (let i = prefix.length; i < value.length; i++) run(schema.items, value[i], `${path}[${i}]`, ctx, errors);
		}
	}
	if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
		const keys = Object.keys(value);
		for (const key of schema.required ?? []) {
			if (!Object.hasOwn(value, key)) errors.push(`${path}: missing required "${key}"`);
		}
		if (schema.minProperties !== undefined && keys.length < schema.minProperties) {
			errors.push(`${path}: fewer than ${schema.minProperties} members`);
		}
		if (schema.maxProperties !== undefined && keys.length > schema.maxProperties) {
			errors.push(`${path}: more than ${schema.maxProperties} members`);
		}
		const properties = schema.properties ?? {};
		for (const key of keys) {
			const at = `${path}.${key}`;
			if (schema.propertyNames !== undefined) run(schema.propertyNames, key, `${at} (name)`, ctx, errors);
			if (Object.hasOwn(properties, key)) {
				run(properties[key], value[key], at, ctx, errors);
			} else if (schema.additionalProperties !== undefined) {
				if (schema.additionalProperties === false) errors.push(`${path}: unknown member "${key}"`);
				else run(schema.additionalProperties, value[key], at, ctx, errors);
			}
		}
	}

	for (const sub of schema.allOf ?? []) run(sub, value, path, ctx, errors);
	if (schema.anyOf !== undefined) {
		const passes = schema.anyOf.some((sub) => validateAt(sub, value, path, ctx).length === 0);
		if (!passes) errors.push(`${path}: matches none of anyOf`);
	}
	if (schema.oneOf !== undefined) {
		const passing = schema.oneOf.filter((sub) => validateAt(sub, value, path, ctx).length === 0).length;
		if (passing !== 1) {
			errors.push(
				passing === 0
					? `${path}: matches none of oneOf`
					: `${path}: matches ${passing} branches of oneOf, not exactly one`
			);
		}
	}
	if (schema.not !== undefined && validateAt(schema.not, value, path, ctx).length === 0) {
		errors.push(`${path}: matches a schema it must not`);
	}
	if (schema.if !== undefined) {
		const branch = validateAt(schema.if, value, path, ctx).length === 0 ? schema.then : schema.else;
		if (branch !== undefined) run(branch, value, path, ctx, errors);
	}
}

function validateAt(schema, value, path, ctx) {
	const errors = [];
	run(schema, value, path, ctx, errors);
	return errors;
}

/**
 * Validate `value` against `schema`. `options.root` is the document `$ref`s
 * resolve in (default: the schema itself). Returns the list of errors, empty
 * when the value conforms. Throws when the schema itself uses a keyword this
 * validator does not implement, or a reference that resolves to nothing.
 */
export function validate(schema, value, options = {}) {
	return validateAt(schema, value, options.path ?? '$', { root: options.root ?? schema });
}

/** As `validate`, but throws one error listing every problem. */
export function assertValid(schema, value, options = {}) {
	const errors = validate(schema, value, options);
	if (errors.length > 0) {
		throw new Error(`${options.label ?? 'value'} does not conform:\n  ${errors.join('\n  ')}`);
	}
}

/**
 * Every schema node reachable in `schema` (through properties, items, $ref
 * targets, …) uses only keywords this validator implements: a check that the
 * document can be fully checked, run once per document.
 */
export function assertSupported(schema, root = schema, path = '$', seen = new Set()) {
	if (typeof schema === 'boolean') return;
	if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) {
		throw new Error(`${path}: a schema must be an object or a boolean`);
	}
	if (seen.has(schema)) return;
	seen.add(schema);
	checkKeywords(schema, path);
	if (schema.$ref !== undefined) assertSupported(resolvePointer(root, schema.$ref), root, schema.$ref, seen);
	for (const key of ['items', 'additionalProperties', 'propertyNames', 'not', 'if', 'then', 'else']) {
		if (schema[key] !== undefined && typeof schema[key] !== 'boolean') {
			assertSupported(schema[key], root, `${path}.${key}`, seen);
		}
	}
	for (const key of ['prefixItems', 'allOf', 'anyOf', 'oneOf']) {
		(schema[key] ?? []).forEach((sub, i) => assertSupported(sub, root, `${path}.${key}[${i}]`, seen));
	}
	for (const [name, sub] of Object.entries(schema.properties ?? {})) {
		assertSupported(sub, root, `${path}.properties.${name}`, seen);
	}
	for (const [name, sub] of Object.entries(schema.$defs ?? {})) {
		assertSupported(sub, root, `${path}.$defs.${name}`, seen);
	}
	if (schema.pattern !== undefined) regex(schema.pattern);
}
