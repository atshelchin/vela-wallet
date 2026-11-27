// The built-in networks and tokens (known.ts), the exact amounts (units.ts), and where the view
// model names them: only from a chain id and an address that are signed.

import { describe, expect, test } from "bun:test";
import { analyse } from "./analyse.ts";
import { bytesToHex } from "./bytes.ts";
import { evaluate } from "./evaluate.ts";
import { KNOWN_NETWORKS, KNOWN_TOKENS, knownNetwork, knownToken } from "./known.ts";
import { formatUnits } from "./units.ts";
import type { CallView, StepView } from "./view-types.ts";

const MAX_UINT256 = ((1n << 256n) - 1n).toString();
const BASE_USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const ACCOUNT = "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe";
const BOB = "0x2222222222222222222222222222222222222222";
const ZERO = "0x0000000000000000000000000000000000000000";

describe("formatUnits: exact, no rounding, '.' as the point, trailing zeros trimmed", () => {
  test.each([
    ["0", 6, "0"],
    ["0", 18, "0"],
    ["1", 6, "0.000001"],
    ["1", 18, "0.000000000000000001"],
    ["25000000", 6, "25"],
    ["1500000", 6, "1.5"],
    ["123456789", 6, "123.456789"],
    ["1000000000000000", 18, "0.001"],
    ["1000000000000000000", 18, "1"],
    ["1234567890123456789012", 18, "1234.567890123456789012"],
    ["100000000", 8, "1"],
    ["6833148000000", 18, "0.000006833148"],
    [MAX_UINT256, 18, "115792089237316195423570985008687907853269984665640564039457.584007913129639935"],
    [MAX_UINT256, 6, "115792089237316195423570985008687907853269984665640564039457584007913129.639935"],
    [MAX_UINT256, 0, MAX_UINT256],
    ["25", 0, "25"],
    ["1", 77, `0.${"0".repeat(76)}1`],
    ["1", 255, `0.${"0".repeat(254)}1`],
  ])("%s with %d decimals is %s", (digits, decimals, expected) => {
    expect(formatUnits(digits, decimals)).toBe(expected);
  });

  test("dividing back gives the integer: nothing is lost", () => {
    for (const [digits, decimals] of [["1", 18], ["987654321987654321987654321", 18], [MAX_UINT256, 6], ["10", 1]] as const) {
      const [whole, fraction = ""] = formatUnits(digits, decimals).split(".");
      expect(BigInt(whole! + fraction.padEnd(decimals, "0"))).toBe(BigInt(digits));
    }
  });

  test("anything that is not a non-negative decimal integer, or decimals outside a uint8, throws", () => {
    for (const digits of ["", "-1", "01", "1.5", "1e6", " 1", "0x10", "１"]) expect(() => formatUnits(digits, 6)).toThrow(RangeError);
    for (const decimals of [-1, 256, 1.5, Number.NaN]) expect(() => formatUnits("1", decimals)).toThrow(RangeError);
  });
});

describe("the table", () => {
  test("20 networks with distinct chain ids; every token on one of them", () => {
    expect(KNOWN_NETWORKS.length).toBe(20);
    expect(new Set(KNOWN_NETWORKS.map((n) => n.chainId)).size).toBe(20);
    const chains = new Set(KNOWN_NETWORKS.map((n) => n.chainId));
    for (const token of KNOWN_TOKENS) expect(chains.has(token.chainId)).toBe(true);
  });

  test("tokens are sorted by chain then address, each listed once, well formed", () => {
    for (let i = 1; i < KNOWN_TOKENS.length; i++) {
      const [a, b] = [KNOWN_TOKENS[i - 1]!, KNOWN_TOKENS[i]!];
      expect(a.chainId < b.chainId || (a.chainId === b.chainId && a.address < b.address)).toBe(true);
    }
    for (const token of KNOWN_TOKENS) {
      expect(token.address).toMatch(/^0x[0-9a-f]{40}$/);
      expect(Number.isInteger(token.decimals) && token.decimals >= 0 && token.decimals <= 255).toBe(true);
      // A symbol the page shows as it is: printable, no spaces, nothing invisible.
      expect(token.symbol).toMatch(/^[\p{L}\p{N}\p{Sc}.]{1,16}$/u);
    }
  });

  test("no two tokens on one chain read the same (₮ read as T, case ignored)", () => {
    const seen = new Set<string>();
    for (const token of KNOWN_TOKENS) {
      const key = `${token.chainId}:${token.symbol.toUpperCase().replaceAll("₮", "T")}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });
});

describe("lookups", () => {
  test("a token is found by chain id and address, in any case", () => {
    expect(knownToken("8453", BASE_USDC)).toEqual({ chainId: 8453, address: BASE_USDC, symbol: "USDC", decimals: 6 });
    expect(knownToken(8453, BASE_USDC.toUpperCase().replace("0X", "0x"))?.symbol).toBe("USDC");
    expect(knownToken("56", "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d")?.decimals).toBe(18);
  });

  test("an address alone names no token: the same address on another chain is unknown", () => {
    expect(knownToken("1", BASE_USDC)).toBeNull();
    expect(knownToken("84532", BASE_USDC)).toBeNull();
    expect(knownToken("8453", BOB)).toBeNull();
  });

  test("a chain id must be written as the view model writes it", () => {
    for (const id of ["08453", "8453 ", "", "0", "-8453", "0x2105", "84530000000000000000"]) {
      expect(knownNetwork(id)).toBeNull();
      expect(knownToken(id, BASE_USDC)).toBeNull();
    }
    expect(knownNetwork("8453")).toEqual({ chainId: 8453, name: "Base", coin: { symbol: "ETH", decimals: 18 } });
    expect(knownNetwork(4217)).toEqual({ chainId: 4217, name: "Tempo", coin: null });
  });
});

// ---- in the view model ----

const transfer = (amount: string) => ({ op: "call", function: "transfer(address,uint256)", args: [BOB, amount] });
const execute = (to: string, data: unknown) => ({ op: "call", function: "executeUserOp(address,uint256,bytes,uint8)", args: [to, "0", data, "0"] });

const SAFE_OP_FIELDS = [
  ["safe", "address"], ["nonce", "uint256"], ["initCode", "bytes"], ["callData", "bytes"],
  ["verificationGasLimit", "uint128"], ["callGasLimit", "uint128"], ["preVerificationGas", "uint256"],
  ["maxPriorityFeePerGas", "uint128"], ["maxFeePerGas", "uint128"], ["paymasterAndData", "bytes"],
  ["validAfter", "uint48"], ["validUntil", "uint48"], ["entryPoint", "address"],
].map(([name, type]) => ({ name, type }));

function safeOp(chainId: number, callData: unknown) {
  return {
    op: "eip712",
    domain: { chainId, verifyingContract: "0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226" },
    types: { SafeOp: SAFE_OP_FIELDS },
    primaryType: "SafeOp",
    message: {
      safe: ACCOUNT, nonce: "7", initCode: "0x", callData, verificationGasLimit: "1", callGasLimit: "1", preVerificationGas: "1",
      maxPriorityFeePerGas: "1", maxFeePerGas: "1", paymasterAndData: "0x", validAfter: "0", validUntil: "1800001800",
      entryPoint: "0x0000000071727de22e5e9d8baf0edac6f37da032",
    },
  };
}

const SAFE_TX_FIELDS = [
  ["to", "address"], ["value", "uint256"], ["data", "bytes"], ["operation", "uint8"], ["safeTxGas", "uint256"],
  ["baseGas", "uint256"], ["gasPrice", "uint256"], ["gasToken", "address"], ["refundReceiver", "address"], ["nonce", "uint256"],
].map(([name, type]) => ({ name, type }));

function safeTx(chainId: number, to: string, data: unknown) {
  return {
    op: "eip712",
    domain: { chainId, verifyingContract: ACCOUNT },
    types: { SafeTx: SAFE_TX_FIELDS },
    primaryType: "SafeTx",
    message: { to, value: "0", data, operation: "0", safeTxGas: "0", baseGas: "0", gasPrice: "0", gasToken: ZERO, refundReceiver: ZERO, nonce: "0" },
  };
}

/** Every CallView in the view, in order. */
function calls(value: unknown, out: CallView[] = []): CallView[] {
  if (Array.isArray(value)) value.forEach((item) => calls(item, out));
  else if (typeof value === "object" && value !== null) {
    for (const [key, member] of Object.entries(value)) {
      if (key === "decoded") out.push(member as CallView);
      calls(member, out);
    }
  }
  return out;
}
const erc20 = (root: StepView) => calls(root).filter((call) => call.function.text.startsWith("transfer("));

describe("the view model names what it knows from signed values only", () => {
  test("a SafeOp on Base: the network, and the USDC its call transfers", () => {
    const root = analyse(safeOp(8453, execute(BASE_USDC, transfer("25000000")))).view.root as StepView & { op: "eip712" };
    expect(root.network).toEqual({ name: "Base", coin: { symbol: "ETH", decimals: 18 } });
    expect(erc20(root).map((call) => call.token)).toEqual([{ symbol: "USDC", decimals: 6 }]);
  });

  test("a SafeTx on Base: the same", () => {
    const root = analyse(safeTx(8453, BASE_USDC, transfer("1"))).view.root;
    expect(erc20(root).map((call) => call.token)).toEqual([{ symbol: "USDC", decimals: 6 }]);
  });

  test("the same bytes on another chain: no token; on a chain the page does not know: no network either", () => {
    const onEthereum = analyse(safeOp(1, execute(BASE_USDC, transfer("25000000")))).view.root as StepView & { op: "eip712" };
    expect(onEthereum.network?.name).toBe("Ethereum");
    expect(erc20(onEthereum)[0]!.token).toBeUndefined();
    const elsewhere = analyse(safeOp(84532, execute(BASE_USDC, transfer("25000000")))).view.root as StepView & { op: "eip712" };
    expect(elsewhere.network).toBeUndefined();
    expect(erc20(elsewhere)[0]!.token).toBeUndefined();
  });

  test("Tempo is named, without a coin", () => {
    const root = analyse(safeOp(4217, execute(BOB, "0x"))).view.root as StepView & { op: "eip712" };
    expect(root.network).toEqual({ name: "Tempo" });
  });

  test("calls inside a hash, or inside typed data that is not a SafeOp or SafeTx, name no token", () => {
    const inHash = analyse(safeOp(8453, { op: "abi", items: [{ type: "bytes32", value: { op: "keccak256", data: execute(BASE_USDC, transfer("1")) } }] })).view.root;
    expect(erc20(inHash).length).toBe(1);
    expect(erc20(inHash)[0]!.token).toBeUndefined();
    const typed = {
      op: "eip712",
      domain: { chainId: 8453 },
      types: { Order: [{ name: "data", type: "bytes" }] },
      primaryType: "Order",
      message: { data: execute(BASE_USDC, transfer("1")) },
    };
    const root = analyse(typed).view.root as StepView & { op: "eip712" };
    expect(root.network?.name).toBe("Base");
    expect(erc20(root)[0]!.token).toBeUndefined();
  });

  test("naming changes no challenge: the analysed challenge is the evaluator's", () => {
    for (const recipe of [safeOp(8453, execute(BASE_USDC, transfer("25000000"))), safeTx(8453, BASE_USDC, transfer("1"))]) {
      expect(bytesToHex(analyse(recipe).challenge)).toBe(bytesToHex(evaluate(recipe)));
    }
  });
});
