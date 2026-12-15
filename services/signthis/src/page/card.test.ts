import { describe, expect, test } from "bun:test";
import { analyse, type RecipeView } from "../core/index.ts";
import policy from "../../vectors/policy.json" with { type: "json" };
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { type Action, CARD_ROWS, type Card, type Cell, cardOf, MAX_UINT256, type Row, slipOf } from "./card.ts";
import { readingOf } from "./reading.ts";

const vectors = [...(recipes as { name: string; recipe: unknown }[]), ...(policy as { name: string; recipe: unknown }[])];
const view = (name: string): RecipeView => analyse(vectors.find((v) => v.name === name)!.recipe).view;
const get = (v: RecipeView): Card => cardOf({ method: "get", rpId: "wallet.example", view: v }, readingOf(v));
const recipe = (r: unknown): RecipeView => analyse(r).view;

/** A row as "label=value", for comparing. */
const cellText = (cell: Cell): string =>
  cell.kind === "hex"
    ? cell.hex
    : cell.kind === "amount"
      ? `${cell.digits} ${cell.unit}${cell.known === undefined ? "" : ` = ${cell.known.amount} ${cell.known.symbol}`}`
      : cell.kind === "token"
        ? `${cell.symbol} ${cell.hex}`
        : cell.kind === "chain"
          ? cell.name === null ? cell.id : `${cell.name} (${cell.id})`
          : cell.kind === "plain" || cell.kind === "text" ? cell.text : cell.kind === "fn" ? cell.text : cell.kind;
const rows = (list: Row[]) => list.map((row) => `${typeof row.label === "string" ? row.label : row.label.raw}=${cellText(row.cell)}`);

/** The Vela SafeOp of vela/safeop-erc20-send with another callData. */
const safeOp = (callData: unknown): RecipeView => {
  const r = structuredClone(vectors.find((v) => v.name === "vela/safeop-erc20-send")!.recipe) as { message: Record<string, unknown> };
  r.message.callData = callData;
  return recipe(r);
};
const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const BOB = "0x2222222222222222222222222222222222222222";
const CAROL = "0x3333333333333333333333333333333333333333";
const exec = (to: string, value: string, data: unknown) => ({ op: "call", function: "executeUserOp(address,uint256,bytes,uint8)", args: [to, value, data, "0"] });
const call = (fn: string, args: unknown[]) => ({ op: "call", function: fn, args });

describe("the action card", () => {
  test("an ERC-20 transfer: a headline, from the account / to / amount / token, then chain, expiry, fee", () => {
    const card = get(view("vela/safeop-erc20-send"));
    expect(card.action.head).toEqual({ kind: "known", name: "transfer" });
    // The tokens leave the account that signs: it is shown as "from", and not again in the context.
    expect(rows(card.action.rows)).toEqual(["from=0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", `to=${BOB}`, "amount=25000000 base = 25 USDC", `token=USDC ${USDC}`]);
    expect(rows(card.context)).toEqual(["chain=Base (8453)", "validUntil=time", "maxFee=6833148000000 wei = 0.000006833148 ETH"]);
    expect(card.open).toBe(false);
  });

  test("an approval of the largest uint256 says so in its headline", () => {
    const card = get(safeOp(exec(USDC, "0", call("approve(address,uint256)", [CAROL, MAX_UINT256]))));
    expect(card.action.head).toEqual({ kind: "approveMax" });
    expect(card.action.rows[1]!.cell).toEqual({ kind: "amount", digits: MAX_UINT256, unit: "base", max: true });
    const smaller = get(safeOp(exec(USDC, "0", call("approve(address,uint256)", [CAROL, "1"]))));
    expect(smaller.action.head).toEqual({ kind: "known", name: "approve" });
  });

  test("the chain's coin: to and amount in wei", () => {
    const card = get(safeOp(exec(BOB, "1000", "0x")));
    expect(card.action.head).toEqual({ kind: "send" });
    expect(rows(card.action.rows)).toEqual(["from=0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", `to=${BOB}`, "amount=1000 wei = 0.000000000000001 ETH"]);
  });

  test("the account stays in the context when it is not simply where the value leaves from", () => {
    // Another call: the account is context.
    const other = get(safeOp(exec(CAROL, "0", call("approve(address,uint256)", [BOB, "1"]))));
    expect(rows(other.context)[0]).toBe("account=0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe");
    expect(other.action.rows.some((row) => row.label === "from")).toBe(false);
    // A batch: each entry says only where it goes; the account is context.
    const batch = get(view("vela/safeop-batch-multisend-with-fee-leg"));
    expect(rows(batch.context)[0]).toBe("account=0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe");
    expect(batch.action.entries.flatMap((e) => e.rows).some((row) => row.label === "from")).toBe(false);
    // transferFrom names its own "from": the account is the spender, and stays context.
    const moved = get(safeOp(exec(USDC, "0", call("transferFrom(address,address,uint256)", [CAROL, BOB, "5"]))));
    expect(rows(moved.action.rows)[0]).toBe(`from=${CAROL}`);
    expect(rows(moved.context)[0]).toBe("account=0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe");
  });

  test("a function the requester named: a contract call, the name marked as a claim", () => {
    const card = get(safeOp(exec(CAROL, "0", call("deposit(address,uint256)", [BOB, "1000"]))));
    expect(card.action.head).toEqual({ kind: "call" });
    expect(card.action.rows[1]!.cell).toEqual({ kind: "fn", text: "deposit(address,uint256)", claim: true });
  });

  test("a batch: N actions, each in the same vocabulary", () => {
    const card = get(view("vela/safeop-batch-multisend-with-fee-leg"));
    expect(card.action.head).toEqual({ kind: "actions", n: 4 });
    expect(card.action.entries.map((e) => e.head)).toEqual([{ kind: "known", name: "approve" }, { kind: "call" }, { kind: "send" }, { kind: "known", name: "transfer" }]);
    // The call the page cannot read: the function the request named, marked as a claim, or its bytes as unreadable.
    expect(card.action.entries[1]!.rows.some((row) => row.cell.kind === "unread" || (row.cell.kind === "fn" && row.cell.claim))).toBe(true);
  });

  test("a dangerous call: its headline names it and is marked dangerous", () => {
    const card = get(view("policy/three-ways/dangerous-addOwnerWithThreshold/call-steps"));
    expect(card.action.head).toEqual({ kind: "known", name: "addOwnerWithThreshold" });
    expect(card.action.danger).toBe(true);
  });

  test("an account creation comes first, its operation after", () => {
    const card = get(view("vela/safeop-undeployed-with-initcode"));
    expect(card.action.head).toEqual({ kind: "createAccount" });
    expect(card.action.danger).toBe(true);
    expect(card.groups.map((g) => g.title)).toEqual(["setup", "then"]);
  });

  test("text, a message and typed data", () => {
    expect(get(view("text/vela-signin")).action.head).toEqual({ kind: "text" });
    expect(get(view("vela/safemessage-personal-sign")).action.head).toEqual({ kind: "message" });
    const typed = get(view("eip712/spec-mail-example"));
    expect(typed.action.head).toEqual({ kind: "typed", type: "Mail" });
    // The domain is context, and its chain is said once.
    expect(rows(typed.context)).toContain("chain=Ethereum (1)");
  });

  test("typed data with many fields: a few rows, the rest counted and under Details", () => {
    const items = Array.from({ length: CARD_ROWS + 3 }, (_, i) => ({ name: `f${i}`, type: "uint256" }));
    const card = get(recipe({ op: "eip712", domain: { chainId: 1 }, types: { Many: items }, primaryType: "Many", message: Object.fromEntries(items.map((f, i) => [f.name, String(i)])) }));
    expect(card.action.rows).toHaveLength(CARD_ROWS);
    expect(card.action.more).toBe(3);
  });

  test("Details opens only when the page can put nothing of what is signed in the card", () => {
    const opaque = get(view("vela/registry-member-proof"));
    expect(opaque.action.head).toEqual({ kind: "opaque" });
    expect(opaque.open).toBe(true);
    const values = get(recipe({ op: "keccak256", data: { op: "abi", items: [{ type: "address", value: BOB }, { type: "uint256", value: "42" }] } }));
    expect(values.action.head).toEqual({ kind: "values" });
    expect(values.open).toBe(false);
  });

  test("create: the site, the suggested name, and what it also signs", () => {
    const text = recipe({ op: "text", text: "nonce-1" });
    const card = cardOf({ method: "create", rpId: "wallet.example", nameDisplay: "Alice", view: text }, readingOf(text));
    expect(card.action.head).toEqual({ kind: "create" });
    expect(rows(card.action.rows)).toEqual(["site=wallet.example", "name=Alice", "alsoSigns=nonce-1"]);
    // The name is the requester's: it is marked so, and it is the only such row.
    expect(card.action.rows.filter((row) => row.suggested === true).map((row) => row.label)).toEqual(["name"]);
    expect(card.open).toBe(false);
    const hash = recipe({ op: "sha256", data: "0x5e583f5ed1fb6d68f93de142473cb7ab" });
    const hashed = cardOf({ method: "create", rpId: "wallet.example", nameDisplay: "Alice", view: hash }, readingOf(hash));
    expect(hashed.action.rows[2]).toMatchObject({ label: "alsoSigns", op: "sha256", cell: { kind: "hex", opaque: true } });
  });

  test("every accepted vector has a card; a get never shows the requester's suggestion; the slip places every row once", () => {
    const all = (a: Action): Action[] => [a, ...a.entries.flatMap(all)];
    for (const v of vectors) {
      let r: RecipeView;
      try {
        r = analyse(v.recipe).view;
      } catch {
        continue;
      }
      const card = get(r);
      const actions = [card.action, ...card.groups.map((g) => g.action)].flatMap(all);
      expect(actions.flatMap((a) => [...a.rows, ...a.quiet]).some((row) => row.suggested === true)).toBe(false);
      for (const a of actions) {
        const slip = slipOf(a);
        const placed = [slip.figure, ...slip.under, ...slip.flow, ...slip.rows, ...slip.foot].filter((row) => row !== null);
        expect(new Set(placed)).toEqual(new Set(a.rows));
        expect(placed).toHaveLength(a.rows.length);
      }
      // Every dangerous finding shows as a dangerous action.
      if (r.findings.some((f) => f.kind === "dangerous")) expect(`${v.name} ${actions.some((a) => a.danger)}`).toBe(`${v.name} true`);
    }
  });
});

describe("the slip: what each kind leads with", () => {
  const lead = (card: Card) => {
    const slip = slipOf(card.action);
    return { figure: slip.figure === null ? null : rows([slip.figure])[0], under: rows(slip.under), flow: rows(slip.flow), rows: rows(slip.rows), foot: rows(slip.foot) };
  };

  test("a sum sent: the amount, its token under it, then from and to", () => {
    expect(lead(get(view("vela/safeop-erc20-send")))).toEqual({
      figure: "amount=25000000 base = 25 USDC",
      under: [`token=USDC ${USDC}`],
      flow: ["from=0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", `to=${BOB}`],
      rows: [],
      foot: [],
    });
    expect(lead(get(safeOp(exec(BOB, "1000", "0x"))))).toMatchObject({ figure: "amount=1000 wei = 0.000000000000001 ETH", under: [], flow: ["from=0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", `to=${BOB}`] });
    expect(lead(get(safeOp(exec(USDC, "0", call("transferFrom(address,address,uint256)", [CAROL, BOB, "5"])))))).toMatchObject({ figure: "amount=5 base = 0.000005 USDC", flow: [`from=${CAROL}`, `to=${BOB}`] });
  });

  test("an allowance: who may spend, then how much and of which token", () => {
    expect(lead(get(safeOp(exec(USDC, "0", call("approve(address,uint256)", [CAROL, MAX_UINT256])))))).toMatchObject({
      figure: `spender=${CAROL}`,
      under: [`amount=${MAX_UINT256} base`, `token=USDC ${USDC}`],
      flow: [],
    });
  });

  test("an allowance of a known token below the maximum: the amount in its units", () => {
    expect(lead(get(safeOp(exec(USDC, "0", call("approve(address,uint256)", [CAROL, "50000000"])))))).toMatchObject({
      figure: `spender=${CAROL}`,
      under: ["amount=50000000 base = 50 USDC", `token=USDC ${USDC}`],
    });
  });

  test("a token or network the page does not know is shown as before: the integer, the address, the chain id", () => {
    const UNKNOWN = "0x4444444444444444444444444444444444444444";
    expect(lead(get(safeOp(exec(UNKNOWN, "0", call("transfer(address,uint256)", [BOB, "25000000"])))))).toMatchObject({ figure: "amount=25000000 base", under: [`token=${UNKNOWN}`] });
    // The same USDC address on a chain where the page knows no token at it, and on a chain it does not know.
    for (const [chainId, chain] of [[1, "chain=Ethereum (1)"], [84532, "chain=84532"]] as const) {
      const r = structuredClone(vectors.find((v) => v.name === "vela/safeop-erc20-send")!.recipe) as { domain: Record<string, unknown> };
      r.domain.chainId = chainId;
      const card = get(recipe(r));
      expect(lead(card)).toMatchObject({ figure: "amount=25000000 base", under: [`token=${USDC}`] });
      expect(rows(card.context)).toContain(chain);
      expect(rows(card.context).find((row) => row.startsWith("maxFee="))).toMatch(chainId === 1 ? / = [0-9.]+ ETH$/ : / wei$/);
    }
  });

  test("the fee and a value sent with a call are in the chain's coin; the chain is named", () => {
    const card = get(view("vela/safeop-erc20-send"));
    expect(rows(card.context).filter((row) => /^(chain|maxFee)=/.test(row))).toEqual(["chain=Base (8453)", "maxFee=6833148000000 wei = 0.000006833148 ETH"]);
    const withValue = get(safeOp(exec(USDC, "1000000000000000", call("transfer(address,uint256)", [BOB, "1"]))));
    expect(rows(withValue.action.rows)).toContain("alsoSends=1000000000000000 wei = 0.001 ETH");
  });

  test("a batch: every entry follows the same rule", () => {
    const batch = get(view("vela/safeop-batch-multisend-with-fee-leg"));
    const figures = batch.action.entries.map((entry) => rows([slipOf(entry).figure ?? { label: "data", cell: { kind: "unknown" } }])[0]);
    expect(figures.some((f) => f.includes(" USDC"))).toBe(true);
  });

  test("Tempo has no coin the page names: its values stay in wei", () => {
    const r = structuredClone(vectors.find((v) => v.name === "vela/safeop-erc20-send")!.recipe) as { domain: Record<string, unknown>; message: Record<string, unknown> };
    r.domain.chainId = 4217;
    r.message.callData = exec(BOB, "1000", "0x");
    const card = get(recipe(r));
    expect(lead(card).figure).toBe("amount=1000 wei");
    expect(rows(card.context)).toContain("chain=Tempo (4217)");
  });

  test("a passkey: its site, the suggested name under it, what it also signs at the foot", () => {
    const text = recipe({ op: "text", text: "nonce-1" });
    const card = cardOf({ method: "create", rpId: "wallet.example", nameDisplay: "Alice", view: text }, readingOf(text));
    expect(lead(card)).toEqual({ figure: "site=wallet.example", under: ["name=Alice"], flow: [], rows: [], foot: ["alsoSigns=nonce-1"] });
  });

  test("a text or a message: the text itself; other kinds are their rows", () => {
    expect(lead(get(view("text/vela-signin")))).toMatchObject({ figure: "text=vela-signin-1700000000000-0123456789abcdef", rows: [] });
    expect(lead(get(view("vela/safemessage-personal-sign"))).figure).toMatch(/^message=/);
    expect(lead(get(view("eip712/spec-mail-example"))).figure).toBeNull();
    expect(lead(get(view("policy/three-ways/dangerous-addOwnerWithThreshold/call-steps")))).toMatchObject({ figure: null, flow: [] });
  });
});
