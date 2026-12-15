// DEV ONLY — not part of the signing page or dist/. Sample requests for the requester harness,
// built from the conformance vectors in vectors/.

import { bytesToHex, evaluate, hexToBytes, sha256, utf8Encode } from "../src/core/index.ts";
import policy from "../vectors/policy.json" with { type: "json" };
import recipes from "../vectors/recipes.json" with { type: "json" };

interface Vector {
  name: string;
  recipe: unknown;
  expect?: string;
}

/** What the harness expects back: a result, or an error with this code. */
export type Expected = "result" | "user_rejected" | "mismatch" | "refused" | "malformed" | "unsupported" | "wrong_rp";

export interface Sample {
  key: string;
  label: string;
  method: "create" | "get";
  expected: Expected;
  /** The request object; serialised with JSON.stringify when sent. */
  request: Record<string, unknown>;
  /** The challenge the requester computed itself (the request's `expect`). */
  expect: string;
}

function vector(name: string): Vector {
  const found = [...(recipes as Vector[]), ...(policy as Vector[])].find((v) => v.name === name);
  if (found === undefined) {
    throw new Error(`no vector named ${name}`);
  }
  return found;
}

export interface SampleOptions {
  rpId: string;
  /** Credential ids (hex) of passkeys this harness created, newest last. */
  credentials: string[];
  /** 16 random bytes for a request id or a nonce. */
  random16(): Uint8Array;
  /** The AirKeys nickname the one-credential sample names (default "alice"); `?nick=` in the harness. */
  airkeysNickname?: string;
}

/** Every sample, with fresh ids. */
export function samples(options: SampleOptions): Sample[] {
  const { rpId, credentials, random16 } = options;
  const id = () => bytesToHex(random16());
  const claims = { requester: "SignThis dev harness" };
  const allow = credentials.length === 0 ? {} : { credentials: credentials.map((c) => ({ id: c })) };

  const get = (key: string, label: string, name: string, expected: Expected = "result", extra: { claims?: object; credentials?: boolean } = {}): Sample => {
    const v = vector(name);
    const expect = v.expect ?? `0x${"00".repeat(32)}`;
    return {
      key,
      label,
      method: "get",
      expected,
      expect,
      request: {
        v: 1,
        id: id(),
        method: "get",
        rpId,
        params: { ...(extra.credentials === false ? {} : allow), challenge: v.recipe, expect },
        claims: extra.claims ?? claims,
      },
    };
  };

  const nonce = bytesToHex(random16());
  const createExpect = bytesToHex(sha256(hexToBytes(nonce)));
  const create: Sample = {
    key: "create",
    label: "create — a new passkey bound to a nonce (sha256)",
    method: "create",
    expected: "result",
    expect: createExpect,
    request: {
      v: 1,
      id: id(),
      method: "create",
      rpId,
      params: {
        name: "Dev Alice",
        algs: [-7, -257],
        ...(credentials.length === 0 ? {} : { exclude: credentials }),
        challenge: { op: "sha256", data: nonce },
        expect: createExpect,
      },
      claims: { requester: "SignThis dev harness", purpose: "First key of a new account" },
    },
  };

  const transfer = get("transfer", "get — Vela SafeOp: ERC-20 transfer", "vela/safeop-erc20-send", "result", {
    claims: { requester: "SignThis dev harness", token: "USDC", amount: "25 USDC" },
  });
  // The same transfer (25 USDC on Base), with claims that contradict it (SPEC §4.3).
  const claimsToken = get("claims-token", "get — transfer of 25 USDC whose claims say USDT (the page points out the difference)", "vela/safeop-erc20-send", "result", {
    claims: { requester: "SignThis dev harness", token: "USDT", amount: "25 USDT" },
  });
  const claimsAmount = get("claims-amount", "get — transfer of 25 USDC whose claims say 2.5 USDC (the page points out the difference)", "vela/safeop-erc20-send", "result", {
    claims: { requester: "SignThis dev harness", token: "USDC", amount: "2.5 USDC" },
  });
  const mismatch = get("mismatch", "get — transfer with a wrong expect (must answer mismatch)", "vela/safeop-erc20-send", "mismatch");
  const wrong = mismatch.expect.slice(0, -1) + (mismatch.expect.endsWith("0") ? "1" : "0");
  mismatch.expect = wrong;
  (mismatch.request.params as Record<string, unknown>).expect = wrong;

  const wrongRp = get("wrong-rp", "get — personal_sign for rpId example.com (must answer wrong_rp)", "vela/safemessage-personal-sign", "wrong_rp");
  wrongRp.request.rpId = "example.com";

  const malformed = get("malformed", "get — unknown field in the request (must answer malformed)", "vela/safemessage-personal-sign", "malformed");
  malformed.request.extra = true;

  return [
    create,
    transfer,
    claimsToken,
    claimsAmount,
    ...airkeysSamples(options),
    get("batch", "get — Vela SafeOp: batch (multiSend) with a fee leg", "vela/safeop-batch-multisend-with-fee-leg"),
    get("personal-sign", "get — personal_sign \"Hello\" (SafeMessage over eip191)", "vela/safemessage-personal-sign"),
    get("signin", "get — text sign-in, discoverable (no credentials)", "text/vela-signin", "result", { credentials: false }),
    get("dangerous", "get — SafeOp calling addOwnerWithThreshold (dangerous, needs acknowledgement)", "policy/three-ways/dangerous-addOwnerWithThreshold/call-steps"),
    get("typed", "get — typed data: an EIP-712 Permit inside a SafeMessage", "vela/safemessage-eth_signTypedData_v4-permit"),
    get("multisig-approval", "get — multisig approval: SafeMessage over another Safe's SafeTx", "vela/multisig-member-approval"),
    get("account-executes", "get — SafeOp: another account's execTransaction", "vela/safeop-multisig-execute"),
    get("undeployed", "get — SafeOp that also deploys the account (initCode)", "vela/safeop-undeployed-with-initcode"),
    get("registry", "get — registry member proof (keccak256 over abi; opaque values)", "vela/registry-member-proof"),
    get("typed-mail", "get — typed data: the EIP-712 Mail example (no wrapper)", "eip712/spec-mail-example"),
    get("refused", "get — delegatecall to an unlisted address (must answer refused)", "policy/refuse/delegatecall_target/random-address/safeop-executeUserOp", "refused"),
    ...accountSamples(options),
    mismatch,
    wrongRp,
    malformed,
  ];
}

// ---- account creation written as steps, and accounts that are not Safes (SPEC §5) ----

const A = {
  account: "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe",
  wxdai: "0xe91d153e0b41518a2ce8dd3d7944fa863463a97d",
  bob: "0x2222222222222222222222222222222222222222",
  carol: "0x3333333333333333333333333333333333333333",
  ep06: "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789",
  ep07: "0x0000000071727de22e5e9d8baf0edac6f37da032",
  multiSend141: "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526",
  proxyFactory141: "0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67",
  singleton141: "0x29fcb43b46531bca003ddc8fcb67ffe91900c762",
  safe4337Module: "0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226",
  safeModuleSetup: "0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47",
  webAuthnSharedSigner: "0x94a4f6affbd8975951142c3999aeab7ecee555c2",
  zero: "0x0000000000000000000000000000000000000000",
  usdc: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  usdt0Arbitrum: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9",
  unknownToken: "0x4444444444444444444444444444444444444444",
} as const;

const MAX_UINT256 = ((1n << 256n) - 1n).toString();

const keccak = (data: unknown) => ({ op: "keccak256", data });
const call = (fn: string, args: unknown[]) => ({ op: "call", function: fn, args });
const transferStep = (to: string, amount: string) => call("transfer(address,uint256)", [to, amount]);
const word = (hi: string, lo: string) => ({ op: "packed", items: [{ type: "uint128", value: hi }, { type: "uint128", value: lo }] });

/** EntryPoint v0.6 getUserOpHash, as vectors/generate-accounts.ts writes it. */
function userOpHash06(nonce: string, callData: unknown): unknown {
  const inner = keccak({
    op: "abi",
    items: [
      { type: "address", value: A.account, name: "sender" },
      { type: "uint256", value: nonce, name: "nonce" },
      { type: "bytes32", value: keccak("0x"), name: "initCode" },
      { type: "bytes32", value: keccak(callData), name: "callData" },
      { type: "uint256", value: "120000", name: "callGasLimit" },
      { type: "uint256", value: "400000", name: "verificationGasLimit" },
      { type: "uint256", value: "60000", name: "preVerificationGas" },
      { type: "uint256", value: "3000000000", name: "maxFeePerGas" },
      { type: "uint256", value: "1000000000", name: "maxPriorityFeePerGas" },
      { type: "bytes32", value: keccak("0x"), name: "paymasterAndData" },
    ],
  });
  return keccak({ op: "abi", items: [{ type: "bytes32", value: inner, name: "userOp" }, { type: "address", value: A.ep06, name: "entryPoint" }, { type: "uint256", value: "100", name: "chainId" }] });
}

/** EntryPoint v0.7 getUserOpHash. */
function userOpHash07(nonce: string, callData: unknown): unknown {
  const inner = keccak({
    op: "abi",
    items: [
      { type: "address", value: A.account, name: "sender" },
      { type: "uint256", value: nonce, name: "nonce" },
      { type: "bytes32", value: keccak("0x"), name: "initCode" },
      { type: "bytes32", value: keccak(callData), name: "callData" },
      { type: "bytes32", value: word("400000", "120000"), name: "accountGasLimits" },
      { type: "uint256", value: "60000", name: "preVerificationGas" },
      { type: "bytes32", value: word("1000000000", "3000000000"), name: "gasFees" },
      { type: "bytes32", value: keccak("0x"), name: "paymasterAndData" },
    ],
  });
  return keccak({ op: "abi", items: [{ type: "bytes32", value: inner, name: "userOp" }, { type: "address", value: A.ep07, name: "entryPoint" }, { type: "uint256", value: "100", name: "chainId" }] });
}

const kernelExecute = (mode: string, items: unknown[]) => call("execute(bytes32,bytes)", [mode, { op: "packed", items }]);

/**
 * The passkey Safe's initCode of vela/safeop-undeployed-with-initcode written as visible steps:
 * factory ‖ createProxyWithNonce(singleton, setup(…, multiSend(delegatecall SafeModuleSetup.enableModules,
 * delegatecall SafeWebAuthnSharedSigner.configure(x, y, verifiers)), …), saltNonce). Same bytes.
 */
const SAFE_INIT_CODE_STEPS = {
  op: "packed",
  items: [
    { type: "address", value: A.proxyFactory141, name: "factory" },
    {
      type: "bytes",
      value: call("createProxyWithNonce(address,bytes,uint256)", [
        A.singleton141,
        call("setup(address[],uint256,address,bytes,address,address,uint256,address)", [
          [A.webAuthnSharedSigner],
          "1",
          A.multiSend141,
          call("multiSend(bytes)", [
            {
              op: "packed",
              items: [
                { type: "uint8", value: "1" },
                { type: "address", value: A.safeModuleSetup },
                { type: "uint256", value: "0" },
                { type: "bytes", value: call("enableModules(address[])", [[A.safe4337Module]]), lengthPrefix: "uint256" },
                { type: "uint8", value: "1" },
                { type: "address", value: A.webAuthnSharedSigner },
                { type: "uint256", value: "0" },
                {
                  type: "bytes",
                  value: call("configure((uint256,uint256,uint176))", [
                    [
                      BigInt("0x6ff03b949241ce1dadd43519e6960e0a85b41a69a05c328103aa2bce1594ca16").toString(),
                      BigInt("0x3c4f753a55bf01dc53f6c0b0c7eee78b40c6ff7d25a96e2282b989cef71c144a").toString(),
                      "256",
                    ],
                  ]),
                  lengthPrefix: "uint256",
                },
              ],
            },
          ]),
          A.safe4337Module,
          A.zero,
          "0",
          A.zero,
        ]),
        "23905613134494692752338302627413364002819479736298408373498850896708164995900",
      ]),
    },
  ],
};

/** Samples whose recipes are written here (not taken from vectors/), with `expect` computed by the evaluator. */
function accountSamples(options: SampleOptions): Sample[] {
  const { rpId, credentials, random16 } = options;
  const allow = credentials.length === 0 ? {} : { credentials: credentials.map((c) => ({ id: c })) };
  const sample = (key: string, label: string, challenge: unknown, expected: Expected = "result", claims: object = { requester: "SignThis dev harness" }): Sample => {
    const expect = bytesToHex(evaluate(challenge));
    return {
      key,
      label,
      method: "get",
      expected,
      expect,
      request: { v: 1, id: bytesToHex(random16()), method: "get", rpId, params: { ...allow, challenge, expect }, claims },
    };
  };
  const undeployed = structuredClone(vector("vela/safeop-undeployed-with-initcode").recipe) as { message: Record<string, unknown> };
  undeployed.message.initCode = SAFE_INIT_CODE_STEPS;
  const ownerKey = (label: string) => bytesToHex(sha256(utf8Encode(label)));
  /** The Vela SafeOp of vela/safeop-erc20-send with another callData. */
  const safeOp = (callData: unknown, chainId?: number) => {
    const recipe = structuredClone(vector("vela/safeop-erc20-send").recipe) as { domain: Record<string, unknown>; message: Record<string, unknown> };
    recipe.message.callData = callData;
    if (chainId !== undefined) recipe.domain.chainId = chainId;
    return recipe;
  };
  const executeUserOp = (to: string, value: string, data: unknown, operation = "0") => call("executeUserOp(address,uint256,bytes,uint8)", [to, value, data, operation]);
  const entry = (to: string, value: string, data: unknown) => [
    { type: "uint8", value: "0" },
    { type: "address", value: to },
    { type: "uint256", value },
    { type: "bytes", value: data, lengthPrefix: "uint256" },
  ];
  const nonce = bytesToHex(random16());
  const textCreate = `signthis-demo-create-${nonce.slice(2)}`;
  return [
    {
      key: "create-text",
      label: "create — a new passkey bound to a text (as the site's demo does)",
      method: "create",
      expected: "result",
      expect: bytesToHex(utf8Encode(textCreate)),
      request: {
        v: 1,
        id: bytesToHex(random16()),
        method: "create",
        rpId,
        params: { name: "SignThis demo", algs: [-7, -257], challenge: { op: "text", text: textCreate }, expect: bytesToHex(utf8Encode(textCreate)) },
        claims: { requester: "SignThis demo" },
      },
    },
    sample("approve-max", "get — Vela SafeOp: approve the largest uint256 (unlimited)", safeOp(executeUserOp(A.usdc, "0", call("approve(address,uint256)", [A.carol, MAX_UINT256])))),
    sample("transfer-from", "get — Vela SafeOp: transferFrom (move tokens someone allowed)", safeOp(executeUserOp(A.usdc, "0", call("transferFrom(address,address,uint256)", [A.carol, A.bob, "12000000"])))),
    sample("values", "get — keccak256 of abi(address, uint256): values the page reads as nothing in particular", {
      op: "keccak256",
      data: { op: "abi", items: [{ type: "address", value: A.bob, name: "member" }, { type: "uint256", value: "42", name: "round" }] },
    }),
    sample("native-send", "get — Vela SafeOp: send 0.001 of the chain's coin (value, empty data)", safeOp(executeUserOp(A.bob, "1000000000000000", "0x"))),
    sample("unknown-token", "get — Vela SafeOp: transfer of a token the page does not know (base units, as before)", safeOp(executeUserOp(A.unknownToken, "0", transferStep(A.bob, "25000000")))),
    sample("token-arbitrum", "get — Vela SafeOp on Arbitrum: transfer of 12.5 USD₮0", safeOp(executeUserOp(A.usdt0Arbitrum, "0", transferStep(A.bob, "12500000")), 42161)),
    sample("claims-variant", "get — Vela SafeOp on Arbitrum: 12.5 USD₮0, claims say USDT (a variant: no difference)", safeOp(executeUserOp(A.usdt0Arbitrum, "0", transferStep(A.bob, "12500000")), 42161), "result", {
      requester: "SignThis dev harness",
      token: "USDT",
      amount: "12.50 USDT",
    }),
    sample("unknown-function", "get — Vela SafeOp: a function the page does not know, named by the requester (needs acknowledgement)", safeOp(executeUserOp(A.carol, "0", call("deposit(address,uint256)", [A.bob, "1000"])))),
    sample(
      "batch-three",
      "get — Vela SafeOp: a batch of three (approve, transfer, native send) through MultiSend",
      safeOp(
        executeUserOp(
          A.multiSend141,
          "0",
          call("multiSend(bytes)", [
            {
              op: "packed",
              items: [
                ...entry(A.usdc, "0", call("approve(address,uint256)", [A.carol, "50000000"])),
                ...entry(A.usdc, "0", transferStep(A.bob, "25000000")),
                ...entry(A.carol, "1000000000000000", "0x"),
              ],
            },
          ]),
          "1",
        ),
      ),
    ),
    sample("undeployed-steps", "get — SafeOp that creates the account, initCode written as steps (same challenge as undeployed)", undeployed),
    sample("coinbase-transfer", "get — Coinbase Smart Wallet userOp (v0.6): execute → ERC-20 transfer", userOpHash06("1", call("execute(address,uint256,bytes)", [A.wxdai, "0", transferStep(A.bob, "700000000000000000")]))),
    sample(
      "coinbase-batch",
      "get — Coinbase Smart Wallet userOp (v0.6): executeBatch of a transfer and a native send",
      userOpHash06("2", call("executeBatch((address,uint256,bytes)[])", [[[A.wxdai, "0", transferStep(A.bob, "100000000000000000")], [A.carol, "1000000000000000", "0x"]]])),
    ),
    sample(
      "coinbase-add-owner",
      "get — Coinbase Smart Wallet: add a passkey owner (dangerous, needs acknowledgement)",
      userOpHash06("155930327655066839810048", call("executeWithoutChainIdValidation(bytes[])", [[call("addOwnerPublicKey(bytes32,bytes32)", [ownerKey("x2"), ownerKey("y2")])]])),
    ),
    sample(
      "kernel-single",
      "get — Kernel v3.3 userOp (v0.7): ERC-7579 single call → ERC-20 transfer",
      userOpHash07("1", kernelExecute(`0x${"00".repeat(32)}`, [{ type: "address", value: A.wxdai, name: "target" }, { type: "uint256", value: "0", name: "value" }, { type: "bytes", value: transferStep(A.bob, "400000000000000000"), name: "callData" }])),
    ),
    sample(
      "kernel-delegatecall",
      "get — Kernel v3.3: ERC-7579 delegatecall to an unlisted address (must answer refused)",
      userOpHash07("3", kernelExecute(`0xff${"00".repeat(31)}`, [{ type: "address", value: A.carol, name: "target" }, { type: "bytes", value: call("takeOver(address)", [A.bob]), name: "callData" }])),
      "refused",
    ),
    sample("daimo", "get — Daimo-style challenge: packed (validUntil, userOpHash), 38 bytes", {
      op: "packed",
      items: [
        { type: "uint48", value: "1800001800", name: "validUntil" },
        { type: "bytes32", value: userOpHash07("1", call("executeBatch((address,uint256,bytes)[])", [[[A.wxdai, "0", transferStep(A.bob, "1000000")]]])), name: "userOpHash" },
      ],
    }),
  ];
}

/**
 * AirKeys nicknames the harness uses (AirKeys PROTOCOL §9.1: 1–32 of a–z, 0–9). "alice" is created by the
 * first create sample and named by the get sample; "alice2" is created by the sample whose
 * suggested name is not a nickname, and typed on the phone for the sign-in.
 */
export const AIRKEYS_NICKNAME = "alice";
export const AIRKEYS_NICKNAME_2 = "alice2";
/** A requester's suggested name that is not a nickname: the phone says it cannot be used as typed. */
export const UNUSABLE_SUGGESTION = "Dev Alice";

/** n = 7 (ES256) ‖ the first 16 bytes of SHA-256(nickname): the id AirKeys computes for it. */
export function airkeysCredentialId(nickname: string): string {
  return `0x0007${bytesToHex(sha256(utf8Encode(nickname))).slice(2, 34)}`;
}

/** AirKeys samples (CHANNELS.md §3.2): route.hints starts with "airkeys", so the page offers AirKeys first. */
export function airkeysSamples(options: SampleOptions): Sample[] {
  const { rpId, random16 } = options;
  const named = options.airkeysNickname ?? AIRKEYS_NICKNAME;
  const route = { hints: ["airkeys"] };
  const transfer = vector("vela/safeop-erc20-send");
  const signin = vector("text/vela-signin");
  const create = (key: string, label: string, name: string): Sample => {
    const nonce = bytesToHex(random16());
    const expect = bytesToHex(sha256(hexToBytes(nonce)));
    return {
      key,
      label,
      method: "create",
      expected: "result",
      expect,
      request: {
        v: 1,
        id: bytesToHex(random16()),
        method: "create",
        rpId,
        params: { name, algs: [-7], route, challenge: { op: "sha256", data: nonce }, expect },
        claims: { requester: "SignThis dev harness" },
      },
    };
  };
  return [
    create("airkeys-create", `AirKeys create — suggested name "${AIRKEYS_NICKNAME}" (type ${AIRKEYS_NICKNAME} twice on the phone)`, AIRKEYS_NICKNAME),
    create(
      "airkeys-create-name",
      `AirKeys create — suggested name "${UNUSABLE_SUGGESTION}", not a nickname (type ${AIRKEYS_NICKNAME_2} twice on the phone)`,
      UNUSABLE_SUGGESTION,
    ),
    {
      key: "airkeys-get-one",
      label: `AirKeys get — Vela SafeOp transfer, signed by the AirKeys passkey "${named}"`,
      method: "get",
      expected: "result",
      expect: transfer.expect!,
      request: {
        v: 1,
        id: bytesToHex(random16()),
        method: "get",
        rpId,
        params: { credentials: [{ id: airkeysCredentialId(named) }], route, challenge: transfer.recipe, expect: transfer.expect },
        claims: { requester: "SignThis dev harness", token: "USDC", amount: "25 USDC" },
      },
    },
    {
      key: "airkeys-get-any",
      label: `AirKeys get — text sign-in, no credential named (type ${AIRKEYS_NICKNAME_2} on the phone)`,
      method: "get",
      expected: "result",
      expect: signin.expect!,
      request: {
        v: 1,
        id: bytesToHex(random16()),
        method: "get",
        rpId,
        params: { route, challenge: signin.recipe, expect: signin.expect },
        claims: { requester: "SignThis dev harness" },
      },
    },
  ];
}
