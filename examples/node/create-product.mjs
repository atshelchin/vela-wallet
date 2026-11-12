// Default: validate and simulate, then print a reviewable transaction. --send is explicit.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { buildProduct, productAbi } from "./product.mjs";

const defaults = {
  local: "http://127.0.0.1:8789",
  sandbox: "https://sub3-api-testnet.atshelchin.workers.dev",
  production: "https://api.sub3.dev",
};
const sites = {
  local: "http://localhost:5173",
  sandbox: "https://sub3-testnet.atshelchin.workers.dev",
  production: "https://sub3.dev",
};
const loopback = (url) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
export async function prepareProduct(spec) {
  const built = buildProduct(spec);
  if (
    !Object.hasOwn(defaults, spec.environment) ||
    !Number.isSafeInteger(spec.chainId) ||
    spec.chainId < 1
  )
    throw Error("Set environment and chainId");
  if (
    (spec.environment === "production" && spec.chainId !== 5042) ||
    (spec.environment === "sandbox" && spec.chainId !== 5042002)
  )
    throw Error("Production uses Arc 5042; sandbox uses Arc Testnet 5042002");
  const api = spec.api ?? defaults[spec.environment];
  const url = new URL(api);
  if (
    url.origin !== api ||
    (url.protocol !== "https:" && !(url.protocol === "http:" && loopback(api)))
  )
    throw Error(
      "api must be an HTTPS origin, or HTTP loopback for local development",
    );
  const response = await fetch(api + "/v1/chains", {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw Error(`Could not load API networks (${response.status})`);
  const metadata = await response.json();
  if (metadata.environment !== spec.environment)
    throw Error("API environment does not match the product configuration");
  const chain = metadata.chains.find(
    (c) => c.chainId === `eip155:${spec.chainId}`,
  );
  if (!chain?.live || !chain.contract)
    throw Error("This network has no live checkout deployment");
  if (spec.mode === "membership" && !chain.memberships)
    throw Error(
      "Deploy the membership contract and enable memberships before creating this product",
    );
  if (built.credits.some((n) => n > 0n) && !chain.creditPacks)
    throw Error(
      "Deploy the credit-pack contract and enable creditPacks before creating this product",
    );
  const client = createPublicClient({
    transport: http(`${api}/v1/rpc/${spec.chainId}`),
  });
  const [owner] = await client.readContract({
    address: chain.contract,
    abi: productAbi,
    functionName: "getProduct",
    args: [built.productId],
  });
  if (!/^0x0{40}$/i.test(owner))
    throw Error(
      `Product already exists at ${built.productId}. It was not modified. Use a new salt only when creating a different product.`,
    );
  await client.call({
    account: spec.creator,
    to: chain.contract,
    data: built.data,
  });
  return {
    built,
    chain,
    api,
    client,
    transaction: {
      from: spec.creator,
      to: chain.contract,
      data: built.data,
      value: "0x0",
      chainId: `0x${spec.chainId.toString(16)}`,
    },
  };
}
export async function createProduct(
  spec,
  { send = false, env = process.env } = {},
) {
  const p = await prepareProduct(spec);
  const result = {
    environment: spec.environment,
    chainId: p.chain.chainId,
    contract: p.chain.contract,
    productId: p.built.productId,
    plans: p.built.plans.map((plan, i) => ({
      key: spec.plans[i].key,
      planId: plan.planId,
    })),
    function: p.built.functionName,
    simulated: true,
    broadcast: false,
    transaction: p.transaction,
  };
  if (!send) return result;
  const rpc =
    env.SUB3_RPC_URL ??
    (spec.environment === "local" ? "http://127.0.0.1:8547" : undefined);
  if (!rpc) throw Error("Sending needs SUB3_RPC_URL for the intended network");
  const rpcUrl = new URL(rpc);
  if (
    rpcUrl.protocol !== "https:" &&
    !(
      spec.environment === "local" &&
      rpcUrl.protocol === "http:" &&
      loopback(rpc)
    )
  )
    throw Error("Use a trusted HTTPS RPC outside local development");
  const reader = createPublicClient({ transport: http(rpc) });
  if ((await reader.getChainId()) !== spec.chainId)
    throw Error("Signing RPC is on another chain");
  let account;
  if (env.SUB3_PRIVATE_KEY) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(env.SUB3_PRIVATE_KEY))
      throw Error("SUB3_PRIVATE_KEY must be a 32-byte hex key in your protected environment");
    try { account = privateKeyToAccount(env.SUB3_PRIVATE_KEY); }
    catch { throw Error("Invalid SUB3_PRIVATE_KEY; check your protected environment"); }
    if (account.address.toLowerCase() !== spec.creator.toLowerCase())
      throw Error("Signing account does not match creator");
  } else {
    if (
      spec.environment !== "local" ||
      spec.chainId !== 31337 ||
      !loopback(rpc) ||
      !loopback(p.api)
    )
      throw Error(
        "Set SUB3_PRIVATE_KEY in your environment; never put it in the JSON config",
      );
    const accounts = await reader.request({ method: "eth_accounts" });
    account = accounts.find(
      (a) => a.toLowerCase() === spec.creator.toLowerCase(),
    );
    if (!account)
      throw Error("Creator is not an unlocked local development account");
  }
  const wallet = createWalletClient({ account, transport: http(rpc) });
  const hash = await wallet.writeContract({
    address: p.chain.contract,
    abi: productAbi,
    functionName: p.built.functionName,
    args: p.built.args,
    chain: null,
  });
  const receipt = await reader.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw Error(`Creation reverted: ${hash}`);
  const [owner] = await p.client.readContract({
    address: p.chain.contract,
    abi: productAbi,
    functionName: "getProduct",
    args: [p.built.productId],
  });
  if (owner.toLowerCase() !== spec.creator.toLowerCase())
    throw Error(
      "The API has not observed the new product yet; verify the transaction before retrying",
    );
  return {
    ...result,
    broadcast: true,
    txHash: hash,
    dashboard: new URL("/dashboard", env.SUB3_SITE ?? sites[spec.environment])
      .href,
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const args = process.argv.slice(2);
    if (!args[0] || args.some((a) => a.startsWith("--") && a !== "--send"))
      throw Error("Usage: node create-product.mjs product.json [--send]");
    const spec = JSON.parse(await readFile(args[0], "utf8"));
    console.log(
      JSON.stringify(
        await createProduct(spec, { send: args.includes("--send") }),
        null,
        2,
      ),
    );
  } catch (error) {
    console.error(error.shortMessage ?? error.message);
    process.exitCode = 1;
  }
}
