/* eslint-disable @typescript-eslint/ban-ts-comment */ // @ts-nocheck: upstream does not type-check under TypeScript 6 (../VENDORED.md). Vendored from signthis.dev src/core/claims.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Where what the requester says plainly contradicts what the page knows is signed (SPEC §4.3). The
// page compares a claim with its own facts only to point out a difference: it never says that a
// claim is true. Pure, self-contained, no network access.
//
// The page's facts are the amounts it shows in a token's or coin's units (SignedTokens). Only a
// claim value that is, as a whole, a symbol of the table (`USDT`) or an amount in one (`2.5 USDC`)
// is read; prose is never judged. A difference is reported only when it is definite:
//
//   symbol  the claims name at least one symbol, and none of them agrees with a token or coin of
//           the request (the chain's own coin included: it names the network and pays the fee);
//   amount  a claimed amount whose symbol agrees with a token the request moves falls in none of
//           the ranges the request allows for it, nor in their sum.

import { KNOWN_NETWORKS, KNOWN_TOKENS } from "./known-data.ts";

/** An amount the request sends or approves, in a token or coin of the table. */
export interface TokenAmount {
  /** As the table writes it, e.g. "USDC". */
  symbol: string;
  /** In the token's units, as formatUnits() writes it ("25", "0.001"); null: an approval with no limit. */
  amount: string | null;
}

/**
 * What the page knows is signed, in the table's units. The caller passes it only for a request
 * whose every execution is a transfer, approve or transferFrom of a token of the table, or a send
 * of the chain's coin: then `amounts` is everything the request moves.
 */
export interface SignedTokens {
  /** Each transfer, transferFrom and approve of a token of the table, and each coin value sent, in order. */
  amounts: TokenAmount[];
  /**
   * The coin of the chain the request runs on, when the table names it; `fee`: the highest network
   * fee in its units, when the page shows one (a SafeOp's), else null.
   */
  coin: { symbol: string; fee: string | null } | null;
}

/** A claim as the page shows it (Prepared.claims). */
export interface ClaimText {
  key: string;
  display: string;
}

/** A claim that plainly contradicts what is signed. */
export interface ClaimMismatch {
  /** "symbol": it names a token the request does not touch; "amount": an amount the request does not hold. */
  kind: "symbol" | "amount";
  /** The claim's index in the list given. */
  index: number;
  /** The claim's key, as shown. */
  key: string;
  /** The claim's value, trimmed: the words that differ (a value is judged only as a whole). */
  words: string;
  /** The symbol in those words, as written. */
  symbol: string;
  /** What the page knows that the words were compared with: for "amount", the amounts of that token; for "symbol", every amount. */
  signed: TokenAmount[];
}

// ---- symbols ----

/** A symbol compared: ₮ read as T, in capitals. */
function norm(symbol: string): string {
  return symbol.replace(/₮/g, "T").toUpperCase();
}

/** Every symbol of the table: tokens and chain coins. */
export const KNOWN_SYMBOLS: readonly string[] = [
  ...new Set([...KNOWN_TOKENS.map((token) => token.symbol), ...KNOWN_NETWORKS.flatMap((network) => (network.coin === null ? [] : [network.coin.symbol]))]),
];

/** The coins of the table, compared: a W before one of them names its wrapped token. */
const COINS = new Set(KNOWN_NETWORKS.flatMap((network) => (network.coin === null ? [] : [norm(network.coin.symbol)])));

/** Spellings a claim may use for a symbol: as the table writes it or in capitals, ₮ and T alike. */
const SPELLINGS = new Set(KNOWN_SYMBOLS.flatMap((symbol) => [symbol.replace(/₮/g, "T"), symbol.replace(/₮/g, "T").toUpperCase()]));

/** Whether `text` is a symbol of the table as a claim may write it. */
export function isKnownSymbol(text: string): boolean {
  return SPELLINGS.has(text.replace(/₮/g, "T"));
}

/**
 * Whether a claimed symbol agrees with the symbol of a fact. After reading ₮ as T and ignoring
 * case: they are equal; or the fact's is the claimed one with `.e` or a final `0` added (a
 * bridged or omnichain form: USDC.e, USDT.e, DAI.e, USD₮0); or with a `W` before a chain coin of
 * the table (its wrapped token: WETH, WBNB, …). The other way round is not an agreement: a
 * requester that names the specific form means that form.
 */
export function symbolAgrees(claimed: string, fact: string): boolean {
  const c = norm(claimed);
  const f = norm(fact);
  if (c === f) return true;
  if (f === `${c}.E` || f === `${c}0`) return true;
  return f === `W${c}` && COINS.has(c);
}

// ---- numbers ----

/** A decimal as an integer and a number of fraction digits. */
interface Decimal {
  units: bigint;
  scale: number;
}

function decimal(text: string): Decimal {
  const [whole, fraction = ""] = text.split(".");
  return { units: BigInt(`${whole}${fraction}` || "0"), scale: fraction.length };
}

function rescale(a: Decimal, scale: number): bigint {
  return a.units * 10n ** BigInt(scale - a.scale);
}

function compare(a: Decimal, b: Decimal): number {
  const scale = Math.max(a.scale, b.scale);
  const x = rescale(a, scale);
  const y = rescale(b, scale);
  return x < y ? -1 : x > y ? 1 : 0;
}

function add(a: Decimal, b: Decimal): Decimal {
  const scale = Math.max(a.scale, b.scale);
  return { units: rescale(a, scale) + rescale(b, scale), scale };
}

/** Separators a figure may have between its digits: the decimal point, thousands separators. */
const SEPARATOR = "[.,'’ \\u00a0\\u202f]";
/** A claim value that is an amount: a figure, at most one space, a symbol. */
const AMOUNT = new RegExp(`^([0-9](?:[0-9]|${SEPARATOR}(?=[0-9]))*)[ \\u00a0\\u202f]?(.+)$`, "u");

/**
 * The numbers a figure can mean: `.` or `,` as the decimal point (at most once, last), and as
 * thousands separators `,` `.` `'` `’` or a space (one kind, groups of three after a first group of
 * one to three digits that does not start with 0). "1,000" is 1000 or 1; "0.001" is 0.001; "2.5"
 * is 2.5; "1.2.3" is nothing. Plain decimals.
 */
export function figureReadings(figure: string): string[] {
  const separators = figure.match(/[^0-9]/g) ?? [];
  const groups = figure.split(/[^0-9]/);
  const out = new Set<string>();
  for (const point of [".", ","]) {
    let whole = groups;
    let fraction = "";
    let grouping = separators;
    if (separators.at(-1) === point) {
      fraction = groups.at(-1)!;
      whole = groups.slice(0, -1);
      grouping = separators.slice(0, -1);
    }
    if (grouping.includes(point)) continue;
    if (grouping.length > 0 && (new Set(grouping).size !== 1 || !/^[1-9][0-9]{0,2}$/.test(whole[0]!) || whole.slice(1).some((group) => group.length !== 3))) continue;
    const int = whole.join("").replace(/^0+(?=[0-9])/, "");
    const frac = fraction.replace(/0+$/, "");
    out.add(frac === "" ? int : `${int}.${frac}`);
  }
  return [...out];
}

// ---- claims ----

/** A claim value read as a mention of a token: its symbol, and the numbers it may mean when it is an amount. */
interface Mention {
  symbol: string;
  /** Null for a symbol alone. */
  readings: string[] | null;
}

/** A claim value that is, as a whole, a symbol of the table or an amount in one; null for anything else. */
export function readClaim(display: string): Mention | null {
  const value = display.trim();
  if (isKnownSymbol(value)) return { symbol: value, readings: null };
  const match = AMOUNT.exec(value);
  if (match === null || !isKnownSymbol(match[2]!)) return null;
  return { symbol: match[2]!, readings: figureReadings(match[1]!) };
}

/** A range the request allows for a token: from `low` to `high`; `high` null: no limit. */
interface Range {
  low: Decimal;
  high: Decimal | null;
}

const ZERO: Decimal = { units: 0n, scale: 0 };

function inRange(value: Decimal, range: Range): boolean {
  return compare(value, range.low) >= 0 && (range.high === null || compare(value, range.high) <= 0);
}

/**
 * The claims that plainly contradict what is signed (SPEC §4.3), in the order of `claims`. Empty
 * when the request moves no token or coin of the table, or when nothing contradicts. It finds
 * differences only: an empty list never means that a claim is true.
 */
export function claimMismatches(claims: readonly ClaimText[], signed: SignedTokens): ClaimMismatch[] {
  if (signed.amounts.length === 0) return [];
  const mentions = claims.flatMap((claim, index) => {
    const mention = readClaim(claim.display);
    return mention === null ? [] : [{ ...mention, index, key: claim.key, words: claim.display.trim() }];
  });
  if (mentions.length === 0) return [];
  const coin = signed.coin;
  const touches = (symbol: string) => signed.amounts.some((fact) => symbolAgrees(symbol, fact.symbol)) || (coin !== null && symbolAgrees(symbol, coin.symbol));

  // A symbol: when none of those named is a token or coin of the request, each is a difference.
  if (!mentions.some((mention) => touches(mention.symbol))) {
    return mentions.map((m) => ({ kind: "symbol", index: m.index, key: m.key, words: m.words, symbol: m.symbol, signed: [...signed.amounts] }));
  }

  // An amount of a token the request moves: in one of its ranges, or in their sum.
  const out: ClaimMismatch[] = [];
  for (const m of mentions) {
    if (m.readings === null || m.readings.length === 0) continue;
    const facts = signed.amounts.filter((fact) => symbolAgrees(m.symbol, fact.symbol));
    if (facts.length === 0) continue;
    const ranges: Range[] = facts.map((fact) => (fact.amount === null ? { low: ZERO, high: null } : { low: decimal(fact.amount), high: decimal(fact.amount) }));
    if (coin !== null && coin.fee !== null && symbolAgrees(m.symbol, coin.symbol)) ranges.push({ low: ZERO, high: decimal(coin.fee) });
    if (ranges.length > 1) {
      ranges.push(
        ranges.reduce((sum, range) => ({ low: add(sum.low, range.low), high: sum.high === null || range.high === null ? null : add(sum.high, range.high) }), { low: ZERO, high: ZERO } as Range),
      );
    }
    const agrees = m.readings.some((reading) => ranges.some((range) => inRange(decimal(reading), range)));
    if (!agrees) out.push({ kind: "amount", index: m.index, key: m.key, words: m.words, symbol: m.symbol, signed: facts });
  }
  return out;
}
