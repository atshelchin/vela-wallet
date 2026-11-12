// Pure contract-call builder, shared by the headless provisioning command and its tests.
import {
  encodeAbiParameters,
  encodeFunctionData,
  isAddress,
  keccak256,
  parseAbi,
  parseUnits,
  stringToHex,
} from "viem";
export const productAbi = parseAbi([
  "struct PlanInput { bytes32 planId; uint96 price; uint32 period; string name; }",
  "function createProduct(bytes32 salt,address payTo,string name,PlanInput[] plans) returns(bytes32)",
  "function createProductWithCredits(bytes32 salt,address payTo,string name,PlanInput[] plans,uint96[] credits) returns(bytes32)",
  "function createMembershipProduct(bytes32 salt,address payTo,string name,PlanInput[] plans,uint96[] credits,uint32[] tiers) returns(bytes32)",
  "function productIdOf(address creator,bytes32 salt) pure returns(bytes32)",
  "function getProduct(bytes32 productId) view returns(address owner,address pendingOwner,address payTo,string name,address creator,bytes32 salt)",
]);
const fail = (message) => {
  throw new Error(message);
};
const hash = (value) =>
  /^0x[0-9a-fA-F]{64}$/.test(value)
    ? value.toLowerCase()
    : keccak256(stringToHex(value));
const name = (value, label) =>
  typeof value === "string" &&
  value.trim() &&
  new TextEncoder().encode(value.trim()).length <= 64
    ? value.trim()
    : fail(`${label} must be 1–64 bytes`);
export function buildProduct(spec) {
  if (!spec || typeof spec !== "object") fail("Expected a product object");
  if (!isAddress(spec.creator ?? "") || /^0x0{40}$/i.test(spec.creator))
    fail("Set creator to the wallet that will send the transaction");
  if (!isAddress(spec.payout ?? "") || /^0x0{40}$/i.test(spec.payout))
    fail("Set a nonzero payout address");
  if (
    typeof spec.salt !== "string" ||
    !spec.salt.trim() ||
    spec.salt.length > 256
  )
    fail("Set a stable salt, e.g. my-app-v1");
  if (!["membership", "independent"].includes(spec.mode))
    fail("mode must be membership or independent");
  if (
    !Array.isArray(spec.plans) ||
    !spec.plans.length ||
    spec.plans.length > 32
  )
    fail("Provide 1–32 plans");
  const credits = [],
    tiers = [];
  const plans = spec.plans.map((p, i) => {
    if (!p || !["subscription", "credits", "lifetime"].includes(p.type))
      fail(`Plan ${i + 1}: unknown type`);
    if (typeof p.key !== "string" || !/^[!-~]{1,64}$/.test(p.key))
      fail(`Plan ${i + 1}: key must be 1–64 ASCII characters without spaces`);
    if (typeof p.price !== "string" || !/^\d+(\.\d{1,6})?$/.test(p.price))
      fail(`${p.key}: price must be a decimal string with up to 6 decimals`);
    const price = parseUnits(p.price, 6);
    if (price < 100_000n || price >= 2n ** 96n)
      fail(`${p.key}: price must be at least 0.10 USDC and fit uint96`);
    let amount = 0n;
    if (p.type === "credits") {
      if (typeof p.credits !== "string" || !/^\d{1,29}$/.test(p.credits))
        fail(`${p.key}: credits must be an integer string`);
      amount = BigInt(p.credits);
      if (amount <= 0n || amount >= 2n ** 96n)
        fail(`${p.key}: credits must be positive and fit uint96`);
    }
    const period = p.type === "subscription" ? p.period : 0;
    if (
      !Number.isInteger(period) ||
      period < 0 ||
      period > 4294967295 ||
      (p.type === "subscription" && period === 0)
    )
      fail(`${p.key}: period must be a positive uint32 number of seconds`);
    const tier =
      p.type === "subscription" && spec.mode === "membership" ? p.level : 0;
    if (
      !Number.isInteger(tier) ||
      tier < 0 ||
      tier > 4294967295 ||
      (p.type === "subscription" && spec.mode === "membership" && tier === 0)
    )
      fail(`${p.key}: level must be a positive uint32 integer`);
    if (spec.mode === "membership" && p.type === "lifetime")
      fail("Lifetime access needs an independent product");
    credits.push(amount);
    tiers.push(tier);
    return {
      planId: hash(p.key),
      price,
      period,
      name: name(p.name, `${p.key} name`),
    };
  });
  if (new Set(plans.map((p) => p.planId)).size !== plans.length)
    fail("Plan keys must produce unique IDs");
  const salt = hash(spec.salt),
    productName = name(spec.name, "Product name");
  const functionName =
    spec.mode === "membership"
      ? "createMembershipProduct"
      : credits.some((n) => n > 0n)
        ? "createProductWithCredits"
        : "createProduct";
  const args = [
    salt,
    spec.payout,
    productName,
    plans,
    ...(functionName === "createProduct" ? [] : [credits]),
    ...(functionName === "createMembershipProduct" ? [tiers] : []),
  ];
  const productId = keccak256(
    encodeAbiParameters(
      [{ type: "address" }, { type: "bytes32" }],
      [spec.creator, salt],
    ),
  );
  return {
    productId,
    salt,
    creator: spec.creator,
    payout: spec.payout,
    name: productName,
    plans,
    credits,
    tiers,
    functionName,
    args,
    data: encodeFunctionData({ abi: productAbi, functionName, args }),
  };
}
