/**
 * The digest the AirKeys phone signs for EIP-712 typed data (`eth_signTypedData_v4`), read as
 * strictly as the phone reads it (AirKeys PROTOCOL §10.3, `core/wallet/src/eip712.rs`), and hashed
 * with the vendored SignThis core (`#lib/vendor/signthis/core/eip712.ts`, `values.ts`,
 * `evaluate.ts`, `keccak256.ts`; not modified).
 *
 * The core reads SignThis's own literals (lowercase hex, decimal strings). Typed data is written
 * as a wallet writes it, so each value is first checked by the phone's rules and written as the
 * core's literal, by its declared type; the core then checks it again against its type and hashes:
 *
 *   uintN / intN  → a JSON integer up to 2^53 − 1 either way; a decimal string with no leading
 *                   zero (a `-` for intN only, never `-0`); or `0x` and 1 to 64 hex digits
 *   address       → `0x` and 40 hex digits, in lower case or with its EIP-55 checksum
 *   bytes, bytesN → `0x` and an even number of hex digits, any case (bytesN exactly N bytes)
 *   bool, string  → a JSON boolean, a JSON string
 *
 * And the phone's rules on the types: `EIP712Domain` is required, lists only EIP-712's five
 * members, each once and in EIP-712's order; every other type is used by the primary type, none
 * contains itself, the message nests at most 16 deep (each struct and array dimension counts one);
 * at most 64 types, 128 members a struct, names of 1 to 64 characters that are not a type's name.
 * The JSON itself (a member twice, a number that is not an exact integer) is checked by read.ts.
 * Pure; no network.
 */
import { bytesToHex } from '#lib/vendor/signthis/core/bytes.ts';
import {
	DOMAIN_FIELDS,
	DOMAIN_TYPE_NAME,
	eip712Digest,
	encodeType,
	hashStruct,
	makeSchema,
	parseEip712Types,
	type Eip712Schema,
	type Eip712Type
} from '#lib/vendor/signthis/core/eip712.ts';
import { malformed } from '#lib/vendor/signthis/core/errors.ts';
import { evaluate } from '#lib/vendor/signthis/core/evaluate.ts';
import { keccak256 } from '#lib/vendor/signthis/core/keccak256.ts';
import {
	checkFields,
	hasOwn,
	isPlainObject,
	type JsonObject
} from '#lib/vendor/signthis/core/shape.ts';
import { resolveStructValue } from '#lib/vendor/signthis/core/values.ts';

/** The phone's limits (eip712.rs). */
export const MAX_TYPES = 64;
export const MAX_MEMBERS = 128;
export const MAX_DEPTH = 16;
export const MAX_NAME = 64;

/** Safe's SafeTx type, exactly as `encodeType` writes it. */
export const SAFE_TX_TYPE =
	'SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)';
/** A Safe's domain (Safe v1.3.0 and later): the chain and the Safe. */
export const SAFE_DOMAIN_TYPE = 'EIP712Domain(uint256 chainId,address verifyingContract)';

export interface TypedDigest {
	/** keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), lowercase `0x` hex. */
	digest: string;
	domainSeparator: string;
	messageHash: string;
	primaryType: string;
	/** `encodeType` of the primary type and of the domain: the types exactly as signed. */
	encodedType: string;
	domainType: string;
}

/** EIP-55: the address with each letter upper case where the keccak of its lowercase hex says so. */
export function checksummed(address: string): string {
	const hex = address.slice(2).toLowerCase();
	const hash = bytesToHex(keccak256(new TextEncoder().encode(hex))).slice(2);
	let out = '0x';
	for (let i = 0; i < 40; i++) out += parseInt(hash[i], 16) >= 8 ? hex[i].toUpperCase() : hex[i];
	return out;
}

/** A step is never a value here: only literals reach the core. */
const NO_STEP = (): Uint8Array => {
	throw malformed('type_mismatch', 'object');
};

const HEX_EVEN = /^0x(?:[0-9a-fA-F]{2})*$/;
const DECIMAL = /^-?(?:0|[1-9][0-9]{0,77})$/;
const HEX_INTEGER = /^0x[0-9a-fA-F]{1,64}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;

/** An integer as the core's decimal literal (the core then checks its range for the type). */
function integerLiteral(json: unknown, what: string): string {
	if (typeof json === 'number') {
		// read.ts has refused any number token that is not an exact integer (no fraction, no
		// exponent, no -0, at most 2^53 − 1 either way).
		if (!Number.isSafeInteger(json) || Object.is(json, -0)) throw malformed('bad_number', what);
		return String(json);
	}
	if (typeof json !== 'string') throw malformed('type_mismatch', what);
	if (DECIMAL.test(json) && json !== '-0') return json;
	if (HEX_INTEGER.test(json)) return BigInt(json).toString();
	throw malformed('bad_number', what);
}

function hexLiteral(json: unknown, what: string): string {
	if (typeof json !== 'string' || !HEX_EVEN.test(json)) throw malformed('bad_hex', what);
	return json.toLowerCase();
}

function addressLiteral(json: unknown, what: string): string {
	if (typeof json !== 'string' || !ADDRESS.test(json)) throw malformed('bad_address', what);
	// Lower case, or checksummed: an address in capitals carries no checksum.
	if (json !== json.toLowerCase() && json !== checksummed(json))
		throw malformed('bad_checksum', what);
	return json.toLowerCase();
}

/** A value of this type, written as the core's literal (structs keep their keys as given). */
function literal(schema: Eip712Schema, type: Eip712Type, json: unknown, at: string): unknown {
	switch (type.kind) {
		case 'struct': {
			if (!isPlainObject(json)) throw malformed('type_mismatch', at);
			const out: JsonObject = { ...json };
			for (const f of schema.structs.get(type.name) ?? [])
				if (hasOwn(json, f.name))
					out[f.name] = literal(schema, f.type, json[f.name], `${at}.${f.name}`);
			return out;
		}
		case 'array':
			if (!Array.isArray(json)) throw malformed('type_mismatch', at);
			return json.map((v, i) => literal(schema, type.element, v, `${at}[${i}]`));
		case 'uint':
		case 'int':
			return integerLiteral(json, at);
		case 'address':
			return addressLiteral(json, at);
		case 'bytes':
		case 'fixedBytes':
			return hexLiteral(json, at);
		case 'bool':
		case 'string':
			// The core checks the JSON type itself.
			return json;
	}
}

/** Names a struct may not take (eip712.rs `reserved`): a type's name, or one that reads as a sized type. */
const RESERVED =
	/^(?:function|(?:uint|int|bytes|byte|fixed|ufixed)(?:[0-9].*)?|address|bool|string)$/;

/** The phone's checks on `types` that the core does not make: counts, names, the domain's order. */
function checkTypes(types: JsonObject): void {
	const names = Object.keys(types);
	if (names.length > MAX_TYPES) throw malformed('too_many_types');
	for (const name of names) {
		if (!IDENTIFIER.test(name) || RESERVED.test(name))
			throw malformed('bad_struct_name', name.slice(0, 64));
		const members = types[name];
		if (!Array.isArray(members)) throw malformed('bad_types', name);
		if (members.length > MAX_MEMBERS) throw malformed('too_many_members', name);
		for (const m of members)
			if (isPlainObject(m) && typeof m.name === 'string' && !IDENTIFIER.test(m.name))
				throw malformed('bad_field_name', name);
	}
}

/** The domain's members, as `EIP712Domain` declares them: EIP-712's own five, each once, in order. */
function domainFields(declared: unknown) {
	if (!Array.isArray(declared)) throw malformed('bad_types', DOMAIN_TYPE_NAME);
	let next = 0;
	return declared.map((entry) => {
		if (!isPlainObject(entry)) throw malformed('bad_types', DOMAIN_TYPE_NAME);
		checkFields(entry, ['name', 'type'], []);
		const at = DOMAIN_FIELDS.findIndex((f, i) => i >= next && f.name === entry.name);
		if (at < 0) throw malformed('bad_domain_field', String(entry.name).slice(0, 64));
		const field = DOMAIN_FIELDS[at];
		if (entry.type !== field.typeString) throw malformed('bad_domain_type', field.name);
		next = at + 1;
		return field;
	});
}

/** No struct contains itself; the primary type nests at most MAX_DEPTH deep. */
function checkGraph(schema: Eip712Schema, primary: string): void {
	const done = new Map<string, number>();
	const open = new Set<string>();
	const visit = (name: string): number => {
		const known = done.get(name);
		if (known !== undefined) return known;
		if (open.has(name)) throw malformed('recursive_type', name);
		open.add(name);
		let deepest = 0;
		for (const f of schema.structs.get(name) ?? []) {
			let t = f.type;
			let dims = 0;
			while (t.kind === 'array') {
				dims++;
				t = t.element;
			}
			deepest = Math.max(deepest, (t.kind === 'struct' ? visit(t.name) : 0) + dims);
		}
		open.delete(name);
		done.set(name, deepest + 1);
		return deepest + 1;
	};
	if (visit(primary) > MAX_DEPTH) throw malformed('too_deep');
}

/**
 * The digest of typed data `{types, primaryType, domain, message}`. Throws the core's RecipeError
 * (`malformed`/`unsupported`, with a reason token) for anything the phone would refuse.
 */
export function typedDataDigest(typedData: unknown): TypedDigest {
	if (!isPlainObject(typedData)) throw malformed('bad_typed_data');
	checkFields(typedData, ['types', 'primaryType', 'domain', 'message'], []);
	const { types, primaryType, domain, message } = typedData;
	if (!isPlainObject(types)) throw malformed('bad_types');
	if (typeof primaryType !== 'string') throw malformed('bad_primary_type');
	if (!hasOwn(types, DOMAIN_TYPE_NAME)) throw malformed('missing_field', DOMAIN_TYPE_NAME);
	if (primaryType === DOMAIN_TYPE_NAME) throw malformed('primary_domain');
	const { [DOMAIN_TYPE_NAME]: declared, ...structs } = types;
	checkTypes(structs);
	if (Array.isArray(declared) && declared.length > MAX_MEMBERS)
		throw malformed('too_many_members', DOMAIN_TYPE_NAME);

	const fields = domainFields(declared);
	const domainSchema = makeSchema(new Map([[DOMAIN_TYPE_NAME, fields]]));
	// The core refuses a type the primary type does not use, a name twice, a type that does not resolve.
	const schema = parseEip712Types(structs, primaryType);
	checkGraph(schema, primaryType);

	const domainValues = resolveStructValue(
		domainSchema,
		DOMAIN_TYPE_NAME,
		literal(domainSchema, { kind: 'struct', name: DOMAIN_TYPE_NAME }, domain, 'domain'),
		NO_STEP
	);
	const values = resolveStructValue(
		schema,
		primaryType,
		literal(schema, { kind: 'struct', name: primaryType }, message, primaryType),
		NO_STEP,
		// The core's own depth count (its limit is 32); the phone's 16 is checked on the types above.
		1
	);
	const domainSeparator = hashStruct(domainSchema, DOMAIN_TYPE_NAME, domainValues);
	const messageHash = hashStruct(schema, primaryType, values);
	return {
		digest: bytesToHex(eip712Digest(domainSeparator, messageHash)),
		domainSeparator: bytesToHex(domainSeparator),
		messageHash: bytesToHex(messageHash),
		primaryType,
		encodedType: encodeType(schema, primaryType),
		domainType: encodeType(domainSchema, DOMAIN_TYPE_NAME)
	};
}

/** EIP-191 version 0x45 (personal_sign): keccak256("\x19Ethereum Signed Message:\n" ‖ length ‖ bytes). */
export function personalDigest(message: Uint8Array): string {
	return bytesToHex(evaluate({ op: 'eip191', message: bytesToHex(message) }));
}
