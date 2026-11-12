import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decodeFunctionData } from "viem";
import { buildProduct, productAbi } from "../product.mjs";
const template = JSON.parse(
  await readFile(new URL("../product.local.json", import.meta.url), "utf8"),
);
test("agent configuration encodes recurring tiers and independent credits precisely", () => {
  const built = buildProduct(template);
  const decoded = decodeFunctionData({ abi: productAbi, data: built.data });
  assert.equal(decoded.functionName, "createMembershipProduct");
  assert.deepEqual(decoded.args[4], [0n, 0n, 200n]);
  assert.deepEqual(decoded.args[5], [1, 2, 0]);
  assert.equal(
    built.productId,
    buildProduct(structuredClone(template)).productId,
  );
  assert.notEqual(
    built.productId,
    buildProduct({ ...template, creator: `0x${"11".repeat(20)}` }).productId,
  );
});
test("bad definitions fail before any transaction is prepared", () => {
  const bad = structuredClone(template);
  bad.plans[2].credits = "1.5";
  assert.throws(() => buildProduct(bad), /integer string/);
  const duplicate = structuredClone(template);
  duplicate.plans[1].key = duplicate.plans[0].key;
  assert.throws(() => buildProduct(duplicate), /unique/);
  const life = structuredClone(template);
  life.plans[0].type = "lifetime";
  assert.throws(() => buildProduct(life), /independent product/);
});
test("lifetime and packs use independent constructors without accidental membership", () => {
  const spec = {
    ...template,
    mode: "independent",
    plans: [
      { key: "lifetime", name: "Lifetime", type: "lifetime", price: "10" },
    ],
  };
  assert.equal(buildProduct(spec).functionName, "createProduct");
  spec.plans.push(template.plans[2]);
  assert.equal(buildProduct(spec).functionName, "createProductWithCredits");
});
