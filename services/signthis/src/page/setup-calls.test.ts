// The setup calls of a Safe account creation (SPEC §5): SafeModuleSetup.enableModules and
// SafeWebAuthnSharedSigner.configure (delegatecalls) and SafeWebAuthnSignerFactory.createSigner (a
// call), read only as entries of the batch a new Safe's `setup` runs, each only with its operation
// and at its published address, and marked dangerous with values the page does not know.
// The requests are Vela Wallet's first transaction for a new account: one passkey
// (vectors/vela/first-send-creates-the-account.json, copied from Vela's own vectors) and three
// (vectors/vela/first-send-creates-a-three-passkey-account.json, produced by Vela's core).

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { abiEncode, bytesToHex, concatBytes, evaluate, functionSelector, hexToBytes, parseFunctionSignature, prepare, type Prepared, type RecipeView } from "../core/index.ts";
import { type Action, type Card, cardOf, type Cell, type Row } from "./card.ts";
import { type Strings, stringsFor } from "./i18n.ts";
import { readingOf, shownLines, unreadCalls } from "./reading.ts";

interface Fixture {
  rpId: string;
  expect: string;
  request: string;
}
const fixture = <T = Fixture>(file: string) => JSON.parse(readFileSync(join(import.meta.dir, "..", "..", "vectors", "vela", file), "utf8")) as T;
const FIXTURE = fixture("first-send-creates-the-account.json");
const THREE = fixture<Fixture & { account: string; keys: { x: string; y: string }[]; signers: string[] }>("first-send-creates-a-three-passkey-account.json");
const SIGNER_FACTORY = "0x1d31f259ee307358a26dfb23eb365939e8641195";

// Addresses as the vector's bytes carry them; SPEC §5 lists the same.
const FACTORY = "0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67";
const SINGLETON = "0x29fcb43b46531bca003ddc8fcb67ffe91900c762";
const MULTI_SEND = "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526";
const MODULE_SETUP = "0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47";
const SHARED_SIGNER = "0x94a4f6affbd8975951142c3999aeab7ecee555c2";
const MODULE = "0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226";
const CAROL = "0x3333333333333333333333333333333333333333";
const ZERO = "0x0000000000000000000000000000000000000000";
const X = "0x1e18532fd4754c02f3041d9c75ceb33b83ffd81ac7ce4fe882ccb1c98bc5896e";
const Y = "0xa46c311c4e2ff40dd96a3653e6e45445d32dfe486eced75c7a90c6a18881c0a3";
const CREATE_PROXY = "createProxyWithNonce(address,bytes,uint256)";
const SETUP = "setup(address[],uint256,address,bytes,address,address,uint256,address)";

/** selector ‖ abi.encode(args): addresses and bytes as hex, integers as decimal strings or bigint. */
function call(signature: string, args: unknown[]): Uint8Array {
  const types = parseFunctionSignature(signature).params;
  const value = (arg: unknown, kind: string): unknown =>
    Array.isArray(arg) ? arg.map((item) => value(item, kind)) : arg instanceof Uint8Array ? arg : kind === "uint" || typeof arg === "bigint" ? BigInt(arg as string) : hexToBytes(arg as string);
  const values = types.map((type, i) => {
    if (type.kind === "tuple") return (args[i] as unknown[]).map((item, j) => value(item, (type.components[j] as { kind: string }).kind));
    if (type.kind === "array") return (args[i] as unknown[]).map((item) => value(item, (type.element as { kind: string }).kind));
    return value(args[i], type.kind);
  });
  return concatBytes([functionSelector(signature), abiEncode(types, values as never)]);
}

const word = (n: bigint) => hexToBytes(`0x${n.toString(16).padStart(64, "0")}`);

interface Entry {
  op: number;
  to: string;
  data: Uint8Array;
}
const packed = (entries: Entry[]) => concatBytes(entries.flatMap((e) => [Uint8Array.of(e.op), hexToBytes(e.to), word(0n), word(BigInt(e.data.length)), e.data]));

const enableModules = (modules: string[] = [MODULE]) => call("enableModules(address[])", [modules]);
const configure = (verifiers = 256n, x = X, y = Y) => call("configure((uint256,uint256,uint176))", [[BigInt(x), BigInt(y), verifiers]]);

interface Parts {
  entries?: Entry[];
  /** setup's `to` and `data`, when not MultiSend with the entries. */
  setupTo?: string;
  setupData?: Uint8Array;
  /** setup's owners after the shared signer (the three-key account's). */
  owners?: string[];
  salt?: bigint;
}
const ENTRIES = (): Entry[] => [
  { op: 1, to: MODULE_SETUP, data: enableModules() },
  { op: 1, to: SHARED_SIGNER, data: configure() },
];

/** The vector's initCode, rebuilt from its parts (checked against the vector below), with changes. */
function initCode(parts: Parts = {}): string {
  const setupData = parts.setupData ?? call("multiSend(bytes)", [packed(parts.entries ?? ENTRIES())]);
  const setup = call(SETUP, [[SHARED_SIGNER, ...(parts.owners ?? [])], "1", parts.setupTo ?? MULTI_SEND, setupData, MODULE, ZERO, "0", ZERO]);
  const salt = parts.salt ?? BigInt("0x693e805e850d2a4e02895fe09d585357d239ba7607aa785ab775e78dd26b90eb");
  return bytesToHex(concatBytes([hexToBytes(FACTORY), call(CREATE_PROXY, [SINGLETON, setup, salt])]));
}

type Request = { params: { challenge: { message: Record<string, unknown> }; expect: string } };

/** The Vela request with its SafeOp changed, and `expect` the challenge of the changed recipe. */
function variant(change: (message: Record<string, unknown>) => void, from: Fixture = FIXTURE): Prepared {
  const request = JSON.parse(from.request) as Request;
  change(request.params.challenge.message);
  request.params.expect = bytesToHex(evaluate(request.params.challenge));
  return prepare(new TextEncoder().encode(JSON.stringify(request)), from.rpId);
}
const withInitCode = (parts: Parts) => variant((m) => (m.initCode = initCode(parts)));
const refusal = (run: () => unknown): string => {
  try {
    run();
    return "accepted";
  } catch (error) {
    return `${(error as { code: string }).code}/${(error as { reason: string }).reason}`;
  }
};

const dangerous = (view: RecipeView) => view.findings.filter((f) => f.kind === "dangerous").map((f) => f.function);
const kinds = (view: RecipeView) => view.findings.map((f) => f.kind);

/** The setup group's entries of the card: the two setup calls, as actions. */
function setupActions(p: Prepared): Action[] {
  const card = cardOf(p, readingOf(p.view));
  const setup = card.groups.find((g) => g.title === "setup")!.action;
  return setup.entries.length > 0 ? setup.entries : [setup];
}

// ---- the words, as the slip reads them (render.ts cardNode, without the DOM) ----

function cellText(s: Strings, cell: Cell): string {
  switch (cell.kind) {
    case "hex":
      return cell.hex + (cell.opaque ? ` [${s.t.opaque}]` : "");
    case "amount":
      return cell.known !== undefined ? `${cell.known.amount} ${cell.known.symbol} (${cell.digits})` : `${cell.digits} ${cell.max ? s.t.unitMax : cell.unit === "base" ? s.t.unitBase : "wei"}`;
    case "token":
      return `${cell.symbol} ${cell.hex}`;
    case "chain":
      return cell.name === null ? cell.id : `${cell.name} (${cell.id})`;
    case "plain":
    case "text":
    case "fn":
      return cell.text;
    case "time":
      return cell.iso;
    case "unknown":
      return s.t.unknownTarget;
    case "unread":
      return s.count(s.t.unreadBytes, cell.bytes) + (cell.opaque ? ` [${s.t.opaque}]` : "");
    case "size":
      return s.count(s.t.bytes, cell.bytes);
    case "step":
      return cell.hex;
    case "list":
      return cell.cells.map((inner) => cellText(s, inner)).join(", ");
    case "rows":
      return cell.rows.map((row) => `${labelText(s, row)}: ${cellText(s, row.cell)}`).join("; ");
  }
}
const labelText = (s: Strings, row: Row) => (typeof row.label === "string" ? s.t.label[row.label] : row.label.raw);

function headText(s: Strings, action: Action): string {
  const head = action.head;
  const text = head.kind === "known" ? s.t.head.calls[head.name] : head.kind === "actions" ? s.count(s.t.head.actions, head.n) : head.kind === "typed" ? head.type : s.t.head[head.kind];
  return (action.danger ? "⚠ " : "") + text;
}

/** An action: its headline, then its rows, its numbered entries and its quieter rows, indented. */
function actionLines(s: Strings, action: Action, indent = "", mark = ""): string[] {
  const inner = `${indent}${" ".repeat(mark.length)}  `;
  return [
    `${indent}${mark}${headText(s, action)}`,
    ...action.rows.map((row) => `${inner}${labelText(s, row)}: ${cellText(s, row.cell)}`),
    ...action.entries.flatMap((entry, i) => actionLines(s, entry, inner, `${i + 1}. `)),
    ...action.quiet.map((row) => `${inner}(${labelText(s, row)}: ${cellText(s, row.cell)})`),
  ];
}

/** The first screen's warnings, the slip and the acknowledgement, as text. */
export function words(s: Strings, p: Prepared): string[] {
  const reading = readingOf(p.view);
  const card: Card = cardOf(p, reading);
  const view = p.view;
  const nDangerous = dangerous(view).length;
  const unread = unreadCalls(shownLines(reading));
  const banners = [
    nDangerous > 0 ? `⚠ ${s.count(s.t.dangerBanner, nDangerous)}` : null,
    kinds(view).includes("creation") ? `⚠ ${s.t.creationBanner}` : null,
    view.opaque > 0 ? `⚠ ${s.count(s.t.opaqueBanner, view.opaque)}` : null,
    unread > 0 ? `⚠ ${s.count(s.t.unreadBanner, unread)}` : null,
  ].filter((line) => line !== null);
  const items = [
    nDangerous > 0 ? s.count(s.t.ackDangerous, nDangerous) : null,
    kinds(view).includes("creation") ? s.t.ackCreation : null,
    view.opaque > 0 ? s.count(s.t.ackOpaque, view.opaque) : null,
    unread > 0 ? s.count(s.t.ackUnread, unread) : null,
  ].filter((item) => item !== null);
  return [
    ...banners,
    ...actionLines(s, card.action),
    ...card.groups.flatMap((group) => [`— ${s.t.group[group.title]}`, ...actionLines(s, group.action)]),
    ...card.context.map((row) => `· ${labelText(s, row)}: ${cellText(s, row.cell)}`),
    `☐ ${s.text(s.t.ack, { items: s.list(items) })}`,
  ];
}

// ---- the vector ----

describe("Vela's first transaction for a new account", () => {
  const p = prepare(new TextEncoder().encode(FIXTURE.request), FIXTURE.rpId);

  test("accepted; the challenge is its expect", () => {
    expect(bytesToHex(p.challenge)).toBe(FIXTURE.expect);
    expect(p.rpId).toBe("getvela.app");
  });

  test("the initCode rebuilt from its parts is the vector's own", () => {
    const request = JSON.parse(FIXTURE.request) as Request;
    expect(request.params.challenge.message.initCode).toBe(initCode());
  });

  test("0 opaque values; only the creation finding", () => {
    expect(p.view.opaque).toBe(0);
    expect(p.view.findings).toEqual([{ kind: "creation", function: CREATE_PROXY, path: "/message/items/2/value/decoded" }]);
  });

  test("the two setup calls in words, with their values", () => {
    const [modules, passkey] = setupActions(p);
    expect(modules).toMatchObject({ head: { kind: "known", name: "enableModules" }, danger: false });
    expect(modules!.rows).toEqual([
      { label: "modules", cell: { kind: "list", cells: [{ kind: "hex", hex: MODULE, opaque: false }] } },
      { label: "contract", cell: { kind: "hex", hex: MODULE_SETUP, opaque: false } },
      { label: "callType", cell: { kind: "plain", text: "delegatecall" } },
    ]);
    expect(passkey).toMatchObject({ head: { kind: "known", name: "configure" }, danger: false });
    expect(passkey!.rows).toEqual([
      { label: "keyX", cell: { kind: "hex", hex: X, opaque: false } },
      { label: "keyY", cell: { kind: "hex", hex: Y, opaque: false } },
      { label: "verifiers", cell: { kind: "plain", text: "256" } },
      { label: "contract", cell: { kind: "hex", hex: SHARED_SIGNER, opaque: false } },
      { label: "callType", cell: { kind: "plain", text: "delegatecall" } },
    ]);
  });

  test("the words in English and Simplified Chinese", () => {
    const en = words(stringsFor("en"), p);
    const setup = en.slice(en.indexOf("— Its setup runs"), en.indexOf("— Then"));
    expect(setup).toEqual([
      "— Its setup runs",
      "2 actions",
      "  1. Enable modules",
      `       Modules: ${MODULE}`,
      `       Contract: ${MODULE_SETUP}`,
      "       Call type: delegatecall",
      "  2. Set the account's passkey",
      `       Public key x: ${X}`,
      `       Public key y: ${Y}`,
      "       Verifiers: 256",
      `       Contract: ${SHARED_SIGNER}`,
      "       Call type: delegatecall",
    ]);
    expect(en[0]).toBe("⚠ This operation also creates the account, and that fixes who controls it. Check its owners.");
    expect(en.at(-1)).toBe("☐ I have checked the account creation and still want to sign.");
    expect(en.some((line) => line.includes("opaque") || line.includes("cannot read"))).toBe(false);
    const zh = words(stringsFor("zh-CN"), p);
    expect(zh).toContain("  1. 启用模块");
    expect(zh).toContain("  2. 设置账户的通行密钥");
    expect(zh).toContain("       验证者: 256");
    if (process.env.SHOW_WORDS) console.log([...en, "", ...zh].join("\n"));
  });
});

// ---- hostile variants ----

describe("the setup calls are read only as SPEC §5 says", () => {
  test("enableModules at another address: not read, opaque", () => {
    const v = withInitCode({ entries: [{ op: 1, to: CAROL, data: enableModules() }, ENTRIES()[1]!] });
    expect(v.view.opaque).toBe(1);
    expect(kinds(v.view)).toEqual(["creation"]);
    expect(setupActions(v)[0]!.head).toEqual({ kind: "call" });
  });

  test("configure at another address: not read, opaque", () => {
    const v = withInitCode({ entries: [ENTRIES()[0]!, { op: 1, to: CAROL, data: configure() }] });
    expect(v.view.opaque).toBe(1);
    expect(setupActions(v)[1]!.head).toEqual({ kind: "call" });
  });

  test("the two contracts swapped: neither is read", () => {
    const v = withInitCode({ entries: [{ op: 1, to: SHARED_SIGNER, data: enableModules() }, { op: 1, to: MODULE_SETUP, data: configure() }] });
    expect(v.view.opaque).toBe(2);
  });

  test("as a call (operation 0), not a delegatecall: not read, opaque", () => {
    const v = withInitCode({ entries: ENTRIES().map((e) => ({ ...e, op: 0 })) });
    expect(v.view.opaque).toBe(2);
    expect(kinds(v.view)).toEqual(["creation"]);
  });

  test("one trailing byte: not read, opaque", () => {
    const [a, b] = ENTRIES();
    expect(withInitCode({ entries: [{ ...a!, data: concatBytes([a!.data, Uint8Array.of(0)]) }, b!] }).view.opaque).toBe(1);
    expect(withInitCode({ entries: [a!, { ...b!, data: concatBytes([b!.data, Uint8Array.of(0)]) }] }).view.opaque).toBe(1);
  });

  test("a non-canonical offset: not read, opaque", () => {
    // enableModules with its array at offset 0x40, a zero word between: the same array, not the canonical bytes.
    const data = concatBytes([functionSelector("enableModules(address[])"), word(0x40n), word(0n), word(1n), hexToBytes(`0x${"00".repeat(12)}${MODULE.slice(2)}`)]);
    const v = withInitCode({ entries: [{ op: 1, to: MODULE_SETUP, data }, ENTRIES()[1]!] });
    expect(v.view.opaque).toBe(1);
    // A verifiers word above uint176: not a value of the type, so not read either.
    const wide = concatBytes([functionSelector("configure((uint256,uint256,uint176))"), hexToBytes(X), hexToBytes(Y), word(1n << 176n)]);
    expect(withInitCode({ entries: [ENTRIES()[0]!, { op: 1, to: SHARED_SIGNER, data: wide }] }).view.opaque).toBe(1);
  });

  test("enableModules with a second, unknown module: read, shown, dangerous", () => {
    const v = withInitCode({ entries: [{ op: 1, to: MODULE_SETUP, data: enableModules([MODULE, CAROL]) }, ENTRIES()[1]!] });
    expect(v.view.opaque).toBe(0);
    expect(kinds(v.view)).toEqual(["creation", "dangerous"]);
    expect(dangerous(v.view)).toEqual(["enableModules(address[])"]);
    const action = setupActions(v)[0]!;
    expect(action.danger).toBe(true);
    expect(action.rows[0]).toEqual({ label: "modules", cell: { kind: "list", cells: [{ kind: "hex", hex: MODULE, opaque: false }, { kind: "hex", hex: CAROL, opaque: false }] } });
    expect(words(stringsFor("en"), v)[0]).toBe("⚠ 1 call changes who controls the account. Sign only if you meant to.");
    expect(words(stringsFor("en"), v).at(-1)).toBe("☐ I have checked the dangerous call and the account creation and still want to sign.");
  });

  test("enableModules with one unknown module in place of the known one: dangerous", () => {
    const v = withInitCode({ entries: [{ op: 1, to: MODULE_SETUP, data: enableModules([CAROL]) }, ENTRIES()[1]!] });
    expect(dangerous(v.view)).toEqual(["enableModules(address[])"]);
    expect(v.view.opaque).toBe(0);
  });

  test("enableModules with an empty list: read, shown, dangerous", () => {
    const v = withInitCode({ entries: [{ op: 1, to: MODULE_SETUP, data: enableModules([]) }, ENTRIES()[1]!] });
    expect(v.view.opaque).toBe(0);
    expect(dangerous(v.view)).toEqual(["enableModules(address[])"]);
    expect(setupActions(v)[0]!.rows[0]).toEqual({ label: "modules", cell: { kind: "list", cells: [] } });
  });

  test("configure with other verifiers: read, shown, dangerous", () => {
    for (const verifiers of [0n, 0x101n, BigInt(CAROL), (0x100n << 160n) | 0x100n]) {
      const v = withInitCode({ entries: [ENTRIES()[0]!, { op: 1, to: SHARED_SIGNER, data: configure(verifiers) }] });
      expect(v.view.opaque).toBe(0);
      expect(dangerous(v.view)).toEqual(["configure((uint256,uint256,uint176))"]);
      const action = setupActions(v)[1]!;
      expect(action.danger).toBe(true);
      expect(action.rows.find((row) => row.label === "verifiers")!.cell).toEqual({ kind: "plain", text: verifiers.toString() });
      expect(action.rows.find((row) => row.label === "keyX")!.cell).toEqual({ kind: "hex", hex: X, opaque: false });
    }
  });

  test("setup's own call to SafeModuleSetup, without a batch: not read, opaque", () => {
    const v = withInitCode({ setupTo: MODULE_SETUP, setupData: enableModules() });
    expect(v.view.opaque).toBe(1);
    expect(kinds(v.view)).toEqual(["creation"]);
  });

  test("outside an account creation, in an ordinary execution: as any other calldata", () => {
    const ordinary = (to: string, data: Uint8Array, operation: string) =>
      variant((m) => {
        m.initCode = "0x";
        m.nonce = "1";
        m.callData = { op: "call", function: "executeUserOp(address,uint256,bytes,uint8)", args: [to, "0", bytesToHex(data), operation] };
      });
    // A delegatecall to either contract is refused: neither is a delegatecall target the page accepts.
    expect(refusal(() => ordinary(MODULE_SETUP, enableModules(), "1"))).toBe(`refused/delegatecall_target`);
    expect(refusal(() => ordinary(SHARED_SIGNER, configure(), "1"))).toBe(`refused/delegatecall_target`);
    // As a call it is not read: the calldata literal is opaque, and no finding is added.
    for (const [to, data] of [[MODULE_SETUP, enableModules()], [SHARED_SIGNER, configure()]] as const) {
      const v = ordinary(to, data, "0");
      expect(v.view.opaque).toBe(1);
      expect(v.view.findings).toEqual([]);
    }
  });

  test("the same bytes in an ordinary multiSend batch: refused as a delegatecall entry, a call the page cannot read as a call", () => {
    const batch = (op: number) =>
      variant((m) => {
        m.initCode = "0x";
        m.nonce = "1";
        m.callData = { op: "call", function: "executeUserOp(address,uint256,bytes,uint8)", args: [MULTI_SEND, "0", bytesToHex(call("multiSend(bytes)", [packed([{ op, to: MODULE_SETUP, data: enableModules() }])])), "1"] };
      });
    expect(refusal(() => batch(1))).toBe("refused/delegatecall_target");
    // The batch literal is read, so the mark is not on it: the entry is a call the page cannot read, and needs the acknowledgement.
    const v = batch(0);
    expect(v.view.findings).toEqual([]);
    expect(unreadCalls(shownLines(readingOf(v.view)))).toBe(1);
  });
});

// ---- an account founded with three passkeys: one createSigner for each passkey after the first ----

const createSigner = (key: { x: string; y: string }, verifiers = 256n) => call("createSigner(uint256,uint256,uint176)", [BigInt(key.x), BigInt(key.y), verifiers]);
/** The saltNonce, read from the vector's initCode: factory (20) ‖ selector (4) ‖ singleton, offset (64) ‖ saltNonce (32). */
const THREE_SALT = BigInt(`0x${((JSON.parse(THREE.request) as Request).params.challenge.message.initCode as string).slice(2 + 2 * 88, 2 + 2 * 120)}`);
const threeEntries = (): Entry[] => [
  { op: 1, to: MODULE_SETUP, data: enableModules() },
  { op: 1, to: SHARED_SIGNER, data: configure(256n, THREE.keys[0]!.x, THREE.keys[0]!.y) },
  ...THREE.keys.slice(1).map((key) => ({ op: 0, to: SIGNER_FACTORY, data: createSigner(key) })),
];
const threeInitCode = (entries: Entry[] = threeEntries()) => initCode({ entries, owners: THREE.signers, salt: THREE_SALT });
const threeWith = (entries: Entry[]) => variant((m) => (m.initCode = threeInitCode(entries)), THREE);

describe("Vela's first transaction for an account founded with three passkeys", () => {
  const p = prepare(new TextEncoder().encode(THREE.request), THREE.rpId);

  test("accepted; the challenge is its expect", () => {
    expect(bytesToHex(p.challenge)).toBe(THREE.expect);
  });

  test("the initCode rebuilt from its parts is the vector's own", () => {
    expect((JSON.parse(THREE.request) as Request).params.challenge.message.initCode).toBe(threeInitCode());
  });

  test("0 opaque values; only the creation finding", () => {
    expect(p.view.opaque).toBe(0);
    expect(kinds(p.view)).toEqual(["creation"]);
  });

  test("setup's owners: the shared signer, then the signer Vela derives for each later key", () => {
    expect(readingOf(p.view).creation!.owners).toEqual([SHARED_SIGNER, ...THREE.signers]);
  });

  test("three keys read: the first configured on the shared signer, the others each made by the factory", () => {
    const actions = setupActions(p);
    expect(actions.map((a) => [a.head, a.danger])).toEqual([
      [{ kind: "known", name: "enableModules" }, false],
      [{ kind: "known", name: "configure" }, false],
      [{ kind: "known", name: "createSigner" }, false],
      [{ kind: "known", name: "createSigner" }, false],
    ]);
    const key = (a: Action) => a.rows.filter((row) => row.label === "keyX" || row.label === "keyY").map((row) => (row.cell as { hex: string }).hex);
    expect(actions.slice(1).map(key)).toEqual(THREE.keys.map((k) => [k.x, k.y]));
    for (const a of actions.slice(2)) {
      expect(a.rows).toEqual([
        a.rows[0]!,
        a.rows[1]!,
        { label: "verifiers", cell: { kind: "plain", text: "256" } },
        { label: "contract", cell: { kind: "hex", hex: SIGNER_FACTORY, opaque: false } },
      ]);
    }
  });

  test("the words in English and Simplified Chinese", () => {
    const en = words(stringsFor("en"), p);
    expect(en.filter((line) => line.endsWith("Add another passkey"))).toEqual(["  3. Add another passkey", "  4. Add another passkey"]);
    expect(en).toContain(`       Public key x: ${THREE.keys[2]!.x}`);
    expect(en.at(-1)).toBe("☐ I have checked the account creation and still want to sign.");
    const zh = words(stringsFor("zh-CN"), p);
    expect(zh.filter((line) => line.endsWith("再添加一个通行密钥")).length).toBe(2);
    if (process.env.SHOW_WORDS) console.log([...en, "", ...zh].join("\n"));
  });
});

describe("createSigner is read only as SPEC §5 says", () => {
  const [a, b, c, d] = threeEntries();

  test("at another address: not read, opaque", () => {
    const v = threeWith([a!, b!, { ...c!, to: CAROL }, d!]);
    expect(v.view.opaque).toBe(1);
    expect(kinds(v.view)).toEqual(["creation"]);
    expect(setupActions(v)[2]!.head).toEqual({ kind: "call" });
  });

  test("as a delegatecall: not read, opaque", () => {
    const v = threeWith([a!, b!, { ...c!, op: 1 }, d!]);
    expect(v.view.opaque).toBe(1);
    expect(kinds(v.view)).toEqual(["creation"]);
  });

  test("one trailing byte: not read, opaque", () => {
    expect(threeWith([a!, b!, c!, { ...d!, data: concatBytes([d!.data, Uint8Array.of(0)]) }]).view.opaque).toBe(1);
  });

  test("another verifier: read, shown, dangerous", () => {
    const v = threeWith([a!, b!, c!, { ...d!, data: createSigner(THREE.keys[2]!, BigInt(CAROL)) }]);
    expect(v.view.opaque).toBe(0);
    expect(dangerous(v.view)).toEqual(["createSigner(uint256,uint256,uint176)"]);
    const action = setupActions(v)[3]!;
    expect(action.danger).toBe(true);
    expect(action.rows.find((row) => row.label === "verifiers")!.cell).toEqual({ kind: "plain", text: BigInt(CAROL).toString() });
    expect(words(stringsFor("en"), v)[0]).toBe("⚠ 1 call changes who controls the account. Sign only if you meant to.");
  });

  test("outside an account creation: a call is opaque, a delegatecall refused", () => {
    const ordinary = (operation: string) =>
      variant((m) => {
        m.initCode = "0x";
        m.nonce = "1";
        m.callData = { op: "call", function: "executeUserOp(address,uint256,bytes,uint8)", args: [SIGNER_FACTORY, "0", bytesToHex(createSigner(THREE.keys[1]!)), operation] };
      }, THREE);
    const v = ordinary("0");
    expect(v.view.opaque).toBe(1);
    expect(v.view.findings).toEqual([]);
    expect(refusal(() => ordinary("1"))).toBe("refused/delegatecall_target");
  });
});
