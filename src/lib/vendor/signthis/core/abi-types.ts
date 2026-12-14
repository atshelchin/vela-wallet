// Vendored from signthis.dev src/core/abi-types.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Solidity ABI type strings: parsing, formatting and the static/dynamic rule.
// Grammar accepted (canonical form only, no spaces, no aliases such as `uint`):
//   type   := base ( "[]" | "[" k "]" )*         k = 1, 2, … without leading zeros
//   base   := elementary | "(" type ( "," type )* ")"
//   elementary := address | bool | string | bytes | bytesN (1..32) | uintN | intN (8..256, step 8)

import { malformed, unsupported } from "./errors.ts";

export type ElementaryType =
  | { kind: "uint"; bits: number }
  | { kind: "int"; bits: number }
  | { kind: "address" }
  | { kind: "bool" }
  | { kind: "fixedBytes"; size: number }
  | { kind: "bytes" }
  | { kind: "string" };

export type AbiType =
  | ElementaryType
  | { kind: "array"; element: AbiType; length: number | null }
  | { kind: "tuple"; components: AbiType[] };

/** The deepest nesting of arrays and tuples a type string may have. */
export const MAX_TYPE_DEPTH = 32;

const SIZED_INTEGER = /^(u?int)([1-9][0-9]*)$/;
const SIZED_BYTES = /^bytes([1-9][0-9]*)$/;
// Real Solidity types this implementation does not accept.
const UNSUPPORTED_TYPE = /^(u?fixed([1-9][0-9]*x[1-9][0-9]*)?|function)$/;

/** Returns the elementary type with this exact name, or null if the name is not one. */
export function parseElementaryType(name: string): ElementaryType | null {
  if (name === "address" || name === "bool" || name === "string" || name === "bytes") {
    return { kind: name };
  }
  const integer = SIZED_INTEGER.exec(name);
  if (integer) {
    const bits = Number(integer[2]);
    if (bits % 8 !== 0 || bits < 8 || bits > 256) {
      return null;
    }
    return { kind: integer[1] === "uint" ? "uint" : "int", bits };
  }
  const fixedBytes = SIZED_BYTES.exec(name);
  if (fixedBytes) {
    const size = Number(fixedBytes[1]);
    if (size > 32) {
      return null;
    }
    return { kind: "fixedBytes", size };
  }
  return null;
}

/** True for names that are real Solidity types but are not accepted (fixed point, function). */
export function isUnsupportedTypeName(name: string): boolean {
  return UNSUPPORTED_TYPE.test(name);
}

/** A cursor over a type string, used by the parsers in this file and by eip712.ts. */
export class TypeCursor {
  readonly text: string;
  position = 0;

  constructor(text: string) {
    this.text = text;
  }

  peek(): string {
    return this.text.charAt(this.position);
  }

  atEnd(): boolean {
    return this.position >= this.text.length;
  }

  expect(char: string): void {
    if (this.peek() !== char) {
      throw malformed("bad_type", this.text);
    }
    this.position++;
  }

  /** Reads the longest run of characters matching `allowed` (a one-character pattern). */
  readWhile(allowed: RegExp): string {
    const start = this.position;
    while (!this.atEnd() && allowed.test(this.peek())) {
      this.position++;
    }
    return this.text.slice(start, this.position);
  }
}

/**
 * Reads any number of `[]` / `[k]` suffixes after a base type.
 * Generic so eip712.ts can use it for its own element types.
 */
export function parseArraySuffixes<T>(
  cursor: TypeCursor,
  base: T,
  wrap: (element: T, length: number | null) => T,
): T {
  let type = base;
  let count = 0;
  while (cursor.peek() === "[") {
    cursor.expect("[");
    let length: number | null = null;
    if (cursor.peek() !== "]") {
      const digits = cursor.readWhile(/[0-9]/);
      if (!/^[1-9][0-9]*$/.test(digits) || !Number.isSafeInteger(Number(digits))) {
        throw malformed("bad_type", cursor.text);
      }
      length = Number(digits);
    }
    cursor.expect("]");
    count++;
    if (count > MAX_TYPE_DEPTH) {
      throw malformed("type_too_deep", cursor.text);
    }
    type = wrap(type, length);
  }
  return type;
}

function elementaryOrThrow(name: string, text: string): ElementaryType {
  const type = parseElementaryType(name);
  if (type !== null) {
    return type;
  }
  if (isUnsupportedTypeName(name)) {
    throw unsupported("unsupported_type", name);
  }
  throw malformed("bad_type", text);
}

function wrapArray(element: AbiType, length: number | null): AbiType {
  return { kind: "array", element, length };
}

function parseTypeAt(cursor: TypeCursor, parenDepth: number): AbiType {
  let base: AbiType;
  if (cursor.peek() === "(") {
    const components = parseListAt(cursor, parenDepth + 1);
    if (components.length === 0) {
      throw malformed("bad_type", cursor.text);
    }
    base = { kind: "tuple", components };
  } else {
    base = elementaryOrThrow(cursor.readWhile(/[a-z0-9]/), cursor.text);
  }
  return parseArraySuffixes(cursor, base, wrapArray);
}

/** Parses "(" [type ("," type)*] ")". An empty list is allowed here (function parameters). */
function parseListAt(cursor: TypeCursor, parenDepth: number): AbiType[] {
  if (parenDepth > MAX_TYPE_DEPTH) {
    throw malformed("type_too_deep", cursor.text);
  }
  cursor.expect("(");
  const types: AbiType[] = [];
  if (cursor.peek() === ")") {
    cursor.expect(")");
    return types;
  }
  types.push(parseTypeAt(cursor, parenDepth));
  while (cursor.peek() === ",") {
    cursor.expect(",");
    types.push(parseTypeAt(cursor, parenDepth));
  }
  cursor.expect(")");
  return types;
}

/** Nesting depth of a type: 1 for an elementary type, +1 per array or tuple around it. */
export function typeDepth(type: AbiType): number {
  switch (type.kind) {
    case "array":
      return 1 + typeDepth(type.element);
    case "tuple": {
      let deepest = 0;
      for (const component of type.components) {
        deepest = Math.max(deepest, typeDepth(component));
      }
      return 1 + deepest;
    }
    default:
      return 1;
  }
}

function checkDepth(type: AbiType, text: string): void {
  if (typeDepth(type) > MAX_TYPE_DEPTH) {
    throw malformed("type_too_deep", text);
  }
}

/** Parses a canonical ABI type string such as `uint256`, `(address,uint256)[]` or `bytes32[2]`. */
export function parseAbiType(text: string): AbiType {
  const cursor = new TypeCursor(text);
  const type = parseTypeAt(cursor, 0);
  if (!cursor.atEnd()) {
    throw malformed("bad_type", text);
  }
  checkDepth(type, text);
  return type;
}

export interface FunctionSignature {
  name: string;
  params: AbiType[];
}

const FUNCTION_NAME = /^[A-Za-z_$][A-Za-z0-9_$]*/;

/** Parses a canonical function signature such as `transfer(address,uint256)`. */
export function parseFunctionSignature(text: string): FunctionSignature {
  const nameMatch = FUNCTION_NAME.exec(text);
  if (!nameMatch) {
    throw malformed("bad_signature", text);
  }
  const cursor = new TypeCursor(text);
  cursor.position = nameMatch[0].length;
  if (cursor.peek() !== "(") {
    throw malformed("bad_signature", text);
  }
  const params = parseListAt(cursor, 0);
  if (!cursor.atEnd()) {
    throw malformed("bad_signature", text);
  }
  for (const param of params) {
    checkDepth(param, text);
  }
  return { name: nameMatch[0], params };
}

export function formatAbiType(type: AbiType): string {
  switch (type.kind) {
    case "uint":
    case "int":
      return `${type.kind}${type.bits}`;
    case "fixedBytes":
      return `bytes${type.size}`;
    case "array":
      return `${formatAbiType(type.element)}[${type.length === null ? "" : type.length}]`;
    case "tuple":
      return `(${type.components.map(formatAbiType).join(",")})`;
    default:
      return type.kind;
  }
}

/** ABI spec: bytes, string, T[] are dynamic; T[k] and tuples are dynamic if any part is. */
export function isDynamicType(type: AbiType): boolean {
  switch (type.kind) {
    case "bytes":
    case "string":
      return true;
    case "array":
      return type.length === null || isDynamicType(type.element);
    case "tuple":
      return type.components.some(isDynamicType);
    default:
      return false;
  }
}
