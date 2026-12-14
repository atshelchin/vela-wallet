// Vendored from signthis.dev src/core/shape.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Checks on the JSON shape of recipe objects.

import { malformed } from "./errors.ts";

export type JsonObject = Record<string, unknown>;

/** A plain JSON object: not null, not an array, not a class instance. */
export function isPlainObject(value: unknown): value is JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function hasOwn(object: JsonObject, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

/**
 * Every key of `object` must be in `required` or `optional`, and every
 * `required` key must be present. Otherwise the recipe is `malformed`.
 */
export function checkFields(object: JsonObject, required: readonly string[], optional: readonly string[]): void {
  for (const key of Object.keys(object)) {
    if (!required.includes(key) && !optional.includes(key)) {
      throw malformed("unknown_field", key);
    }
  }
  for (const key of required) {
    if (!hasOwn(object, key)) {
      throw malformed("missing_field", key);
    }
  }
}

/** Identifiers as Solidity writes them: function, struct and field names. */
export const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
