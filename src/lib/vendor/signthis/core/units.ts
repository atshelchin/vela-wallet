// Vendored from signthis.dev src/core/units.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// An integer amount in a token's or a coin's units, exactly (SPEC §4): decimal arithmetic on the
// digits, never a floating-point number. Pure and self-contained.

const INTEGER = /^(0|[1-9][0-9]*)$/;

/**
 * `digits` (a non-negative integer in decimal, as the view model shows it) divided by 10^decimals,
 * written with "." as the decimal point, without rounding, without separators, with trailing zeros
 * of the fraction trimmed: ("25000000", 6) → "25"; ("1", 6) → "0.000001"; ("0", 18) → "0".
 * The same in every language. Throws on anything that is not such an integer, or on decimals
 * outside 0–255 (an ERC-20 `decimals()` is a uint8).
 */
export function formatUnits(digits: string, decimals: number): string {
  if (!INTEGER.test(digits)) throw new RangeError(`not a non-negative decimal integer: ${digits}`);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw new RangeError(`decimals out of range: ${decimals}`);
  if (decimals === 0) return digits;
  const padded = digits.padStart(decimals + 1, "0");
  const whole = padded.slice(0, padded.length - decimals);
  const fraction = padded.slice(padded.length - decimals).replace(/0+$/, "");
  return fraction === "" ? whole : `${whole}.${fraction}`;
}
