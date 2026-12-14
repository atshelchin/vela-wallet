// TOKENS.md and TOKENS.zh.md, generated from the page's table (src/core/known-data.ts) so that the
// document cannot drift from what the page holds; tokens-doc.test.ts fails when they differ.
//
//   bun dev/tokens-doc.ts      rewrites both documents from the table

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { KNOWN_NETWORKS, KNOWN_TOKENS } from "../src/core/known-data.ts";

type Lang = "en" | "zh";

const WORDS = {
  en: {
    title: "# Networks and tokens the page knows",
    intro: [
      "The signing page has one table of networks and tokens built in. What it shows from the table is a fact worked out by the page (SPEC.md §4): a token's amount in its own units with its symbol, a network's name. The table is part of the page's hashed bytes, so it changes only with a new version of the page.",
      "",
      "- **A token is recognised by the chain id and the contract address, both taken from what is signed**: the chain id of the domain of the `SafeOp` or `SafeTx` that executes the call, and the address the call is sent to. An address alone names nothing; a call whose chain is not signed (inside a hash, or in other typed data) names no token.",
      "- **The signed integer stays visible.** The amount in token units is set large; the integer in the token's smallest unit and the contract address are in small print beside it. An unknown token or network is shown as before: the integer in the smallest unit, the address, the chain id.",
      "- **Amounts are exact**: the integer divided by 10^decimals in decimal arithmetic, with `.` as the decimal point, no rounding and no separators, the same in every language.",
      "- **A network's coin**: the chain's own coin, in which a value sent with a call and the network fee are paid. Tempo has none: its values are shown in wei.",
      "",
      "Scope: the 20 networks Vela Wallet shows by default (its first user), their stablecoins and wrapped coins, and well-known tokens on Ethereum. The symbol and decimals are the contract's own `symbol()` and `decimals()`. Where two contracts on one chain read the same symbol (₮ read as T), only the issuer's own is listed. Each entry was read on its chain and found at the same address on the same chain in an independent source (the issuer's address list, or the CoinGecko or Uniswap token list); `bun vectors/tokens/verify.ts` checks the whole table again and fails on any mismatch, and `vectors/tokens/verified.json` records what was checked and when.",
      "",
      "This document is generated from `src/core/known-data.ts` (`bun dev/tokens-doc.ts`).",
    ],
    networks: "## 1. Networks",
    networkHead: "| Network | Chain id | Coin | Decimals |",
    none: "none",
    tokens: "## 2. Tokens",
    tokensIntro: (n: number, c: number) => `${n} tokens on ${c} networks, by chain id, then address.`,
    tokenHead: "| Symbol | Decimals | Contract |",
    noTokens: (names: string) => `No token is listed on ${names}.`,
  },
  zh: {
    title: "# 签名页认识的网络和代币",
    intro: [
      "签名页内置一张网络和代币表。它据此显示的内容是签名页自己推算出的事实（SPEC.zh.md §4）：代币金额以该代币自己的单位和符号显示，网络显示名称。这张表是签名页哈希字节的一部分，因此只会随签名页的新版本改变。",
      "",
      "- **代币只凭链 ID 和合约地址识别，两者都取自被签名的内容**：执行该调用的 `SafeOp` 或 `SafeTx` 的 domain 中的链 ID，以及调用发往的地址。只有地址不说明任何东西；链 ID 没有被签名的调用（在哈希内部，或在其他类型化数据中）不显示代币。",
      "- **被签名的整数始终可见。** 以代币单位表示的金额以大字显示；以最小单位表示的整数和合约地址以小字放在旁边。不认识的代币或网络照旧显示：最小单位的整数、地址、链 ID。",
      "- **金额是精确的**：整数除以 10^decimals，用十进制运算，小数点为 `.`，不舍入、不加分隔符，所有语言中都一样。",
      "- **网络的币**：链自己的币，随调用发送的数值和网络费都以它支付。Tempo 没有这种币：它的数值以 wei 显示。",
      "",
      "范围：Vela Wallet（第一个使用者）默认显示的 20 个网络、这些网络上的稳定币和包装币，以及 Ethereum 上的常见代币。符号和小数位数是合约自己的 `symbol()` 和 `decimals()`。同一条链上两个合约的符号读起来相同时（₮ 视同 T），只收录发行方自己的那一个。每一项都在其链上读取过，并在一个独立来源（发行方的地址列表，或 CoinGecko、Uniswap 的代币列表）中、同一条链的同一地址上找到；`bun vectors/tokens/verify.ts` 会重新检查整张表，有任何不符即失败，`vectors/tokens/verified.json` 记录了检查了什么、何时检查。",
      "",
      "本文档由 `src/core/known-data.ts` 生成（`bun dev/tokens-doc.ts`）。",
    ],
    networks: "## 1. 网络",
    networkHead: "| 网络 | 链 ID | 币 | 小数位数 |",
    none: "无",
    tokens: "## 2. 代币",
    tokensIntro: (n: number, c: number) => `${c} 个网络上的 ${n} 个代币，按链 ID、再按地址排列。`,
    tokenHead: "| 符号 | 小数位数 | 合约 |",
    noTokens: (names: string) => `${names} 上没有收录代币。`,
  },
} as const;

/** The document in one language, as written to TOKENS.md / TOKENS.zh.md. */
export function tokensDocument(lang: Lang): string {
  const w = WORDS[lang];
  const lines: string[] = [w.title, "", ...w.intro, "", w.networks, "", w.networkHead, "| --- | --- | --- | --- |"];
  for (const network of [...KNOWN_NETWORKS].sort((a, b) => a.chainId - b.chainId)) {
    lines.push(`| ${network.name} | ${network.chainId} | ${network.coin?.symbol ?? w.none} | ${network.coin?.decimals ?? "—"} |`);
  }
  const chains = [...new Set(KNOWN_TOKENS.map((token) => token.chainId))];
  lines.push("", w.tokens, "", w.tokensIntro(KNOWN_TOKENS.length, chains.length));
  for (const chainId of chains) {
    const network = KNOWN_NETWORKS.find((n) => n.chainId === chainId)!;
    lines.push("", `### ${network.name} · ${chainId}`, "", w.tokenHead, "| --- | --- | --- |");
    for (const token of KNOWN_TOKENS.filter((t) => t.chainId === chainId)) lines.push(`| ${token.symbol} | ${token.decimals} | \`${token.address}\` |`);
  }
  const without = KNOWN_NETWORKS.filter((n) => !chains.includes(n.chainId)).map((n) => `${n.name} (${n.chainId})`);
  if (without.length > 0) lines.push("", w.noTokens(without.join(lang === "zh" ? "、" : ", ")));
  return `${lines.join("\n")}\n`;
}

export const TOKENS_FILES: Record<Lang, string> = { en: "TOKENS.md", zh: "TOKENS.zh.md" };

if (import.meta.main) {
  const root = join(import.meta.dir, "..");
  for (const lang of ["en", "zh"] as const) writeFileSync(join(root, TOKENS_FILES[lang]), tokensDocument(lang));
  console.log("wrote TOKENS.md and TOKENS.zh.md");
}
