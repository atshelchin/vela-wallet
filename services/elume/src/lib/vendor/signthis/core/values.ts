// Vendored from signthis.dev src/core/values.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Reading recipe values: a JSON literal or a step, checked against its declared type.
//
// Literals (decided interpretation of SPEC §3.1):
//   address, bytes, bytesN → lowercase 0x hex string
//   uintN, intN            → decimal string, no leading zeros, no "+", "-" only for intN, no "-0"
//   bool                   → true / false
//   string                 → JSON string
//   arrays, ABI tuples     → JSON arrays;  EIP-712 structs → JSON objects keyed by field name
// A step (an object) may stand for bytes, for bytesN when it yields exactly N bytes,
// or for uint256 when it yields exactly 32 bytes (read big-endian).

import { type AbiValue, checkElementaryValue } from "./abi-encode.ts";
import type { AbiType, ElementaryType } from "./abi-types.ts";
import { bytesToBigint, hexToBytes, utf8Encode } from "./bytes.ts";
import { DOMAIN_FIELDS, type Eip712Field, type Eip712Schema, type Eip712Type } from "./eip712.ts";
import { malformed } from "./errors.ts";
import { checkFields, hasOwn, isPlainObject, type JsonObject } from "./shape.ts";

/** Evaluates a nested step one level down. Supplied by the evaluator. */
export type StepEvaluator = (step: JsonObject) => Uint8Array;

/** The deepest nesting of EIP-712 struct and array values. */
export const MAX_VALUE_DEPTH = 32;

const UNSIGNED_DECIMAL = /^(?:0|[1-9][0-9]*)$/;
const SIGNED_DECIMAL = /^(?:0|-?[1-9][0-9]*)$/;
// 2^256 has 78 decimal digits; a longer string cannot fit any integer type.
const MAX_DECIMAL_DIGITS = 78;

function parseDecimal(text: string, signed: boolean): bigint {
  if (!(signed ? SIGNED_DECIMAL : UNSIGNED_DECIMAL).test(text)) {
    throw malformed("bad_decimal");
  }
  const digits = text.startsWith("-") ? text.length - 1 : text.length;
  if (digits > MAX_DECIMAL_DIGITS) {
    throw malformed("out_of_range");
  }
  return BigInt(text);
}

/** A step in a value position (SPEC §3.1, first rule). */
function resolveStepValue(type: ElementaryType, step: JsonObject, evaluateStep: StepEvaluator): AbiValue {
  if (type.kind === "bytes") {
    return evaluateStep(step);
  }
  if (type.kind === "fixedBytes") {
    const result = evaluateStep(step);
    if (result.length !== type.size) {
      throw malformed("step_length", `bytes${type.size}`);
    }
    return result;
  }
  if (type.kind === "uint" && type.bits === 256) {
    const result = evaluateStep(step);
    if (result.length !== 32) {
      throw malformed("step_length", "uint256");
    }
    return bytesToBigint(result);
  }
  throw malformed("step_not_allowed", type.kind);
}

export function resolveElementary(type: ElementaryType, json: unknown, evaluateStep: StepEvaluator): AbiValue {
  if (isPlainObject(json)) {
    return resolveStepValue(type, json, evaluateStep);
  }
  let value: AbiValue;
  switch (type.kind) {
    case "uint":
    case "int":
      if (typeof json !== "string") {
        throw malformed("type_mismatch", `${type.kind}${type.bits}`);
      }
      value = parseDecimal(json, type.kind === "int");
      break;
    case "bool":
      if (typeof json !== "boolean") {
        throw malformed("type_mismatch", "bool");
      }
      value = json;
      break;
    case "string":
      if (typeof json !== "string") {
        throw malformed("type_mismatch", "string");
      }
      utf8Encode(json); // rejects lone surrogates now rather than at encoding time
      value = json;
      break;
    case "address":
    case "bytes":
    case "fixedBytes":
      if (typeof json !== "string") {
        throw malformed("type_mismatch", type.kind);
      }
      value = hexToBytes(json);
      break;
  }
  checkElementaryValue(type, value);
  return value;
}

/** A value of an ABI type (call args and abi/packed items). Depth is bounded by the type. */
export function resolveAbiValue(type: AbiType, json: unknown, evaluateStep: StepEvaluator): AbiValue {
  switch (type.kind) {
    case "array": {
      if (!Array.isArray(json)) {
        throw malformed("type_mismatch", "array");
      }
      if (type.length !== null && json.length !== type.length) {
        throw malformed("wrong_length", "array");
      }
      return json.map((item) => resolveAbiValue(type.element, item, evaluateStep));
    }
    case "tuple": {
      if (!Array.isArray(json)) {
        throw malformed("type_mismatch", "tuple");
      }
      if (json.length !== type.components.length) {
        throw malformed("tuple_arity");
      }
      return type.components.map((component, i) => resolveAbiValue(component, json[i], evaluateStep));
    }
    default:
      return resolveElementary(type, json, evaluateStep);
  }
}

function resolveEip712Value(
  schema: Eip712Schema,
  type: Eip712Type,
  json: unknown,
  evaluateStep: StepEvaluator,
  depth: number,
): AbiValue {
  switch (type.kind) {
    case "struct":
      return resolveStructValue(schema, type.name, json, evaluateStep, depth + 1);
    case "array": {
      if (depth + 1 > MAX_VALUE_DEPTH) {
        throw malformed("value_too_deep");
      }
      if (!Array.isArray(json)) {
        throw malformed("type_mismatch", "array");
      }
      if (type.length !== null && json.length !== type.length) {
        throw malformed("wrong_length", "array");
      }
      return json.map((item) => resolveEip712Value(schema, type.element, item, evaluateStep, depth + 1));
    }
    default:
      return resolveElementary(type, json, evaluateStep);
  }
}

/**
 * An EIP-712 struct value: a JSON object with exactly the struct's field names.
 * Returns the member values in field order. `depth` is 1 for the message itself.
 */
export function resolveStructValue(
  schema: Eip712Schema,
  name: string,
  json: unknown,
  evaluateStep: StepEvaluator,
  depth = 1,
): AbiValue[] {
  if (depth > MAX_VALUE_DEPTH) {
    throw malformed("value_too_deep");
  }
  if (!isPlainObject(json)) {
    throw malformed("type_mismatch", name);
  }
  const fields = schema.structs.get(name);
  if (fields === undefined) {
    throw malformed("unknown_type", name);
  }
  const fieldNames = fields.map((field) => field.name);
  for (const key of Object.keys(json)) {
    if (!fieldNames.includes(key)) {
      throw malformed("struct_keys", `${name}.${key}`);
    }
  }
  for (const fieldName of fieldNames) {
    if (!hasOwn(json, fieldName)) {
      throw malformed("struct_keys", `${name}.${fieldName}`);
    }
  }
  return fields.map((field) => resolveEip712Value(schema, field.type, json[field.name], evaluateStep, depth));
}

/** `domain.chainId`: a JSON number (the one exception in SPEC §1) or any uint256 value. */
function resolveChainId(json: unknown, evaluateStep: StepEvaluator): AbiValue {
  if (typeof json === "number") {
    // Only integers that a JSON number holds exactly.
    if (!Number.isSafeInteger(json) || json < 0) {
      throw malformed("out_of_range", "chainId");
    }
    return BigInt(json);
  }
  return resolveElementary({ kind: "uint", bits: 256 }, json, evaluateStep);
}

export interface ResolvedDomain {
  /** The EIP712Domain fields present, in canonical order. */
  fields: Eip712Field[];
  values: AbiValue[];
}

/** The `domain` of an `eip712` step: any subset of the five EIP712Domain fields. */
export function resolveDomain(json: unknown, evaluateStep: StepEvaluator): ResolvedDomain {
  if (!isPlainObject(json)) {
    throw malformed("bad_domain");
  }
  checkFields(
    json,
    [],
    DOMAIN_FIELDS.map((field) => field.name),
  );
  const fields = DOMAIN_FIELDS.filter((field) => hasOwn(json, field.name));
  const values = fields.map((field) =>
    field.name === "chainId"
      ? resolveChainId(json.chainId, evaluateStep)
      : resolveElementary(field.type as ElementaryType, json[field.name], evaluateStep),
  );
  return { fields, values };
}
