# SignThis 示例 v1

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

### 2. Safe 4337 账户经 Vela Relay 发送 1,000 USDC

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
      "args": [ "0xMultiSend…", "0",
        { "op": "call", "function": "multiSend(bytes)", "args": [
          { "op": "packed", "items": [
            { "type": "uint8", "value": "0" }, { "type": "address", "value": "0xUSDC…" },
            { "type": "uint256", "value": "0" },
            { "type": "bytes", "lengthPrefix": "uint256", "value":
              { "op": "call", "function": "transfer(address,uint256)",
                "args": [ "0xRecipient…", "1000000000" ] } },
            { "type": "uint8", "value": "0" }, { "type": "address", "value": "0xUSDC…" },
            { "type": "uint256", "value": "0" },
            { "type": "bytes", "lengthPrefix": "uint256", "value":
              { "op": "call", "function": "transfer(address,uint256)",
                "args": [ "0xRelayRecipient…", "1200000" ] } } ] } ] },
        "1" ] },
    "maxPriorityFeePerGas": "0", "maxFeePerGas": "0",
    "validAfter": "0", "validUntil": "1800001800", "entryPoint": "0xEntryPoint…" } }
```

这是 Vela 账户经 Vela Relay 发送时的形式（VELA-RELAY-API-001 §4.1）：`callData` 一律是 `executeUserOp(MultiSend, 0, multiSend(…), 1)`，即对 MultiSend 1.4.1 的 DELEGATECALL，其中每一条都是普通 CALL，哪怕只有一笔转账；最后一条向 relay 支付手续费（这里是付给 relay 收款地址的 1.2 USDC），两项 EntryPoint 费用都为 0。每一条为 `operation(1) ‖ to(20) ‖ value(32) ‖ length(32) ‖ data`，由带 `lengthPrefix` 的 `packed` 写出。若请求方的 bundler 通过 EntryPoint 收费，也可以签单笔调用 `executeUserOp(0xUSDC…, 0, transfer(…), 0)`；Vela Relay 拒绝这种形式。无论哪种，页面都会读出批处理的每一条（SPEC §5）。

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

## 同一个请求，走每一条通道

[CHANNELS.zh.md](CHANNELS.zh.md) 的各条通道运送同样的字节。请求是开发者页面上的示例，一次 `signthis.dev` 的登录，326 字节的 JSON，换行也算在内；每个字节都有分量，因为 `requestHash` 是这些字节的 SHA-256：

```json
{
  "v": 1,
  "id": "0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60",
  "method": "get",
  "rpId": "signthis.dev",
  "params": {
    "challenge": {
      "op": "text",
      "text": "example-signin-5c1f0e2a"
    },
    "expect": "0x6578616d706c652d7369676e696e2d3563316630653261"
  },
  "claims": {
    "requester": "Example Wallet"
  }
}
```

答复是使用者拒绝了，出自一个版本号这里写成全零的页面（真实页面写的是它的 `H`）：

```json
{"v":1,"id":"0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60","requestHash":"0xf5af68c4167e3a55f3b00da0f1bdc55110e52d84917fd70d60ca3f9926aabc69","signer":{"version":"0x0000000000000000000000000000000000000000000000000000000000000000","rpId":"signthis.dev"},"error":{"code":"user_rejected","reason":"declined"}}
```

在每条通道上，请求方接受它，都是因为它的 `id` 正在等待，`requestHash` 是它发出的那些字节的哈希。`vectors/channels.json` 逐字节收录了这一切。

### URL

```
<签名页>#r=ewogICJ2IjogMSwKICAiaWQiOiAiMHg1YzFm…ICB9Cn0&a=example
```

答复以 `signthis-example://sign-result?r=<base64url(答复)>` 返回。

### postMessage

```js
{ signthis: "ready", v: 1 }                                   // 签名页 → 打开者
{ signthis: "request", request: "{\n  \"v\": 1,\n  …\n}" }    // 打开者 → 签名页：这 326 字节，作为字符串
{ signthis: "response", response: "{\"v\":1,\"id\":…}" }      // 签名页 → 打开者
```

### 摄像头

手机显示一个 Lumen Code，文件名为 `signthis-request.json`，内容是这 326 字节。页面拍下它，显示请求；使用者作出决定后，页面显示一个文件名为 `signthis-answer.json`、内容为答复的 Lumen Code。手机拍下它。

### 粘贴

请求方交给使用者这段文字：

```
-----BEGIN SIGNTHIS REQUEST-----
ewogICJ2IjogMSwKICAiaWQiOiAiMHg1YzFmMGUyYTliN2Q0YzNlOGY2YTFiMmMz
ZDRlNWY2MCIsCiAgIm1ldGhvZCI6ICJnZXQiLAogICJycElkIjogInNpZ250aGlz
LmRldiIsCiAgInBhcmFtcyI6IHsKICAgICJjaGFsbGVuZ2UiOiB7CiAgICAgICJv
cCI6ICJ0ZXh0IiwKICAgICAgInRleHQiOiAiZXhhbXBsZS1zaWduaW4tNWMxZjBl
MmEiCiAgICB9LAogICAgImV4cGVjdCI6ICIweDY1Nzg2MTZkNzA2YzY1MmQ3MzY5
Njc2ZTY5NmUyZDM1NjMzMTY2MzA2NTMyNjEiCiAgfSwKICAiY2xhaW1zIjogewog
ICAgInJlcXVlc3RlciI6ICJFeGFtcGxlIFdhbGxldCIKICB9Cn0
-----END SIGNTHIS REQUEST-----
```

再收回这一段：

```
-----BEGIN SIGNTHIS ANSWER-----
eyJ2IjoxLCJpZCI6IjB4NWMxZjBlMmE5YjdkNGMzZThmNmExYjJjM2Q0ZTVmNjAi
LCJyZXF1ZXN0SGFzaCI6IjB4ZjVhZjY4YzQxNjdlM2E1NWYzYjAwZGEwZjFiZGM1
NTExMGU1MmQ4NDkxN2ZkNzBkNjBjYTNmOTkyNmFhYmM2OSIsInNpZ25lciI6eyJ2
ZXJzaW9uIjoiMHgwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAw
MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIiwicnBJZCI6InNpZ250aGlzLmRl
diJ9LCJlcnJvciI6eyJjb2RlIjoidXNlcl9yZWplY3RlZCIsInJlYXNvbiI6ImRl
Y2xpbmVkIn19
-----END SIGNTHIS ANSWER-----
```

### 本地消息

一个标签为 `example` 的桌面 App 安装了宿主 `dev.signthis.example`，并打开 `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html#ch=native&a=example`。连接上的每条消息是 4 字节的长度（在 Chrome 运行的所有电脑上都是小端序），然后是它的 JSON：

| 发送方 | 长度 | 消息 |
| --- | --- | --- |
| 签名页 | `7f 00 00 00` (127) | `{"signthis":"ready","v":1,"version":"0x0000…0000","rpId":"signthis.dev"}` |
| 宿主 | `9c 01 00 00` (412) | `{"signthis":"request","request":"{\n  \"v\": 1,\n  …\n}"}` |
| 签名页 | `6c 01 00 00` (364) | `{"signthis":"response","response":"{\"v\":1,\"id\":…}"}` |
| 宿主 | `12 00 00 00` (18) | `{"signthis":"bye"}` |

宿主只在收到 `ready` 之后、并核对过 `version` 和 `rpId` 是它的 App 接受的之后，才发出请求。
