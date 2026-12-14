// Vendored from signthis.dev src/core/evaluate.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// The recipe evaluator of SPEC §3.1: builds the challenge bytes from a recipe tree.
// Pure and synchronous. It does not apply the refusal rules of SPEC §5.

import { abiEncode, abiEncodePacked, type AbiValue, checkPackedType, functionSelector, type PackedItem } from "./abi-encode.ts";
import { type AbiType, parseAbiType, parseFunctionSignature } from "./abi-types.ts";
import { concatBytes, utf8Encode } from "./bytes.ts";
import { DOMAIN_TYPE_NAME, eip712Preimage, hashStruct, makeSchema, parseEip712Types } from "./eip712.ts";
import { malformed, unsupported } from "./errors.ts";
import { keccak256 } from "./keccak256.ts";
import { sha256 } from "./sha256.ts";
import { checkFields, hasOwn, isPlainObject, type JsonObject } from "./shape.ts";
import { resolveAbiValue, resolveDomain, resolveElementary, resolveStructValue, type StepEvaluator } from "./values.ts";

/** SPEC §3.1: at most 32 levels of steps (the top step is level 1) and 4096 steps in all. */
export const MAX_LEVELS = 32;
export const MAX_STEPS = 4096;

export type Op = "eip712" | "eip191" | "call" | "abi" | "packed" | "keccak256" | "sha256" | "text";

/** The fields of each step besides `op`. */
const STEP_FIELDS: Record<Op, { required: string[]; optional: string[] }> = {
  eip712: { required: ["domain", "types", "primaryType", "message"], optional: ["output"] },
  eip191: { required: ["message"], optional: [] },
  call: { required: ["function", "args"], optional: ["names"] },
  abi: { required: ["items"], optional: [] },
  packed: { required: ["items"], optional: [] },
  keccak256: { required: ["data"], optional: [] },
  sha256: { required: ["data"], optional: [] },
  text: { required: ["text"], optional: [] },
};

/** SPEC §3.1: the top step MUST be one of these. */
const TOP_OPS: readonly Op[] = ["eip712", "eip191", "keccak256", "sha256", "text", "packed"];

/**
 * SPEC §3.1: a challenge that is not a hash (`text`, or `packed` at the top) is 1 to 1024 bytes
 * and never 32 bytes, the length of a hash: a challenge that long is always built from visible parts.
 */
export const MAX_TEXT_BYTES = 1024;
export const HASH_BYTES = 32;

/** Receives every step with its result, inner steps first. Lets a caller see per-step results. */
export type StepObserver = (step: JsonObject, result: Uint8Array) => void;

interface Budget {
  steps: number;
  observe: StepObserver | undefined;
}

function readOp(step: JsonObject): Op {
  if (!hasOwn(step, "op")) {
    throw malformed("missing_field", "op");
  }
  const op = step.op;
  if (typeof op !== "string") {
    throw malformed("bad_op");
  }
  if (!hasOwn(STEP_FIELDS, op)) {
    throw unsupported("unknown_op", op);
  }
  return op as Op;
}

const BYTES_TYPE = { kind: "bytes" } as const;

function resolveBytes(json: unknown, child: StepEvaluator): Uint8Array {
  return resolveElementary(BYTES_TYPE, json, child) as Uint8Array;
}

// ---- the steps ----

/** SPEC §3.1: the challenge is the text itself. Only at the top, and never the length of a hash. */
function evaluateText(step: JsonObject, level: number): Uint8Array {
  if (level !== 1) {
    throw malformed("text_not_at_top");
  }
  if (typeof step.text !== "string") {
    throw malformed("bad_text");
  }
  const bytes = utf8Encode(step.text);
  if (bytes.length === 0 || bytes.length > MAX_TEXT_BYTES || bytes.length === HASH_BYTES) {
    throw malformed("bad_text_length");
  }
  return bytes;
}

function evaluateEip191(step: JsonObject, child: StepEvaluator): Uint8Array {
  const message = resolveBytes(step.message, child);
  // EIP-191 version 0x45 (personal_sign): "\x19Ethereum Signed Message:\n" ‖ decimal length ‖ message.
  const prefix = utf8Encode(`\x19Ethereum Signed Message:\n${message.length}`);
  return keccak256(concatBytes([prefix, message]));
}

function evaluateEip712(step: JsonObject, child: StepEvaluator): Uint8Array {
  const output = hasOwn(step, "output") ? step.output : "hash";
  if (output !== "hash" && output !== "preimage") {
    throw malformed("bad_output");
  }
  const primaryType = step.primaryType;
  if (typeof primaryType !== "string") {
    throw malformed("bad_primary_type");
  }
  const schema = parseEip712Types(step.types, primaryType);
  const domain = resolveDomain(step.domain, child);
  const message = resolveStructValue(schema, primaryType, step.message, child);

  const domainSchema = makeSchema(new Map([[DOMAIN_TYPE_NAME, domain.fields]]));
  const domainSeparator = hashStruct(domainSchema, DOMAIN_TYPE_NAME, domain.values);
  const preimage = eip712Preimage(domainSeparator, hashStruct(schema, primaryType, message));
  return output === "preimage" ? preimage : keccak256(preimage);
}

function evaluateCall(step: JsonObject, child: StepEvaluator): Uint8Array {
  const signature = step.function;
  if (typeof signature !== "string") {
    throw malformed("bad_function");
  }
  const { params } = parseFunctionSignature(signature);
  const args = step.args;
  if (!Array.isArray(args)) {
    throw malformed("bad_args");
  }
  if (args.length !== params.length) {
    throw malformed("arg_count");
  }
  if (hasOwn(step, "names")) {
    // `names` are claims (SPEC §4); only their shape is checked.
    const names = step.names;
    if (!Array.isArray(names) || names.length !== args.length || !names.every((name) => typeof name === "string")) {
      throw malformed("bad_names");
    }
  }
  const values = params.map((type, i) => resolveAbiValue(type, args[i], child));
  return concatBytes([functionSelector(signature), abiEncode(params, values)]);
}

interface ParsedItem {
  type: AbiType;
  json: unknown;
  lengthPrefix: boolean;
}

/** Checks the shape of `items` before any value is evaluated. */
function parseItems(json: unknown, packed: boolean): ParsedItem[] {
  if (!Array.isArray(json)) {
    throw malformed("bad_items");
  }
  return json.map((item) => {
    if (!isPlainObject(item)) {
      throw malformed("bad_item");
    }
    checkFields(item, ["type", "value"], packed ? ["name", "lengthPrefix"] : ["name"]);
    if (typeof item.type !== "string") {
      throw malformed("bad_type");
    }
    if (hasOwn(item, "name") && typeof item.name !== "string") {
      throw malformed("bad_name");
    }
    const type = parseAbiType(item.type);
    let lengthPrefix = false;
    if (hasOwn(item, "lengthPrefix")) {
      // The only length prefix defined: a uint256 word before a `bytes` value.
      if (item.lengthPrefix !== "uint256" || type.kind !== "bytes") {
        throw malformed("bad_length_prefix");
      }
      lengthPrefix = true;
    }
    if (packed) {
      checkPackedType(type);
    }
    return { type, json: item.value, lengthPrefix };
  });
}

function evaluateAbi(step: JsonObject, child: StepEvaluator): Uint8Array {
  const items = parseItems(step.items, false);
  const values: AbiValue[] = items.map((item) => resolveAbiValue(item.type, item.json, child));
  return abiEncode(
    items.map((item) => item.type),
    values,
  );
}

function evaluatePacked(step: JsonObject, level: number, child: StepEvaluator): Uint8Array {
  const items = parseItems(step.items, true);
  const packedItems: PackedItem[] = items.map((item) => ({
    type: item.type,
    value: resolveAbiValue(item.type, item.json, child),
    lengthPrefix: item.lengthPrefix,
  }));
  const bytes = abiEncodePacked(packedItems);
  // At the top the result is the challenge itself, which is not a hash: the rule of `text`.
  if (level === 1 && (bytes.length === 0 || bytes.length > MAX_TEXT_BYTES || bytes.length === HASH_BYTES)) {
    throw malformed("bad_packed_length");
  }
  return bytes;
}

// ---- the tree walk ----

function evaluateStep(step: JsonObject, level: number, budget: Budget): Uint8Array {
  if (level > MAX_LEVELS) {
    throw malformed("too_many_levels");
  }
  budget.steps++;
  if (budget.steps > MAX_STEPS) {
    throw malformed("too_many_steps");
  }

  const op = readOp(step);
  checkFields(step, ["op", ...STEP_FIELDS[op].required], STEP_FIELDS[op].optional);
  const child: StepEvaluator = (nested) => evaluateStep(nested, level + 1, budget);
  const result = evaluateOp(op, step, level, child);
  budget.observe?.(step, result);
  return result;
}

function evaluateOp(op: Op, step: JsonObject, level: number, child: StepEvaluator): Uint8Array {
  switch (op) {
    case "eip712":
      return evaluateEip712(step, child);
    case "eip191":
      return evaluateEip191(step, child);
    case "call":
      return evaluateCall(step, child);
    case "abi":
      return evaluateAbi(step, child);
    case "packed":
      return evaluatePacked(step, level, child);
    case "keccak256":
      return keccak256(resolveBytes(step.data, child));
    case "sha256":
      return sha256(resolveBytes(step.data, child));
    case "text":
      return evaluateText(step, level);
  }
}

/**
 * Evaluates a recipe (the `challenge` of a request) and returns the challenge bytes.
 * Throws RecipeError for anything that is not exactly a valid recipe.
 * `observe`, if given, is called with every step and its result.
 */
export function evaluate(recipe: unknown, observe?: StepObserver): Uint8Array {
  if (!isPlainObject(recipe)) {
    throw malformed("not_a_step");
  }
  const op = readOp(recipe);
  if (!TOP_OPS.includes(op)) {
    throw malformed("bad_top_op", op);
  }
  // A preimage is 66 bytes, not a hash; it may only feed another step.
  if (op === "eip712" && hasOwn(recipe, "output") && recipe.output === "preimage") {
    throw malformed("top_preimage");
  }
  return evaluateStep(recipe, 1, { steps: 0, observe });
}
