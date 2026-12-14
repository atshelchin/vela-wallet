// Re-checks the page's built-in networks and tokens (src/core/known-data.ts) against the chains and
// against independent sources, and fails loudly on any mismatch. Not part of the page: it needs the
// network, the page never touches it.
//
//   bun vectors/tokens/verify.ts [--record vectors/tokens/verified.json] [--vela <vela-wallet checkout>]
//
// For every network: eth_chainId on public RPC endpoints is the table's chain id; the chain list of
// ethereum-lists (chainid.network) gives the same coin (symbol, case ignored, and decimals), or
// none; with --vela, Vela Wallet's BUILTIN_CHAINS names it the same way (the scope of the table).
// For every token: symbol() and decimals() read on its chain equal the table's, and the address is
// listed for that chain by at least one independent source: the issuer's own page (Circle's USDC
// addresses, Tether's supported protocols, USDT0's deployments) or a token list (CoinGecko's per
// network, Uniswap's default) with the same decimals.
// --record writes what was checked, where and when, entry by entry.

import { readFileSync, writeFileSync } from "node:fs";
import { KNOWN_NETWORKS, KNOWN_TOKENS } from "../../src/core/known-data.ts";

const args = process.argv.slice(2);
const option = (name: string): string | null => {
  const i = args.indexOf(name);
  return i < 0 ? null : (args[i + 1] ?? null);
};

/** Each network's RPC endpoint as Vela Wallet ships it; the chain list's public endpoints are tried after it. */
const RPC: Record<number, string> = {
  1: "https://ethereum-rpc.publicnode.com",
  56: "https://bsc-dataseed.binance.org",
  8453: "https://mainnet.base.org",
  137: "https://polygon-bor-rpc.publicnode.com",
  42161: "https://arb1.arbitrum.io/rpc",
  43114: "https://api.avax.network/ext/bc/C/rpc",
  10: "https://mainnet.optimism.io",
  143: "https://rpc.monad.xyz",
  4663: "https://rpc.mainnet.chain.robinhood.com",
  5042: "https://rpc.mainnet.arc.io",
  196: "https://rpc.xlayer.tech",
  5000: "https://rpc.mantle.xyz",
  100: "https://rpc.gnosischain.com",
  4217: "https://rpc.mainnet.tempo.xyz",
  480: "https://worldchain.drpc.org",
  42220: "https://forno.celo.org",
  130: "https://mainnet.unichain.org",
  57073: "https://rpc-gel.inkonchain.com",
  1868: "https://rpc.soneium.org",
  8217: "https://public-en.node.kaia.io",
};

/** CoinGecko's token list platform of each network. */
const COINGECKO: Record<number, string> = {
  1: "ethereum", 56: "binance-smart-chain", 8453: "base", 137: "polygon-pos", 42161: "arbitrum-one", 43114: "avalanche",
  10: "optimistic-ethereum", 143: "monad", 4663: "robinhood", 5042: "arc", 196: "x-layer", 5000: "mantle", 100: "xdai",
  4217: "tempo", 480: "world-chain", 42220: "celo", 130: "unichain", 57073: "ink", 1868: "soneium", 8217: "klay-token",
};

/** How Circle's page names each network, and the explorer Tether's page links for it. */
const CIRCLE: Record<number, string> = {
  1: "Ethereum", 42161: "Arbitrum", 5042: "Arc", 43114: "Avalanche C-Chain", 8453: "Base", 42220: "Celo", 57073: "Ink",
  143: "Monad", 10: "OP Mainnet", 137: "Polygon PoS", 130: "Unichain", 480: "World Chain", 196: "X Layer",
};
const TETHER: Record<number, string> = { 1: "etherscan.io/token/", 43114: "snowtrace.io/token/", 42220: "celoscan.io/token/", 8217: "kaiascan.io/token/" };

const SOURCES = {
  chains: "https://chainid.network/chains.json",
  uniswap: "https://tokens.uniswap.org",
  circle: "https://developers.circle.com/stablecoins/usdc-contract-addresses",
  tether: "https://tether.to/en/supported-protocols/",
  usdt0: "https://docs.usdt0.to/technical-documentation/deployments",
  coingecko: (platform: string) => `https://tokens.coingecko.com/${platform}/all.json`,
};

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (token table check)" }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

/** The page as text: tags become "|", entities decoded, lowercase; scripts and styles dropped. */
async function pageText(url: string): Promise<string> {
  const html = await (await get(url)).text();
  return html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "|")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\|[\s|]*/g, "|")
    .toLowerCase();
}

async function rpc(urls: string[], method: string, params: unknown[]): Promise<{ url: string; result: string } | null> {
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(15_000),
      });
      const reply = (await response.json()) as { result?: unknown };
      if (typeof reply.result === "string" && reply.result.length > 2) return { url, result: reply.result };
    } catch {
      // The next endpoint.
    }
  }
  return null;
}

/** An ABI-encoded string answer, or null (MKR's bytes32 is not one). */
function abiString(hex: string): string | null {
  const bytes = Buffer.from(hex.slice(2), "hex");
  if (bytes.length < 96) return null;
  const offset = Number(BigInt(`0x${bytes.subarray(0, 32).toString("hex")}`));
  const length = Number(BigInt(`0x${bytes.subarray(offset, offset + 32).toString("hex")}`));
  return bytes.subarray(offset + 32, offset + 32 + length).toString("utf8");
}

function uint8(hex: string): number | null {
  return /^0x[0-9a-f]{64}$/i.test(hex) && BigInt(hex) <= 255n ? Number(BigInt(hex)) : null;
}

interface ListToken {
  chainId: number;
  address: string;
  symbol: string;
  decimals: number;
}

const failures: string[] = [];
const fail = (line: string) => {
  failures.push(line);
  console.log(`FAIL ${line}`);
};
const today = new Date().toISOString().slice(0, 10);
console.log(`Checked ${new Date().toISOString()}: ${KNOWN_NETWORKS.length} networks, ${KNOWN_TOKENS.length} tokens.`);

// ---- sources ----

const chainList = (await (await get(SOURCES.chains)).json()) as { chainId: number; name: string; rpc: string[]; nativeCurrency: { name: string; symbol: string; decimals: number } }[];
const uniswap = ((await (await get(SOURCES.uniswap)).json()) as { tokens: ListToken[] }).tokens;
const coingecko = new Map<number, ListToken[]>();
for (const [chain, platform] of Object.entries(COINGECKO)) {
  try {
    coingecko.set(Number(chain), ((await (await get(SOURCES.coingecko(platform))).json()) as { tokens: ListToken[] }).tokens);
  } catch (error) {
    console.log(`note: CoinGecko list for ${platform} not read (${(error as Error).message})`);
  }
}
const circle = await pageText(SOURCES.circle);
const tether = await pageText(SOURCES.tether);
const usdt0 = await pageText(SOURCES.usdt0);

const velaPath = option("--vela");
const vela = velaPath === null ? null : readFileSync(`${velaPath}/rust/crates/vela-core/src/app/network_admin.rs`, "utf8");

function rpcsOf(chainId: number): string[] {
  const listed = chainList.find((c) => c.chainId === chainId)?.rpc ?? [];
  const usable = listed.filter((url) => url.startsWith("https://") && !url.includes("${") && !/api[_-]?key/i.test(url));
  return [RPC[chainId]!, ...usable].filter((url, i, all) => url !== undefined && all.indexOf(url) === i).slice(0, 6);
}

// ---- networks ----

const record: { checked: string; sources: typeof SOURCES extends infer _ ? Record<string, string> : never; networks: unknown[]; tokens: unknown[] } = {
  checked: today,
  sources: { chains: SOURCES.chains, uniswap: SOURCES.uniswap, circle: SOURCES.circle, tether: SOURCES.tether, usdt0: SOURCES.usdt0, coingecko: SOURCES.coingecko("<platform>") },
  networks: [],
  tokens: [],
};

console.log("\nNetworks: chain id | eth_chainId (endpoint) | name | coin | chain list | Vela");
for (const network of KNOWN_NETWORKS) {
  const answer = await rpc(rpcsOf(network.chainId), "eth_chainId", []);
  const onChain = answer === null ? null : Number(BigInt(answer.result));
  const listed = chainList.find((c) => c.chainId === network.chainId);
  const coin = network.coin === null ? "none" : `${network.coin.symbol}/${network.coin.decimals}`;
  const listedCoin = listed === undefined ? "absent" : `${listed.nativeCurrency.symbol}/${listed.nativeCurrency.decimals} ("${listed.nativeCurrency.name}")`;
  let velaWord = "not checked";
  if (vela !== null) {
    const m = vela.match(new RegExp(`display_name: "([^"]+)",\\s*chain_id: ${network.chainId},\\s*native_symbol: "([^"]*)"[\\s\\S]*?testnet: (\\w+),\\s*shown_by_default: (\\w+)`));
    velaWord = m === null ? "absent" : `${m[1]} ${m[2]}${m[3] === "false" && m[4] === "true" ? "" : " (not a default mainnet)"}`;
    if (m === null || m[1] !== network.name || m[3] !== "false" || m[4] !== "true") fail(`${network.chainId}: Vela names it ${velaWord}, the table ${network.name}`);
    if (m !== null && network.coin !== null && m[2] !== network.coin.symbol) fail(`${network.chainId}: Vela's coin ${m[2]}, the table's ${network.coin.symbol}`);
  }
  console.log(`${network.chainId} | ${onChain} (${answer?.url ?? "no answer"}) | ${network.name} | ${coin} | ${listed?.name ?? "absent"}: ${listedCoin} | ${velaWord}`);
  if (onChain !== network.chainId) fail(`${network.chainId}: eth_chainId answered ${onChain}`);
  if (listed === undefined) fail(`${network.chainId}: not in the chain list`);
  else if (network.coin === null) {
    if (!/no native currency/i.test(listed.nativeCurrency.name)) fail(`${network.chainId}: the table names no coin, the chain list ${listedCoin}`);
  } else if (listed.nativeCurrency.symbol.toLowerCase() !== network.coin.symbol.toLowerCase() || listed.nativeCurrency.decimals !== network.coin.decimals) {
    fail(`${network.chainId}: coin ${coin}, the chain list ${listedCoin}`);
  }
  record.networks.push({ chainId: network.chainId, name: network.name, coin: network.coin, eth_chainId: onChain, endpoint: answer?.url ?? null, chainList: listed === undefined ? null : { name: listed.name, nativeCurrency: listed.nativeCurrency }, vela: velaWord });
}

// ---- tokens ----

function issuerOf(chainId: number, address: string): string | null {
  if (CIRCLE[chainId] !== undefined && circle.includes(`|${CIRCLE[chainId]!.toLowerCase()}|${address}`)) return "Circle";
  if (TETHER[chainId] !== undefined && tether.includes(`${TETHER[chainId]}${address}`)) return "Tether";
  if (new RegExp(`chain id: \\|${chainId}\\|lz eid: \\|\\d+\\|token\\|:\\|${address}`).test(usdt0)) return "USDT0";
  return null;
}

console.log("\nTokens: chain | address | symbol() | decimals() | table | second sources");
for (const token of KNOWN_TOKENS) {
  const rpcs = rpcsOf(token.chainId);
  const symbolAnswer = await rpc(rpcs, "eth_call", [{ to: token.address, data: "0x95d89b41" }, "latest"]);
  const decimalsAnswer = await rpc(rpcs, "eth_call", [{ to: token.address, data: "0x313ce567" }, "latest"]);
  const symbol = symbolAnswer === null ? null : abiString(symbolAnswer.result);
  const decimals = decimalsAnswer === null ? null : uint8(decimalsAnswer.result);
  const sources: string[] = [];
  const issuer = issuerOf(token.chainId, token.address);
  if (issuer !== null) sources.push(`${issuer} (issuer's page)`);
  const inList = (list: ListToken[] | undefined, name: string, chainId?: number) => {
    const found = list?.find((t) => (chainId === undefined || t.chainId === chainId) && t.address.toLowerCase() === token.address);
    if (found === undefined) return;
    if (found.decimals === token.decimals) sources.push(`${name} ${found.symbol}/${found.decimals}`);
    else fail(`${token.chainId} ${token.address}: ${name} says ${found.decimals} decimals`);
  };
  inList(coingecko.get(token.chainId), "CoinGecko");
  inList(uniswap, "Uniswap", token.chainId);
  const ok = symbol === token.symbol && decimals === token.decimals;
  console.log(`${token.chainId} | ${token.address} | ${JSON.stringify(symbol)} | ${decimals} | ${token.symbol}/${token.decimals} | ${sources.join("; ") || "none"}`);
  if (!ok) fail(`${token.chainId} ${token.address}: the chain says ${JSON.stringify(symbol)}/${decimals}, the table ${token.symbol}/${token.decimals}`);
  if (sources.length === 0) fail(`${token.chainId} ${token.address}: no independent source lists it`);
  record.tokens.push({ chainId: token.chainId, address: token.address, symbol: token.symbol, decimals: token.decimals, onChain: { symbol, decimals, endpoint: symbolAnswer?.url ?? null }, sources });
}

const recordPath = option("--record");
if (recordPath !== null) writeFileSync(recordPath, `${JSON.stringify(record, null, 1)}\n`);

console.log(failures.length === 0 ? `\nOK: ${KNOWN_NETWORKS.length} networks and ${KNOWN_TOKENS.length} tokens match their chains and an independent source.` : `\n${failures.length} FAILURES`);
process.exit(failures.length === 0 ? 0 : 1);
