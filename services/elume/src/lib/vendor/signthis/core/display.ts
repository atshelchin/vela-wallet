// Vendored from signthis.dev src/core/display.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Display strings of single values (SPEC §4.1): hex in full, integers in decimal.

import type { AbiValue } from "./abi-encode.ts";
import { type ElementaryType, formatAbiType } from "./abi-types.ts";
import { bytesToHex } from "./bytes.ts";
import { showName, showText } from "./text.ts";
import type { LeafView, NameSource, NameView } from "./view-types.ts";

export function nameView(text: string, source: NameSource): NameView {
  return { text: showName(text), source };
}

/** A leaf with its type and display string; callers add `opaque`, `decoded`, `text` or `time`. */
export function leafView(type: ElementaryType, value: AbiValue): LeafView {
  const leaf: LeafView = { kind: "leaf", type: formatAbiType(type), display: "" };
  switch (type.kind) {
    case "uint":
    case "int":
      leaf.display = (value as bigint).toString();
      break;
    case "bool":
      leaf.display = value ? "true" : "false";
      break;
    case "string":
      leaf.display = showText(value as string);
      break;
    case "address":
    case "fixedBytes":
    case "bytes":
      leaf.display = bytesToHex(value as Uint8Array);
      leaf.bytes = (value as Uint8Array).length;
      break;
  }
  return leaf;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Unix seconds as an ISO 8601 UTC time, e.g. "2027-01-15T08:30:00Z", for any uint48.
 * Computed by hand (proleptic Gregorian calendar) because Date stops at year 275760.
 */
export function utcTime(seconds: bigint): string {
  const total = Number(seconds); // a uint48 is exact in a double
  const days = Math.floor(total / 86400);
  const rest = total - days * 86400;
  // Civil date from days since 1970-01-01 (H. Hinnant, "chrono-Compatible Low-Level Date Algorithms").
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const dayOfEra = z - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365,
  );
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const shiftedMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * shiftedMonth + 2) / 5) + 1;
  const month = shiftedMonth < 10 ? shiftedMonth + 3 : shiftedMonth - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  const time = [Math.floor(rest / 3600), Math.floor((rest % 3600) / 60), rest % 60].map(twoDigits).join(":");
  return `${String(year).padStart(4, "0")}-${twoDigits(month)}-${twoDigits(day)}T${time}Z`;
}
