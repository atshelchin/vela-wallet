/**
 * A recipe's `eip712` step as the EIP-712 document it hashes, every step replaced by its result
 * (hex, or decimal in a uint256 slot); and back, as a step of literals. Used by derive.ts and
 * user-op.ts. Pure.
 */
import { bytesToBigint, bytesToHex } from '#lib/vendor/signthis/core/bytes.ts';
import {
	DOMAIN_FIELDS,
	parseEip712Types,
	type Eip712Schema,
	type Eip712Type
} from '#lib/vendor/signthis/core/eip712.ts';
import { hasOwn, isPlainObject, type JsonObject } from '#lib/vendor/signthis/core/shape.ts';

export type Results = Map<object, Uint8Array>;

// ---- recipe values as the engine reads them ----

/** An elementary value of the recipe: a step's result (hex, or decimal in a uint256 slot), else the literal. */
export function flatElementary(type: Eip712Type, json: unknown, results: Results): unknown {
	if (!isPlainObject(json)) return json;
	const result = results.get(json);
	if (!result) throw new Error('a step without a result');
	return type.kind === 'uint' ? bytesToBigint(result).toString() : bytesToHex(result);
}

function flatValue(
	schema: Eip712Schema,
	type: Eip712Type,
	json: unknown,
	results: Results
): unknown {
	switch (type.kind) {
		case 'struct':
			return flatStruct(schema, type.name, json as JsonObject, results);
		case 'array':
			return (json as unknown[]).map((v) => flatValue(schema, type.element, v, results));
		default:
			return flatElementary(type, json, results);
	}
}

function flatStruct(schema: Eip712Schema, name: string, json: JsonObject, results: Results) {
	const out: Record<string, unknown> = {};
	for (const f of schema.structs.get(name)!)
		out[f.name] = flatValue(schema, f.type, json[f.name], results);
	return out;
}

export interface TypedDoc {
	types: Record<string, { name: string; type: string }[]>;
	primaryType: string;
	domain: Record<string, unknown>;
	message: Record<string, unknown>;
}

/** An `eip712` step as the EIP-712 document it hashes: EIP712Domain listing the fields it signs. */
export function typedDocOf(step: JsonObject, results: Results): TypedDoc {
	const primaryType = step.primaryType as string;
	const schema = parseEip712Types(step.types, primaryType);
	const domainJson = step.domain as JsonObject;
	const fields = DOMAIN_FIELDS.filter((f) => hasOwn(domainJson, f.name));
	const domain: Record<string, unknown> = {};
	for (const f of fields) domain[f.name] = flatElementary(f.type, domainJson[f.name], results);
	return {
		types: {
			EIP712Domain: fields.map((f) => ({ name: f.name, type: f.typeString })),
			...(step.types as TypedDoc['types'])
		},
		primaryType,
		domain,
		message: flatStruct(schema, primaryType, step.message as JsonObject, results)
	};
}

/** The document back as a recipe step of literals (SignThis forbids EIP712Domain in `types`). */
export function stepOf(doc: TypedDoc, output?: 'preimage'): JsonObject {
	const { EIP712Domain: _domain, ...types } = doc.types;
	void _domain;
	return {
		op: 'eip712',
		domain: doc.domain,
		types,
		primaryType: doc.primaryType,
		message: doc.message,
		...(output ? { output } : {})
	};
}

export const isEip712 = (v: unknown): v is JsonObject => isPlainObject(v) && v.op === 'eip712';

/** The signed domain's chainId, decimal; null when none is signed. */
export function chainOf(doc: TypedDoc): string | null {
	const c = doc.domain.chainId;
	if (typeof c === 'number' && Number.isSafeInteger(c)) return String(c);
	return typeof c === 'string' && /^\d+$/.test(c) ? c : null;
}

export const addressOf = (v: unknown): string | null =>
	typeof v === 'string' && /^0x[0-9a-f]{40}$/.test(v) ? v : null;

export const quantity = (decimal: string) => `0x${BigInt(decimal).toString(16)}`;
