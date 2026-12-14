// Vendored from signthis.dev src/core/eip712.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// EIP-712 typed structured data hashing.
// Reference: EIP-712, "Typed structured data hashing and signing" — sections
// "Definition of typed structured data", "Definition of encodeType",
// "Definition of encodeData", "Definition of hashStruct", "Definition of domainSeparator".

import { encodeWord, type AbiValue } from "./abi-encode.ts";
import {
  type ElementaryType,
  MAX_TYPE_DEPTH,
  parseArraySuffixes,
  parseElementaryType,
  isUnsupportedTypeName,
  TypeCursor,
} from "./abi-types.ts";
import { concatBytes, utf8Encode } from "./bytes.ts";
import { malformed, unsupported } from "./errors.ts";
import { keccak256 } from "./keccak256.ts";
import { checkFields, IDENTIFIER, isPlainObject } from "./shape.ts";

export type Eip712Type =
  | ElementaryType
  | { kind: "array"; element: Eip712Type; length: number | null }
  | { kind: "struct"; name: string };

export interface Eip712Field {
  name: string;
  type: Eip712Type;
  /** The type exactly as written, used in encodeType. */
  typeString: string;
}

export interface Eip712Schema {
  structs: Map<string, Eip712Field[]>;
  /** Cache of typeHash per struct name. */
  typeHashes: Map<string, Uint8Array>;
}

export const DOMAIN_TYPE_NAME = "EIP712Domain";

/** The EIP712Domain fields in the order EIP-712 lists them. */
export const DOMAIN_FIELDS: readonly Eip712Field[] = [
  { name: "name", type: { kind: "string" }, typeString: "string" },
  { name: "version", type: { kind: "string" }, typeString: "string" },
  { name: "chainId", type: { kind: "uint", bits: 256 }, typeString: "uint256" },
  { name: "verifyingContract", type: { kind: "address" }, typeString: "address" },
  { name: "salt", type: { kind: "fixedBytes", size: 32 }, typeString: "bytes32" },
];

export function makeSchema(structs: Map<string, Eip712Field[]>): Eip712Schema {
  return { structs, typeHashes: new Map() };
}

function parseFieldType(text: string, structNames: ReadonlySet<string>): Eip712Type {
  const cursor = new TypeCursor(text);
  const baseName = cursor.readWhile(/[A-Za-z0-9_$]/);
  let base: Eip712Type;
  const elementary = parseElementaryType(baseName);
  if (elementary !== null) {
    base = elementary;
  } else if (structNames.has(baseName)) {
    base = { kind: "struct", name: baseName };
  } else if (isUnsupportedTypeName(baseName)) {
    throw unsupported("unsupported_type", baseName);
  } else {
    throw malformed("unknown_type", text);
  }

  let suffixes = 0;
  const type = parseArraySuffixes<Eip712Type>(cursor, base, (element, length) => {
    suffixes++;
    return { kind: "array", element, length };
  });
  if (!cursor.atEnd()) {
    throw malformed("bad_type", text);
  }
  if (suffixes + 1 > MAX_TYPE_DEPTH) {
    throw malformed("type_too_deep", text);
  }
  return type;
}

/** The struct a type refers to, looking through arrays; null for elementary types. */
function referencedStruct(type: Eip712Type): string | null {
  let inner = type;
  while (inner.kind === "array") {
    inner = inner.element;
  }
  return inner.kind === "struct" ? inner.name : null;
}

/** Every struct reachable from `primary`, not including `primary` itself. */
function dependencies(schema: Eip712Schema, primary: string): Set<string> {
  const found = new Set<string>();
  const pending = [primary];
  while (pending.length > 0) {
    const name = pending.pop()!;
    for (const field of schema.structs.get(name) ?? []) {
      const struct = referencedStruct(field.type);
      if (struct !== null && struct !== primary && !found.has(struct)) {
        found.add(struct);
        pending.push(struct);
      }
    }
  }
  return found;
}

/**
 * Validates the `types` of an `eip712` step and returns its schema.
 * `types` is `{ StructName: [ { "name": …, "type": … }, … ], … }` without EIP712Domain.
 * Every struct must be reachable from `primaryType`.
 */
export function parseEip712Types(json: unknown, primaryType: string): Eip712Schema {
  if (!isPlainObject(json)) {
    throw malformed("bad_types");
  }
  const structNames = new Set(Object.keys(json));
  for (const name of structNames) {
    if (name === DOMAIN_TYPE_NAME) {
      throw malformed("domain_in_types");
    }
    // A struct name may not be an elementary type name, or it would be ambiguous.
    if (!IDENTIFIER.test(name) || parseElementaryType(name) !== null || isUnsupportedTypeName(name)) {
      throw malformed("bad_struct_name", name);
    }
  }

  const structs = new Map<string, Eip712Field[]>();
  for (const name of structNames) {
    const fieldList = json[name];
    if (!Array.isArray(fieldList)) {
      throw malformed("bad_types", name);
    }
    const fields: Eip712Field[] = [];
    const seen = new Set<string>();
    for (const entry of fieldList) {
      if (!isPlainObject(entry)) {
        throw malformed("bad_types", name);
      }
      checkFields(entry, ["name", "type"], []);
      const fieldName = entry.name;
      const typeString = entry.type;
      if (typeof fieldName !== "string" || !IDENTIFIER.test(fieldName)) {
        throw malformed("bad_field_name", name);
      }
      if (typeof typeString !== "string") {
        throw malformed("bad_type", name);
      }
      if (seen.has(fieldName)) {
        throw malformed("duplicate_field", `${name}.${fieldName}`);
      }
      seen.add(fieldName);
      fields.push({ name: fieldName, type: parseFieldType(typeString, structNames), typeString });
    }
    structs.set(name, fields);
  }

  if (!structs.has(primaryType)) {
    throw malformed("unknown_primary_type", primaryType);
  }
  const schema = makeSchema(structs);
  const used = dependencies(schema, primaryType);
  for (const name of structNames) {
    if (name !== primaryType && !used.has(name)) {
      throw malformed("unused_type", name);
    }
  }
  return schema;
}

function fieldsOf(schema: Eip712Schema, name: string): Eip712Field[] {
  const fields = schema.structs.get(name);
  if (fields === undefined) {
    throw malformed("unknown_type", name);
  }
  return fields;
}

/**
 * encodeType: `Name(type1 name1,…)` for the struct, followed by every struct it
 * references, each once, sorted by name.
 */
export function encodeType(schema: Eip712Schema, primary: string): string {
  // EIP-712 says "sorted by name"; reference implementations compare code units, as Array.sort does.
  const names = [primary, ...[...dependencies(schema, primary)].sort()];
  return names
    .map((name) => {
      const members = fieldsOf(schema, name).map((field) => `${field.typeString} ${field.name}`);
      return `${name}(${members.join(",")})`;
    })
    .join("");
}

export function typeHash(schema: Eip712Schema, name: string): Uint8Array {
  let hash = schema.typeHashes.get(name);
  if (hash === undefined) {
    hash = keccak256(utf8Encode(encodeType(schema, name)));
    schema.typeHashes.set(name, hash);
  }
  return hash;
}

function expectList(value: AbiValue, length: number | null, what: string): AbiValue[] {
  if (!Array.isArray(value)) {
    throw malformed("type_mismatch", what);
  }
  if (length !== null && value.length !== length) {
    throw malformed("wrong_length", what);
  }
  return value;
}

/**
 * encodeData of one member: 32 bytes.
 *   bytes, string → keccak256 of the contents
 *   arrays        → keccak256 of the concatenated encodeData of the elements
 *   structs       → hashStruct
 *   other atomic  → their ABI word
 */
function encodeMember(schema: Eip712Schema, type: Eip712Type, value: AbiValue): Uint8Array {
  switch (type.kind) {
    case "struct":
      return hashStruct(schema, type.name, value);
    case "array": {
      const items = expectList(value, type.length, "array");
      return keccak256(concatBytes(items.map((item) => encodeMember(schema, type.element, item))));
    }
    case "bytes":
      if (!(value instanceof Uint8Array)) {
        throw malformed("type_mismatch", "bytes");
      }
      return keccak256(value);
    case "string":
      if (typeof value !== "string") {
        throw malformed("type_mismatch", "string");
      }
      return keccak256(utf8Encode(value));
    default:
      return encodeWord(type, value);
  }
}

/**
 * hashStruct(s) = keccak256(typeHash ‖ encodeData(s)).
 * `value` holds the member values in the order of the struct's fields.
 */
export function hashStruct(schema: Eip712Schema, name: string, value: AbiValue): Uint8Array {
  const fields = fieldsOf(schema, name);
  const members = expectList(value, null, name);
  if (members.length !== fields.length) {
    throw malformed("struct_keys", name);
  }
  const parts = [typeHash(schema, name)];
  fields.forEach((field, i) => parts.push(encodeMember(schema, field.type, members[i]!)));
  return keccak256(concatBytes(parts));
}

/** The 66 bytes `0x19 0x01 ‖ domainSeparator ‖ hashStruct(message)`. */
export function eip712Preimage(domainSeparator: Uint8Array, messageHash: Uint8Array): Uint8Array {
  return concatBytes([Uint8Array.of(0x19, 0x01), domainSeparator, messageHash]);
}

export function eip712Digest(domainSeparator: Uint8Array, messageHash: Uint8Array): Uint8Array {
  return keccak256(eip712Preimage(domainSeparator, messageHash));
}
