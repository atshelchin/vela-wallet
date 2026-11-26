// analyse(recipe): the page's policy layer on top of the evaluator.
// Builds the challenge, applies every rule of SPEC §5 (throwing RecipeError("refused", reason)),
// and returns the view model of SPEC §4. Pure and synchronous.
//
// Calldata is read from bytes (calldata.ts), so the rules hold however the recipe writes it.
// Each region of bytes is decoded once: when an encoding step (call, abi, packed) yields
// recognised calldata, its inputs are part of that decoded view and are not decoded again.
// Hashing steps hide their inputs from the bytes around them, so below them decoding starts afresh.

import { type AbiType, type ElementaryType, formatAbiType, parseAbiType, parseFunctionSignature } from "./abi-types.ts";
import { bytesToBigint, bytesToHex, hexToBytes } from "./bytes.ts";
import { isRecognisedSignature, readCalldata, readExecution } from "./calldata.ts";
import { leafView, nameView, utcTime } from "./display.ts";
import { DOMAIN_FIELDS, type Eip712Field, type Eip712Schema, type Eip712Type, parseEip712Types } from "./eip712.ts";
import { refused } from "./errors.ts";
import { evaluate, type Op } from "./evaluate.ts";
import { hasOwn, isPlainObject, type JsonObject } from "./shape.ts";
import { printableText, showText } from "./text.ts";
import { resolveElementary, type StepEvaluator } from "./values.ts";
import type { FieldView, Finding, LeafView, ListView, RecipeView, StepBase, StepView, ValueView } from "./view-types.ts";

export interface Analysis {
  /** The challenge to sign. */
  challenge: Uint8Array;
  /** What the page shows. */
  view: RecipeView;
}

/** The result of every step of the recipe, by step object. */
type Results = Map<object, Uint8Array>;

/** How bytes values at a place of the recipe are read as calldata. */
interface Scope {
  /** Attach decoded views here (false inside bytes that are already decoded). */
  decode: boolean;
  /** Executions enclosing these bytes. */
  depth: number;
  /** The address calldata here is sent to, when known. */
  target: string | null;
}

const FRESH: Scope = { decode: true, depth: 0, target: null };

const BYTES: ElementaryType = { kind: "bytes" };
const ADDRESS: ElementaryType = { kind: "address" };
const UINT8: ElementaryType = { kind: "uint", bits: 8 };
const UINT48: ElementaryType = { kind: "uint", bits: 48 };
const UINT256: ElementaryType = { kind: "uint", bits: 256 };

const noSteps: StepEvaluator = () => {
  throw new TypeError("a literal was expected");
};

// ---- SPEC §5 rules on steps ----

/** keccak256, sha256, eip191, or eip712 with a hash output. */
function isHashStep(json: unknown): boolean {
  if (!isPlainObject(json)) {
    return false;
  }
  if (json.op === "eip712") {
    return !hasOwn(json, "output") || json.output === "hash";
  }
  return json.op === "keccak256" || json.op === "sha256" || json.op === "eip191";
}

/** hash_of_signed_message: keccak256 over data starting 0x19, unless that data is visibly a hash. */
function checkKeccakData(step: JsonObject, results: Results): void {
  const data = step.data;
  const bytes = isPlainObject(data) ? results.get(data)! : hexToBytes(data as string);
  if (bytes[0] !== 0x19 || isHashStep(data)) {
    return;
  }
  // The first byte of a packed or abi result is the first byte of its first item
  // (or zero: an offset or a length), so a hash step there makes it a hash output.
  if (isPlainObject(data) && (data.op === "packed" || data.op === "abi")) {
    const first = (data.items as JsonObject[])[0];
    if (first !== undefined && isHashStep(first.value)) {
      return;
    }
  }
  throw refused("hash_of_signed_message");
}

const SAFE_SHAPES = {
  SafeTx: { to: "address", data: "bytes", operation: "uint8" },
  SafeOp: { callData: "bytes", validUntil: "uint48" },
} as const;

type SafeShape = keyof typeof SAFE_SHAPES;

/** SPEC §5: a primary type named SafeTx or SafeOp with the listed fields. */
function safeShape(primaryType: string, fields: readonly Eip712Field[]): SafeShape | null {
  if (primaryType !== "SafeTx" && primaryType !== "SafeOp") {
    return null;
  }
  const required = Object.entries(SAFE_SHAPES[primaryType]);
  const present = required.every(([name, type]) => fields.some((f) => f.name === name && f.typeString === type));
  return present ? primaryType : null;
}

/** A SafeTx is an execution: checks it and returns its `to`. */
function checkSafeTx(message: JsonObject, results: Results): string {
  const resultOf: StepEvaluator = (step) => results.get(step)!;
  const to = bytesToHex(resolveElementary(ADDRESS, message.to, resultOf) as Uint8Array);
  const operation = resolveElementary(UINT8, message.operation, resultOf) as bigint;
  const data = resolveElementary(BYTES, message.data, resultOf) as Uint8Array;
  readExecution({ to, operation, data }, 1, false);
  return to;
}

/** no_expiry: a SafeOp valid forever. */
function checkSafeOp(message: JsonObject): void {
  if (resolveElementary(UINT48, message.validUntil, noSteps) === 0n) {
    throw refused("no_expiry");
  }
}

// ---- values ----

function literalView(type: ElementaryType, value: unknown, scope: Scope): LeafView {
  const resolved = resolveElementary(type, value, noSteps);
  const leaf = leafView(type, resolved);
  if (type.kind === "bytes") {
    const bytes = resolved as Uint8Array;
    // Read even where no view is attached: a literal the page can read is not opaque.
    const decoded = readCalldata(bytes, { depth: scope.depth, target: scope.target, markOpaque: true });
    if (decoded !== null && scope.decode) {
      leaf.decoded = decoded;
    }
    if (decoded === null && bytes.length > 4) {
      leaf.opaque = true;
    }
  } else if (type.kind === "fixedBytes" && type.size === 32) {
    leaf.opaque = true;
  }
  return leaf;
}

function elementaryView(type: ElementaryType, json: unknown, scope: Scope, results: Results): ValueView {
  if (isPlainObject(json)) {
    return stepView(json, formatAbiType(type), scope, results);
  }
  return literalView(type, json, scope);
}

function abiValueView(type: AbiType, json: unknown, scope: Scope, results: Results): ValueView {
  if (type.kind === "array" || type.kind === "tuple") {
    const items = (json as unknown[]).map((item, i) => ({
      name: null,
      value: abiValueView(type.kind === "array" ? type.element : type.components[i]!, item, scope, results),
    }));
    return { kind: "list", type: formatAbiType(type), items };
  }
  return elementaryView(type, json, scope, results);
}

function formatEip712Type(type: Eip712Type): string {
  switch (type.kind) {
    case "struct":
      return type.name;
    case "array":
      return `${formatEip712Type(type.element)}[${type.length ?? ""}]`;
    default:
      return formatAbiType(type);
  }
}

function eip712ValueView(schema: Eip712Schema, type: Eip712Type, json: unknown, scope: Scope, results: Results): ValueView {
  switch (type.kind) {
    case "struct":
      return structView(schema, type.name, json as JsonObject, scope, results, new Map());
    case "array": {
      const items = (json as unknown[]).map((item) => ({
        name: null,
        value: eip712ValueView(schema, type.element, item, scope, results),
      }));
      return { kind: "list", type: formatEip712Type(type), items };
    }
    default:
      return elementaryView(type, json, scope, results);
  }
}

function structView(
  schema: Eip712Schema,
  name: string,
  json: JsonObject,
  scope: Scope,
  results: Results,
  fieldScopes: ReadonlyMap<string, Scope>,
): ListView {
  const items = schema.structs.get(name)!.map((f) => ({
    name: nameView(f.name, "signed"),
    value: eip712ValueView(schema, f.type, json[f.name], fieldScopes.get(f.name) ?? scope, results),
  }));
  return { kind: "list", type: name, items };
}

// ---- steps ----

function domainView(json: JsonObject, results: Results): FieldView[] {
  return DOMAIN_FIELDS.filter((f) => hasOwn(json, f.name)).map((f) => {
    const value = json[f.name];
    const view =
      f.name === "chainId" && typeof value === "number"
        ? leafView(UINT256, BigInt(value))
        : elementaryView(f.type as ElementaryType, value, FRESH, results);
    return { name: nameView(f.name, "signed"), value: view };
  });
}

/** Adds the UTC time to validAfter / validUntil of a SafeOp (a page fact). */
function addTimes(message: ListView): void {
  for (const item of message.items) {
    const name = item.name?.text;
    if ((name === "validAfter" || name === "validUntil") && item.value.kind === "leaf" && item.value.type === "uint48") {
      item.value.time = utcTime(BigInt(item.value.display));
    }
  }
}

function eip712View(step: JsonObject, results: Results) {
  const primaryType = step.primaryType as string;
  const schema = parseEip712Types(step.types, primaryType);
  const message = step.message as JsonObject;
  const shape = safeShape(primaryType, schema.structs.get(primaryType)!);
  const fieldScopes = new Map<string, Scope>();
  if (shape === "SafeOp") {
    checkSafeOp(message);
  }
  if (shape === "SafeTx") {
    // The SafeTx data is the data of an execution at depth 1, sent to `to`.
    fieldScopes.set("data", { decode: true, depth: 1, target: checkSafeTx(message, results) });
  }
  const domain = domainView(step.domain as JsonObject, results);
  const messageView = structView(schema, primaryType, message, FRESH, results, fieldScopes);
  if (shape === "SafeOp") {
    addTimes(messageView);
  }
  return {
    op: "eip712" as const,
    output: step.output === "preimage" ? ("preimage" as const) : ("hash" as const),
    primaryType: nameView(primaryType, "signed"),
    ...(shape === null ? {} : { shape }),
    domain,
    message: messageView,
  };
}

function eip191MessageView(json: unknown, results: Results): ValueView {
  const view = elementaryView(BYTES, json, FRESH, results);
  if (view.kind === "leaf") {
    const text = printableText(hexToBytes(json as string));
    if (text !== null) {
      view.display = text;
      view.text = true;
      delete view.opaque;
    }
  }
  return view;
}

function callArgs(step: JsonObject, scope: Scope, results: Results): FieldView[] {
  const { params } = parseFunctionSignature(step.function as string);
  const args = step.args as unknown[];
  const names = hasOwn(step, "names") ? (step.names as string[]) : null;
  return params.map((type, i) => ({
    name: names === null ? null : nameView(names[i]!, "requester"),
    value: abiValueView(type, args[i], scope, results),
  }));
}

function itemViews(step: JsonObject, scope: Scope, results: Results): FieldView[] {
  return (step.items as JsonObject[]).map((item) => {
    const view: FieldView = {
      name: hasOwn(item, "name") ? nameView(item.name as string, "requester") : null,
      value: abiValueView(parseAbiType(item.type as string), item.value, scope, results),
    };
    if (hasOwn(item, "lengthPrefix")) {
      view.lengthPrefix = true;
    }
    return view;
  });
}

/** A step in a slot of type `slot`. Rules on the step apply before its inputs are visited. */
function stepView(step: JsonObject, slot: string, scope: Scope, results: Results): StepView {
  const result = results.get(step)!;
  const base: StepBase = {
    kind: "step",
    type: slot,
    display: slot === "uint256" ? bytesToBigint(result).toString() : bytesToHex(result),
    bytes: result.length,
  };
  const decoded = slot === "bytes" && scope.decode ? readCalldata(result, { depth: scope.depth, target: scope.target, markOpaque: false }) : null;
  if (decoded !== null) {
    base.decoded = decoded;
  }
  // The inputs of an encoding step are inside its result: decoded already if the result is.
  const inner: Scope = { decode: scope.decode && decoded === null, depth: 0, target: null };
  const op = step.op as Op;
  switch (op) {
    case "eip712":
      return { ...base, ...eip712View(step, results) };
    case "eip191":
      return { ...base, op, message: eip191MessageView(step.message, results) };
    case "keccak256":
      checkKeccakData(step, results);
      return { ...base, op, data: elementaryView(BYTES, step.data, FRESH, results) };
    case "sha256":
      return { ...base, op, data: elementaryView(BYTES, step.data, FRESH, results) };
    case "call": {
      const signature = step.function as string;
      const source = isRecognisedSignature(signature) ? "page" : "requester";
      return { ...base, op, function: nameView(signature, source), args: callArgs(step, inner, results) };
    }
    case "abi":
    case "packed":
      return { ...base, op, items: itemViews(step, inner, results) };
    case "text":
      return { ...base, op, text: showText(step.text as string) };
  }
}

// ---- the whole view ----

/** Counts opaque values and lists dangerous calls, walking the view in display order. */
function collect(value: unknown, path: string, out: { opaque: number; findings: Finding[] }): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => collect(item, `${path}/${i}`, out));
    return;
  }
  if (typeof value !== "object" || value === null) {
    return;
  }
  const object = value as Record<string, unknown>;
  if (object.opaque === true) {
    out.opaque++;
  }
  if (object.dangerous === true) {
    out.findings.push({ kind: "dangerous", function: (object.function as { text: string }).text, path });
  }
  for (const [key, member] of Object.entries(object)) {
    collect(member, `${path}/${key}`, out);
  }
}

/**
 * Evaluates a recipe, applies the refusal rules of SPEC §5 and returns the challenge with the
 * view model of SPEC §4. Throws RecipeError: malformed / unsupported from the evaluator, or
 * refused with the reason of the rule.
 */
export function analyse(recipe: unknown): Analysis {
  const results: Results = new Map();
  const challenge = evaluate(recipe, (step, result) => results.set(step, result));
  // The challenge itself is not calldata; its inputs are read as usual.
  const root = stepView(recipe as JsonObject, "bytes", { ...FRESH, decode: false }, results);
  const out = { opaque: 0, findings: [] as Finding[] };
  collect(root, "", out);
  return { challenge, view: { challenge: bytesToHex(challenge), root, opaque: out.opaque, findings: out.findings } };
}
