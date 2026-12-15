// What a requester does before it opens the signing page: builds a request and computes the
// challenge itself (SPEC §1–§3). Shared by the site's demo; the samples are those of the dev
// harness (dev/samples.ts), copied here so that nothing outside dev/ imports from it.

import { bytesToHex, evaluate, utf8Encode } from "../core/index.ts";

export type Method = "create" | "get";

export interface Built {
  method: Method;
  /** The request object; send JSON.stringify(request). */
  request: Record<string, unknown>;
  /** The challenge the requester computed itself (the request's `expect`). */
  expect: string;
}

/** 16 random bytes as 0x hex: a request id or a nonce. */
export function randomHex16(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return bytesToHex(random(16));
}

const CLAIMS = { requester: "SignThis demo" };

/**
 * A Safe 4337 operation on Base (chain 8453) that sends 25 USDC to 0x2222…2222: the recipe of
 * the conformance vector "vela/safeop-erc20-send".
 */
export function transferRecipe(): Record<string, unknown> {
  return {
    op: "eip712",
    domain: { chainId: 8453, verifyingContract: "0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226" },
    types: {
      SafeOp: [
        { name: "safe", type: "address" },
        { name: "nonce", type: "uint256" },
        { name: "initCode", type: "bytes" },
        { name: "callData", type: "bytes" },
        { name: "verificationGasLimit", type: "uint128" },
        { name: "callGasLimit", type: "uint128" },
        { name: "preVerificationGas", type: "uint256" },
        { name: "maxPriorityFeePerGas", type: "uint128" },
        { name: "maxFeePerGas", type: "uint128" },
        { name: "paymasterAndData", type: "bytes" },
        { name: "validAfter", type: "uint48" },
        { name: "validUntil", type: "uint48" },
        { name: "entryPoint", type: "address" },
      ],
    },
    primaryType: "SafeOp",
    message: {
      safe: "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe",
      nonce: "12",
      initCode: "0x",
      callData: {
        op: "call",
        function: "executeUserOp(address,uint256,bytes,uint8)",
        args: [
          "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
          "0",
          { op: "call", function: "transfer(address,uint256)", args: ["0x2222222222222222222222222222222222222222", "25000000"] },
          "0",
        ],
      },
      verificationGasLimit: "412195",
      callGasLimit: "96000",
      preVerificationGas: "61234",
      maxPriorityFeePerGas: "1000000",
      maxFeePerGas: "12000000",
      paymasterAndData: "0x",
      validAfter: "0",
      validUntil: "1800001800",
      entryPoint: "0x0000000071727de22e5e9d8baf0edac6f37da032",
    },
  };
}

function built(method: Method, id: string, rpId: string, params: Record<string, unknown>, claims: Record<string, string>): Built {
  // The requester computes the challenge itself, with the same evaluator the page runs.
  const expect = bytesToHex(evaluate(params.challenge));
  return { method, expect, request: { v: 1, id, method, rpId, params: { ...params, expect }, claims } };
}

/** `get`: sign the transfer. `credentials` names the passkeys that may answer; none: the person picks one. */
export function transferRequest(rpId: string, credentials: string[], id = randomHex16()): Built {
  const allow = credentials.length === 0 ? {} : { credentials: credentials.map((c) => ({ id: c })) };
  return built("get", id, rpId, { ...allow, challenge: transferRecipe() }, { ...CLAIMS, token: "USDC", amount: "25 USDC" });
}

/** `get`: a sign-in. A text challenge with a fresh nonce; no credential named. */
export function signinRequest(rpId: string, id = randomHex16(), nonce = randomHex16()): Built {
  return built("get", id, rpId, { challenge: { op: "text", text: `signthis-demo-signin-${nonce.slice(2)}` } }, CLAIMS);
}

/** `create`: a demo passkey bound to a text nonce, so nothing on the screen is opaque. */
export function createRequest(rpId: string, exclude: string[], id = randomHex16(), nonce = randomHex16()): Built {
  return built(
    "create",
    id,
    rpId,
    {
      name: "SignThis demo",
      // ES256 first; RS256 too, for authenticators that offer nothing else (the demo verifies ES256 only).
      algs: [-7, -257],
      ...(exclude.length === 0 ? {} : { exclude }),
      challenge: { op: "text", text: `signthis-demo-create-${nonce.slice(2)}` },
    },
    CLAIMS,
  );
}

/** The request the developers' section shows: a sign-in for signthis.dev with fixed values. */
export function exampleRequest(): string {
  const text = "example-signin-5c1f0e2a";
  const request = {
    v: 1,
    id: "0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60",
    method: "get",
    rpId: "signthis.dev",
    params: { challenge: { op: "text", text }, expect: bytesToHex(utf8Encode(text)) },
    claims: { requester: "Example Wallet" },
  };
  return JSON.stringify(request, null, 2);
}
