// Vendored from signthis.dev src/core/errors.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// The one error type thrown by the recipe evaluator.
//
// `code` is one of the answer codes of SPEC §6 that the evaluator can produce:
//   malformed   — the recipe is not well formed (unknown field, bad hex, bad structure, a value that does not fit its type, limits)
//   unsupported — an unknown `op`, or a type this implementation does not handle
//   refused     — a rule of SPEC §5; never thrown by the evaluator itself
// `reason` is a short machine-readable token such as "unknown_field".

export type RecipeErrorCode = "malformed" | "unsupported" | "refused";

export class RecipeError extends Error {
  readonly code: RecipeErrorCode;
  readonly reason: string;

  constructor(code: RecipeErrorCode, reason: string, detail?: string) {
    super(detail === undefined ? `${code}: ${reason}` : `${code}: ${reason} (${detail})`);
    this.name = "RecipeError";
    this.code = code;
    this.reason = reason;
  }
}

export function malformed(reason: string, detail?: string): RecipeError {
  return new RecipeError("malformed", reason, detail);
}

export function unsupported(reason: string, detail?: string): RecipeError {
  return new RecipeError("unsupported", reason, detail);
}

export function refused(reason: string, detail?: string): RecipeError {
  return new RecipeError("refused", reason, detail);
}
