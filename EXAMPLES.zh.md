# SignThis 示例 v1（草案）

> 本文是 [EXAMPLES.md](EXAMPLES.md) 的中文译本。两者不一致时以英文版为准。

真实操作的配方。协议见 [SPEC.zh.md](SPEC.zh.md)。

## 对 Vela 钱包的覆盖

Vela 网页钱包的每一种 passkey 操作都能映射到本协议。从「交易」往下的各行，已在 `vectors/recipes.json` 里用 Vela 自己的代码核对过。

| Vela 的操作 | 请求 |
| --- | --- |
| 创建钥匙（第一把或追加） | `create`，带 `exclude`；挑战码是一个 `text` nonce，这样屏幕上没有不透明的值 |
| 登录 | 不带 `credentials` 的 `get`；`text`（`vela-signin-…`） |
| 找回证明与验证证明 | `get`，指名登录时的那把凭据；`text`（`vela-recover-…`、`vela-verify-…`） |
| 交易：dApp 调用、批量、钱包自己的发送、注册表备份、多签执行 | `get`：`SafeOp` 的 `eip712`（示例 2） |
| `personal_sign`、SIWE | `get`：`SafeMessage` 包 `eip191`（示例 1） |
| `eth_signTypedData_v3` / `_v4`、Permit、Permit2 | `get`：`SafeMessage` 包 `eip712` |
| `eth_signTypedData_v1` | 同 `_v4`：Vela 把 v1 请求当作 EIP-712 文档来读 |
| 多签成员的批准 | `get`：`SafeMessage` 包 `SafeTx` 的原像（示例 3） |
| 钥匙注册表的成员证明 | `get`：对 `abi` 的 `keccak256`（示例 4） |
| 多签创建与「再次分享」的所有者证明 | `get`：对 `packed` 的 `keccak256`。多签地址是请求方算好的字面量 |
| 「任意一把创始钥匙」签名 | `credentials` 带多项 |
| `eth_sign` | 没有可读的形式。原始哈希只能作为 `SafeMessage` 里的 `bytes32` 字面量出现，签名页会把它标为不透明。钱包应当拒绝它，Vela 就是这样做的 |

由多次仪式组成的流程（创建后做成员证明；登录、找回、再做成员证明）就是按顺序发出的多个请求。没有任何操作需要对同一个挑战码签两次。

## 完整示例

只列出 `params.challenge`；省略了 `params.expect`。值做了缩写。

### 1. Safe 账户签一条消息

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xAccount…" },
  "types": { "SafeMessage": [ { "name": "message", "type": "bytes" } ] },
  "primaryType": "SafeMessage",
  "message": {
    "message": { "op": "abi", "items": [
      { "type": "bytes32", "value": { "op": "eip191", "message": "0x48656c6c6f" } } ] } } }
```

### 2. Safe 4337 账户发送 1,000 USDC

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xModule…" },
  "types": { "SafeOp": [
    { "name": "safe", "type": "address" }, { "name": "nonce", "type": "uint256" },
    { "name": "initCode", "type": "bytes" }, { "name": "callData", "type": "bytes" },
    "… 该模块版本的其余字段 …" ] },
  "primaryType": "SafeOp",
  "message": {
    "safe": "0xAccount…", "nonce": "7", "initCode": "0x",
    "callData": { "op": "call",
      "function": "executeUserOp(address,uint256,bytes,uint8)",
      "args": [ "0xUSDC…", "0",
        { "op": "call", "function": "transfer(address,uint256)",
          "args": [ "0xRecipient…", "1000000000" ] },
        "0" ] },
    "validAfter": "0", "validUntil": "1800001800", "entryPoint": "0xEntryPoint…" } }
```

模块地址、EntryPoint 地址、`SafeOp` 的字段列表全部来自请求。换一个模块版本，变的是这几行，页面一个字都不用动。

### 3. 成员账户批准一笔多签交易

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xMemberAccount…" },
  "types": { "SafeMessage": [ { "name": "message", "type": "bytes" } ] },
  "primaryType": "SafeMessage",
  "message": {
    "message": { "op": "eip712", "output": "preimage",
      "domain": { "chainId": 1, "verifyingContract": "0xMultisig…" },
      "types": { "SafeTx": [ "… SafeTx 的十个字段 …" ] },
      "primaryType": "SafeTx",
      "message": { "to": "0x…", "value": "0", "data": { "op": "call", "…": "…" }, "operation": "0", "…": "…" } } } }
```

### 4. 注册表证明

```json
{ "op": "keccak256", "data": { "op": "abi", "items": [
    { "name": "chainId", "type": "uint256", "value": "1" },
    { "name": "registry", "type": "address", "value": "0x…" },
    { "name": "rpId", "type": "string", "value": "example.com" },
    { "name": "publicKey", "type": "bytes", "value": "0x…" },
    { "name": "binding", "type": "bytes32", "value": { "op": "keccak256", "data": { "op": "abi", "items": [
        { "name": "groupPublicKey", "type": "bytes", "value": "0x…" },
        { "name": "attestation", "type": "bytes", "value": "0x…" } ] } } } ] } }
```

这里没有任何 EIP-712，所以每个名字都标为「请求方的说法」；每个值都显示出来，被哈希的就是它们。
