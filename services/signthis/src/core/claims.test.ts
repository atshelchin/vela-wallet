// The comparison of the requester's claims with what the page knows is signed (claims.ts, SPEC §4.3):
// every kind of difference, every look-alike that is not one, and the whole table.

import { describe, expect, test } from "bun:test";
import { type ClaimText, claimMismatches, figureReadings, isKnownSymbol, KNOWN_SYMBOLS, readClaim, type SignedTokens, symbolAgrees } from "./claims.ts";
import { KNOWN_NETWORKS, KNOWN_TOKENS } from "./known.ts";
import { formatUnits } from "./units.ts";

const MAX_UINT256 = ((1n << 256n) - 1n).toString();

/** 25 USDC on Base, in a SafeOp: its coin ETH with a highest fee. */
const USDC_25: SignedTokens = { amounts: [{ symbol: "USDC", amount: "25" }], coin: { symbol: "ETH", fee: "0.000006833148" } };

const claims = (record: Record<string, string>): ClaimText[] => Object.entries(record).map(([key, display]) => ({ key, display }));
/** The findings as "kind key=words → signed", for comparing. */
const judge = (record: Record<string, string>, signed: SignedTokens = USDC_25): string[] =>
  claimMismatches(claims(record), signed).map((m) => `${m.kind} ${m.key}=${m.words} → ${m.signed.map((f) => `${f.amount ?? "any"} ${f.symbol}`).join(", ")}`);

describe("the symbols the rule knows", () => {
  test("every token and coin symbol of the table, once", () => {
    const expected = new Set([...KNOWN_TOKENS.map((t) => t.symbol), ...KNOWN_NETWORKS.flatMap((n) => (n.coin === null ? [] : [n.coin.symbol]))]);
    expect(new Set(KNOWN_SYMBOLS)).toEqual(expected);
    expect(KNOWN_SYMBOLS.length).toBe(expected.size);
  });

  test.each([
    // As the table writes it, in capitals, ₮ and T alike.
    ["USDC", true],
    ["USDT", true],
    ["USD₮0", true],
    ["USDT0", true],
    ["USD₮", true],
    ["USDt", true],
    ["wstETH", true],
    ["WSTETH", true],
    ["xDAI", true],
    ["XDAI", true],
    ["USDC.e", true],
    ["USDC.E", true],
    ["UNI", true],
    ["LINK", true],
    // Any other case is a word, not a symbol: "Uni Wallet", "link", "Dai" (a name), "Celo".
    ["usdc", false],
    ["Usdc", false],
    ["Uni", false],
    ["uni", false],
    ["link", false],
    ["Link", false],
    ["Dai", false],
    ["Celo", false],
    ["Aave", false],
    ["Comp", false],
    ["eth", false],
    ["Eth", false],
    ["WstETH", false],
    ["usdc.e", false],
    // Not in the table at all.
    ["BTC", false],
    ["USD", false],
    ["SOL", false],
    ["", false],
  ])("%s is a symbol of the table: %p", (text, known) => {
    expect(isKnownSymbol(text)).toBe(known);
  });
});

describe("which claimed symbol agrees with which fact", () => {
  test("every agreement between two different spellings over the real table", () => {
    const pairs: string[] = [];
    for (const claimed of KNOWN_SYMBOLS) for (const fact of KNOWN_SYMBOLS) if (claimed !== fact && symbolAgrees(claimed, fact)) pairs.push(`${claimed} ~ ${fact}`);
    // The whole list, so that a change of the table that adds an agreement is seen here.
    expect(pairs).toEqual([
      "DAI ~ DAI.e",
      "USDC ~ USDC.e",
      "USDT ~ USD₮0",
      "USDT ~ USDT0",
      "USDT ~ USD₮",
      "USDT ~ USDt",
      "USDT ~ USDT.e",
      "USD₮0 ~ USDT0",
      "USDT0 ~ USD₮0",
      "USD₮ ~ USDT",
      "USD₮ ~ USD₮0",
      "USD₮ ~ USDT0",
      "USD₮ ~ USDt",
      "USD₮ ~ USDT.e",
      "USDt ~ USDT",
      "USDt ~ USD₮0",
      "USDt ~ USDT0",
      "USDt ~ USD₮",
      "USDt ~ USDT.e",
      "ETH ~ WETH",
      "BNB ~ WBNB",
      "POL ~ WPOL",
      "AVAX ~ WAVAX",
      "MON ~ WMON",
      "OKB ~ WOKB",
      "MNT ~ WMNT",
      "xDAI ~ WXDAI",
    ]);
  });

  test.each([
    // Never the other way round: a requester that names the specific form means it.
    ["USDC.e", "USDC"],
    ["USDT0", "USDT"],
    ["USD₮0", "USDt"],
    ["USDT.e", "USDt"],
    ["WETH", "ETH"],
    ["DAI.e", "DAI"],
    // Different tokens, however alike.
    ["USDC", "USDT"],
    ["USDT", "USDC"],
    ["USDC", "USDbC"],
    ["USDC", "axlUSDC"],
    ["USDC", "oUSDC"],
    ["USDC", "pUSD"],
    ["USD", "pathUSD"],
    ["USDC", "PYUSD"],
    ["USDT", "USD1"],
    ["ETH", "stETH"],
    ["ETH", "wstETH"],
    ["ETH", "rETH"],
    ["ETH", "cbETH"],
    ["DAI", "xDAI"],
    ["DAI", "WXDAI"],
    ["KAIA", "WKLAY"],
    ["BTC", "WBTC"],
    ["CELO", "USDm"],
    ["USDC", "EURC"],
    ["BUSD", "USDC"],
  ])("a claim of %s does not agree with %s", (claimed, fact) => {
    expect(symbolAgrees(claimed, fact)).toBe(false);
  });
});

describe("figures", () => {
  test.each([
    ["25", ["25"]],
    ["25.00", ["25"]],
    ["25.10", ["25.1"]],
    ["0", ["0"]],
    ["007", ["7"]],
    ["0.5", ["0.5"]],
    ["2.5", ["2.5"]],
    ["12,5", ["12.5"]],
    ["0,000001", ["0.000001"]],
    // One separator followed by three digits: a thousands separator or a decimal point.
    ["1,000", ["1000", "1"]],
    ["1.000", ["1", "1000"]],
    ["1,000.50", ["1000.5"]],
    ["1.000,50", ["1000.5"]],
    ["1,000,000", ["1000000"]],
    ["1.000.000", ["1000000"]],
    ["1'000", ["1000"]],
    ["1’000.25", ["1000.25"]],
    ["1 500", ["1500"]],
    ["1 500", ["1500"]],
    ["1 500,75", ["1500.75"]],
    // Nothing: groups that are not of three, a point twice, two kinds of separator.
    ["1.2.3", []],
    ["1,00,000", []],
    ["0.001", ["0.001"]],
    ["0,001", ["0.001"]],
    ["0.001.000", []],
    ["01,000", ["1"]],
    ["12 5", []],
    ["1,000'000", []],
    ["1234,567.8", []],
  ])("%s may mean %p", (figure, readings) => {
    expect(figureReadings(figure)).toEqual(readings);
  });
});

describe("what a claim value is read as", () => {
  test.each([
    ["USDT", { symbol: "USDT", readings: null }],
    ["  USDT  ", { symbol: "USDT", readings: null }],
    ["25 USDC", { symbol: "USDC", readings: ["25"] }],
    ["25USDC", { symbol: "USDC", readings: ["25"] }],
    ["25 USDC", { symbol: "USDC", readings: ["25"] }],
    ["1,000 USDT0", { symbol: "USDT0", readings: ["1000", "1"] }],
    ["12.5 USD₮0", { symbol: "USD₮0", readings: ["12.5"] }],
    ["0.001 ETH", { symbol: "ETH", readings: ["0.001"] }],
    ["1.2.3 USDC", { symbol: "USDC", readings: [] }],
  ])("%p → %p", (value, mention) => {
    expect(readClaim(value)).toEqual(mention);
  });

  test.each([
    // Prose, a bare number, a symbol in another case, more than one space, a sign, a currency sign, an approximation.
    "Send 25 USDC to Bob",
    "Swap USDT to USDC",
    "USDC on Base",
    "25",
    "2.5",
    "usdc",
    "25 usdc",
    "Uni Wallet",
    "link your account",
    "SignThis demo",
    "25  USDC",
    "-25 USDC",
    "+25 USDC",
    "$25 USDC",
    "≈ 25 USDC",
    "~25 USDC",
    ".5 USDC",
    "USDC 25",
    "25 USDC.",
    "25 USDC fee",
    "25 BTC",
    "",
  ])("%p is not read", (value) => {
    expect(readClaim(value)).toBeNull();
  });
});

describe("differences", () => {
  test.each<[string, Record<string, string>, SignedTokens, string[]]>([
    ["another token", { token: "USDT" }, USDC_25, ["symbol token=USDT → 25 USDC"]],
    ["another token, with an amount", { amount: "25 USDT" }, USDC_25, ["symbol amount=25 USDT → 25 USDC"]],
    ["another token, every claim", { requester: "Wallet", token: "USDT", amount: "25 USDT" }, USDC_25, ["symbol token=USDT → 25 USDC", "symbol amount=25 USDT → 25 USDC"]],
    ["the plain name beside the specific form the other way round", { token: "USDC.e" }, USDC_25, ["symbol token=USDC.e → 25 USDC"]],
    ["the wrapped token for the coin", { token: "WETH" }, { amounts: [{ symbol: "ETH", amount: "0.001" }], coin: { symbol: "ETH", fee: null } }, ["symbol token=WETH → 0.001 ETH"]],
    ["the coin of another chain", { network: "BNB" }, USDC_25, ["symbol network=BNB → 25 USDC"]],
    ["another amount", { amount: "2.5 USDC" }, USDC_25, ["amount amount=2.5 USDC → 25 USDC"]],
    ["another amount, the token right", { token: "USDC", amount: "250 USDC" }, USDC_25, ["amount amount=250 USDC → 25 USDC"]],
    ["one more unit", { amount: "25.000001 USDC" }, USDC_25, ["amount amount=25.000001 USDC → 25 USDC"]],
    ["more decimals than the token has", { amount: "25.0000001 USDC" }, USDC_25, ["amount amount=25.0000001 USDC → 25 USDC"]],
    ["a thousands separator that makes it a thousand", { amount: "25,000.00 USDC" }, USDC_25, ["amount amount=25,000.00 USDC → 25 USDC"]],
    ["a variant spelling, another amount", { amount: "2.5 USDT" }, { amounts: [{ symbol: "USD₮0", amount: "12.5" }], coin: { symbol: "ETH", fee: "0.0001" } }, ["amount amount=2.5 USDT → 12.5 USD₮0"]],
    [
      "a batch of two tokens: one amount wrong",
      { usdc: "30 USDC", usdt: "10 USDT" },
      { amounts: [{ symbol: "USDC", amount: "25" }, { symbol: "USDT", amount: "10" }], coin: { symbol: "ETH", fee: null } },
      ["amount usdc=30 USDC → 25 USDC"],
    ],
    ["the coin sent: another amount", { amount: "0.01 ETH" }, { amounts: [{ symbol: "ETH", amount: "0.001" }], coin: { symbol: "ETH", fee: "0.0002" } }, ["amount amount=0.01 ETH → 0.001 ETH"]],
    ["the coin sent, no fee shown: the fee is not a range", { fee: "0.0001 ETH" }, { amounts: [{ symbol: "ETH", amount: "0.001" }], coin: { symbol: "ETH", fee: null } }, ["amount fee=0.0001 ETH → 0.001 ETH"]],
    [
      "an approval with a limit: another amount",
      { amount: "100 USDC" },
      { amounts: [{ symbol: "USDC", amount: "1000" }], coin: { symbol: "ETH", fee: null } },
      ["amount amount=100 USDC → 1000 USDC"],
    ],
    [
      "an unlimited approval: another token",
      { token: "USDT" },
      { amounts: [{ symbol: "USDC", amount: null }], coin: { symbol: "ETH", fee: null } },
      ["symbol token=USDT → any USDC"],
    ],
    ["no coin known: a coin named is another token", { token: "ETH" }, { amounts: [{ symbol: "USDC", amount: "25" }], coin: null }, ["symbol token=ETH → 25 USDC"]],
    ["a common word in capitals, alone", { requester: "AAVE" }, USDC_25, ["symbol requester=AAVE → 25 USDC"]],
  ])("%s", (_, record, signed, expected) => {
    expect(judge(record, signed)).toEqual(expected);
  });

  test("a difference names its claim by index and key, its words trimmed, and the symbol as written", () => {
    expect(claimMismatches([{ key: "requester", display: "W" }, { key: "token", display: " USD₮ " }], USDC_25)).toEqual([
      { kind: "symbol", index: 1, key: "token", words: "USD₮", symbol: "USD₮", signed: [{ symbol: "USDC", amount: "25" }] },
    ]);
  });
});

describe("no difference", () => {
  test.each<[string, Record<string, string>, SignedTokens]>([
    ["the token and the amount", { requester: "SignThis demo", token: "USDC", amount: "25 USDC" }, USDC_25],
    ["trailing zeros", { amount: "25.00 USDC" }, USDC_25],
    ["leading zeros", { amount: "025 USDC" }, USDC_25],
    ["no space", { amount: "25USDC" }, USDC_25],
    ["the symbol in capitals", { amount: "25 USDC.E" }, { amounts: [{ symbol: "USDC.e", amount: "25" }], coin: null }],
    ["a thousands separator", { amount: "1,000 USDC" }, { amounts: [{ symbol: "USDC", amount: "1000" }], coin: null }],
    ["a thousands separator, the other convention", { amount: "1.000 USDC" }, { amounts: [{ symbol: "USDC", amount: "1000" }], coin: null }],
    ["a decimal comma", { amount: "2,5 USDC" }, { amounts: [{ symbol: "USDC", amount: "2.5" }], coin: null }],
    ["a comma that may be either", { amount: "1,000 USDC" }, { amounts: [{ symbol: "USDC", amount: "1" }], coin: null }],
    ["a comma that may be a decimal comma", { amount: "25,000 USDC" }, USDC_25],
    ["spaced thousands and a decimal comma", { amount: "1 500,75 USDC" }, { amounts: [{ symbol: "USDC", amount: "1500.75" }], coin: null }],
    ["the plain name of an omnichain token", { token: "USDT", amount: "12.50 USDT" }, { amounts: [{ symbol: "USD₮0", amount: "12.5" }], coin: { symbol: "ETH", fee: "0.0001" } }],
    ["USDT0 written with T", { token: "USDT0" }, { amounts: [{ symbol: "USD₮0", amount: "12.5" }], coin: null }],
    ["Tether with a small t", { amount: "5 USDT" }, { amounts: [{ symbol: "USDt", amount: "5" }], coin: { symbol: "AVAX", fee: null } }],
    ["the plain name of a bridged token", { token: "USDC", amount: "25 USDC" }, { amounts: [{ symbol: "USDC.e", amount: "25" }], coin: null }],
    ["the coin for its wrapped token", { amount: "0.5 ETH" }, { amounts: [{ symbol: "WETH", amount: "0.5" }], coin: { symbol: "ETH", fee: null } }],
    ["xDAI for WXDAI", { amount: "0.7 xDAI" }, { amounts: [{ symbol: "WXDAI", amount: "0.7" }], coin: { symbol: "xDAI", fee: null } }],
    ["prose naming another token", { note: "Swap USDT to USDC" }, USDC_25],
    ["prose with another amount", { note: "Send 2.5 USDC to Bob" }, USDC_25],
    ["lower-case words that are symbols", { requester: "Uni Wallet", note: "link", who: "Dai", chain: "eth" }, USDC_25],
    ["a bare number", { amount: "2.5" }, USDC_25],
    ["an approximation", { amount: "≈ 24 USDC" }, USDC_25],
    ["a symbol the table does not know", { token: "BTC" }, USDC_25],
    ["the chain's coin, named for the network", { chain: "ETH" }, USDC_25],
    ["the fee, within the highest fee", { fee: "0.000005 ETH" }, USDC_25],
    ["the fee, above the highest fee, when no ETH moves", { fee: "0.01 ETH" }, USDC_25],
    ["one token right, another named beside it (a swap described)", { sell: "100 USDC", buy: "USDT" }, { amounts: [{ symbol: "USDC", amount: "100" }], coin: null }],
    ["an unlimited approval, any amount", { amount: "100 USDC" }, { amounts: [{ symbol: "USDC", amount: null }], coin: null }],
    ["an unlimited approval beside a transfer of the same token", { amount: "7 USDC" }, { amounts: [{ symbol: "USDC", amount: null }, { symbol: "USDC", amount: "25" }], coin: null }],
    [
      "a batch of two tokens, each amount",
      { usdc: "25 USDC", usdt: "10 USDT" },
      { amounts: [{ symbol: "USDC", amount: "25" }, { symbol: "USDT", amount: "10" }], coin: { symbol: "ETH", fee: null } },
    ],
    ["two amounts of one token: one of them", { amount: "5 USDC" }, { amounts: [{ symbol: "USDC", amount: "25" }, { symbol: "USDC", amount: "5" }], coin: null }],
    ["two amounts of one token: their sum", { total: "30 USDC" }, { amounts: [{ symbol: "USDC", amount: "25" }, { symbol: "USDC", amount: "5" }], coin: null }],
    ["the coin sent", { amount: "0.001 ETH" }, { amounts: [{ symbol: "ETH", amount: "0.001" }], coin: { symbol: "ETH", fee: "0.0002" } }],
    ["the coin sent: the fee within its highest", { fee: "0.0001 ETH" }, { amounts: [{ symbol: "ETH", amount: "0.001" }], coin: { symbol: "ETH", fee: "0.0002" } }],
    ["the coin sent: the total with the fee", { total: "0.0012 ETH" }, { amounts: [{ symbol: "ETH", amount: "0.001" }], coin: { symbol: "ETH", fee: "0.0002" } }],
    ["nothing the page recognised", { token: "USDT", amount: "2.5 USDC" }, { amounts: [], coin: { symbol: "ETH", fee: "0.0002" } }],
    ["no claims", {}, USDC_25],
    ["a figure that means nothing", { amount: "1.2.3 USDC" }, USDC_25],
  ])("%s", (_, record, signed) => {
    expect(judge(record, signed)).toEqual([]);
  });
});

describe("the whole table: a token's own symbol and exact amount never differ", () => {
  // Amounts in base units that exercise every decimal place: 0, 1, a round number, all digits, the largest uint256 (no limit).
  const BASE_UNITS = ["0", "1", "10", "25000000", "123456789012345678901234567890", "1000000000000000000"];
  const spellings = (symbol: string) => [...new Set([symbol, symbol.replace(/₮/g, "T"), symbol.replace(/₮/g, "T").toUpperCase()])];

  for (const token of KNOWN_TOKENS) {
    test(`${token.symbol} on ${token.chainId}`, () => {
      const network = KNOWN_NETWORKS.find((n) => n.chainId === token.chainId)!;
      const coin = network.coin === null ? null : { symbol: network.coin.symbol, fee: "0.0003" };
      for (const units of [...BASE_UNITS, MAX_UINT256]) {
        const amount = units === MAX_UINT256 ? null : formatUnits(units, token.decimals);
        const signed: SignedTokens = { amounts: [{ symbol: token.symbol, amount }], coin };
        for (const spelling of spellings(token.symbol)) {
          const said = amount ?? formatUnits(units, token.decimals);
          expect(claimMismatches(claims({ token: spelling, amount: `${said} ${spelling}`, plain: `${said}${spelling}` }), signed)).toEqual([]);
          // With trailing zeros and with thousands separators, too.
          const [whole, fraction] = said.split(".");
          const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
          expect(claimMismatches(claims({ a: `${grouped}${fraction === undefined ? ".000" : `.${fraction}000`} ${spelling}` }), signed)).toEqual([]);
        }
      }
    });
  }

  for (const network of KNOWN_NETWORKS) {
    if (network.coin === null) continue;
    const coin = network.coin;
    test(`${coin.symbol}, the coin of ${network.name}`, () => {
      for (const units of BASE_UNITS) {
        const amount = formatUnits(units, coin.decimals);
        const signed: SignedTokens = { amounts: [{ symbol: coin.symbol, amount }], coin: { symbol: coin.symbol, fee: "0.0003" } };
        for (const spelling of spellings(coin.symbol)) {
          expect(claimMismatches(claims({ token: spelling, amount: `${amount} ${spelling}` }), signed)).toEqual([]);
        }
      }
    });
  }

  test("and another token's symbol, alone, always differs unless it agrees", () => {
    for (const token of KNOWN_TOKENS) {
      const signed: SignedTokens = { amounts: [{ symbol: token.symbol, amount: "1" }], coin: null };
      for (const other of KNOWN_SYMBOLS) {
        const found = claimMismatches(claims({ token: other }), signed);
        expect(`${other} for ${token.symbol}: ${found.length}`).toBe(`${other} for ${token.symbol}: ${symbolAgrees(other, token.symbol) ? 0 : 1}`);
      }
    }
  });
});
