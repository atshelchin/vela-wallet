# SignThis 协议 v1（草案）

> 本文是 [SPEC.md](SPEC.md) 的中文译本。两者不一致时以英文版为准。

SignThis 是一个签名页，面向以 passkey 为签名人的以太坊智能合约账户。

一次 passkey 仪式 —— 创建 passkey 或用它签名 —— 里，调用者能控制的值只有一个：**挑战码（challenge）**。整个协议就是关于它的一条规则：

> **请求说明挑战码由什么组成。签名页显示每一个组成部分，自己组装出挑战码，并且只签它。**

屏幕上的每样东西，要么是**事实**，要么是**声明**：

- **事实** —— 它进入挑战码，或者是签名页从进入挑战码的东西推出来的。
- **声明** —— 请求方这么说，签名页无法核实。声明永远不会被签。

签名页不认识任何账户、任何合约、任何签名算法。它们都随请求到来。

其他文档：[CHANNELS.zh.md](CHANNELS.zh.md)（请求怎样传递）、[DEPLOY.zh.md](DEPLOY.zh.md)（发布、完整性、rpId、威胁）、[EXAMPLES.zh.md](EXAMPLES.zh.md)、[AIRKEYS.zh.md](AIRKEYS.zh.md)（把冷签名器当作安全密钥使用）。

状态：草案。「必须」「应当」「可以」按 RFC 2119 理解。

## 1. 请求

```json
{ "v": 1, "id": "0x…", "method": "get", "rpId": "example.com", "params": { }, "claims": { } }
```

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `v` | 是 | `1` |
| `id` | 是 | 16 个随机字节，每个请求重新生成 |
| `method` | 是 | `create` 或 `get` |
| `rpId` | 否 | 请求方期望的 rpId；不一致时答复 `wrong_rp` |
| `params` | 是 | 第 2、3 节 |
| `claims` | 否 | 请求方的自由陈述，最多 32 个键，例如 `{"requester": "Example Wallet"}`。作为声明显示；不是字符串的值显示为紧凑 JSON |

格式：

- UTF-8 JSON，不超过 256 KiB。
- 字节和地址是小写 `0x` 十六进制。整数是十进制字符串，`v`、`chainId` 和 COSE 算法编号除外。
- **出现未知字段或重复的键，请求即为 `malformed`。** `v` 最先读取：版本不同一律是 `unsupported`，不管请求里还有什么。
- `requestHash` = 收到的请求字节原样的 SHA-256。

## 2. `create` —— 创建新的 passkey

```json
"params": { "name": "Alice", "algs": [-7], "exclude": ["0x…"], "route": { },
            "challenge": { "op": "sha256", … }, "expect": "0x…" }
```

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `name` | 是 | 显示在系统 passkey 列表里的名字，1–64 字节，不含 NUL 字符 |
| `challenge` | 是 | 一份**配方**：挑战码由什么组成（3.1） |
| `expect` | 是 | 请求方自己算出的挑战码 |
| `algs` | 否 | 按偏好排序的 COSE 算法编号，最多 16 个，每个是 32 位整数。默认 `[-7]`（P-256）。原样交给浏览器 |
| `exclude` | 否 | 不得被替换的已有凭据 id，最多 64 个。凭据 id 长 1–1023 字节 |
| `route` | 否 | 先去哪里找；使用者可以另选：`{"hints": ["client-device" \| "hybrid" \| "security-key" \| "airkeys"], "attachment": "platform" \| "cross-platform"}` |

挑战码的组装、与 `expect` 的比对、显示和确认，都和 `get` 完全一样（第 3 节）。把新 passkey 绑定到什么 —— 一个 nonce、一个账户、一条注册表记录 —— 由请求方决定，签名页把它显示出来。

`create` 的挑战码以 `webauthn.create` 类型被记录，只有认证器做证明时才由证明密钥签名。它永远不是断言，所以授权不了任何交易。

签名页必须要求可发现凭据和用户验证，必须请求 `attestation: "direct"` 和 `credProps`，必须把 `user.id` 设为 `UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4)`（超过 64 字节时用 16 个随机字节）。

## 3. `get` —— 用已有的 passkey 签名

对 passkey 的每一次使用都是一次 `get`：交易、消息、证明、登录。

```json
"params": {
  "credentials": [ { "id": "0x…", "transports": ["internal"] } ],
  "route": { },
  "challenge": { "op": "eip712", … },
  "expect": "0x…"
}
```

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `challenge` | 是 | 一份**配方**：挑战码由什么组成（3.1） |
| `expect` | 是 | 请求方自己算出的挑战码 |
| `credentials` | 否 | 可以应答的 passkey，最多 16 把。不给时由人自己选一把（登录） |
| `route` | 否 | 同第 2 节，不含 `attachment` |

两个方法里，签名页都只做这几步：

1. **组装**：对配方求值，得到挑战码。
2. **比对**：与 `expect` 比较。不同就答复 `mismatch` 并停止。对一个请求方不认的挑战码签名是徒劳的。
3. **显示**：配方里的每一个值，各自标明是事实还是声明（第 4 节）。
4. **等待**：一次人的确认。
5. **签名**：签它自己组装出的挑战码。

`expect` 只用于比对，永远不会被签。

### 3.1 配方

配方是一棵树。叶子是值，节点是步骤。值有一个 Solidity ABI 类型，写成十六进制（`address`、`bytes`、`bytesN`）、十进制字符串（`uintN`、`intN`）、布尔值、字符串或数组（数组和元组）。

| `op` | 字段 | 结果 |
| --- | --- | --- |
| `eip712` | `domain`、`types`、`primaryType`、`message`、`output` | EIP-712 哈希。`output: "preimage"` 返回最后一次哈希之前的 66 个字节 |
| `eip191` | `message` | `personal_sign` 的哈希 |
| `call` | `function`、`args`、`names` | calldata：`selector ‖ abi.encode(args)` |
| `abi` | `items` | `abi.encode` |
| `packed` | `items` | `abi.encodePacked` |
| `keccak256` | `data` | Keccak-256 |
| `sha256` | `data` | SHA-256 |
| `text` | `text` | 文本本身，按 UTF-8 |

- 步骤可以放在 `bytes` 值的位置；结果恰好 N 字节时可以放在 `bytesN` 值的位置；结果恰好 32 字节时可以放在 `uint256` 值的位置。
- 一项是 `{ "type", "value", "name" }`，`name` 可选。`packed` 里类型为 `bytes` 的项可以加 `"lengthPrefix": "uint256"`。
- 最顶层的步骤必须是 `eip712`（不带 `output`，或 `output` 为 `"hash"`）、`eip191`、`keccak256`、`sha256` 或 `text`。
- `text` 用于不是哈希的挑战码，例如登录用的 nonce。它只能出现在最顶层，长度为 1 到 1024 字节，并且**绝不能是 32 字节**：长度等于哈希的挑战码，必须由看得见的各部分算出。
- 整数是十进制字符串，不带正号，不带前导零（`intN` 的负数带 `-`）。JSON 数字不是整数值。
- 步骤最多 32 层（最顶层的步骤是第 1 层），总共最多 4096 个步骤；类型内部和值内部的嵌套也最多 32 层。

没有变量，没有循环，没有条件。这八个步骤就是全部语言。

一个 Safe 账户签消息「Hello」：

```json
{ "op": "eip712",
  "domain": { "chainId": 1, "verifyingContract": "0xAccount…" },
  "types": { "SafeMessage": [ { "name": "message", "type": "bytes" } ] },
  "primaryType": "SafeMessage",
  "message": { "message": { "op": "abi", "items": [
    { "type": "bytes32", "value": { "op": "eip191", "message": "0x48656c6c6f" } } ] } } }
```

账户地址和 `SafeMessage` 类型都来自请求。新的模块、新的 EntryPoint、新的账户实现，改的是请求，永远不是签名页。

### 3.2 签名页为什么不需要认识验证方

哪个挑战码有效，由验证签名的合约决定。签名页不认识那个合约，也不需要认识：

- **请求方知道**，因为它要用这个签名，就必须算出同一个挑战码。
- **配方写错是无害的。** 签名在链上验不过，什么也授权不了。
- **配方写对就是如实的。** 屏幕上的值就是账户将要照办的值。

## 4. 签名页显示什么

1. **配方里的每一个值**，连同类型。很长的值可以折叠，但必须能展开，并且页面写明折叠了多少个。
2. **每个名字连同它的来源：**

   | 来源 | 类别 | 例子 | 为什么 |
   | --- | --- | --- | --- |
   | 被签 | 事实 | EIP-712 的类型名、字段名、域 | 被哈希进了挑战码。改了名字，得到的签名会被合约拒绝 |
   | 页面 | 事实 | 页面认得的形状：「ERC-20 转账：代币 0x… → 0x…，数量 1000000000」。符号和小数位不在被签内容里，属于声明 | 页面用这些值自己算出来的 |
   | 请求方 | 声明 | `name`、`names`、`claims`、页面不认得的 `function` 名 | 无法核实 |

3. **不透明的值，标出并计数。** 超过 4 字节的 `bytes` 字面量，或 `bytes32` 字面量，可能藏着内容。页面把它标为「不透明」，并在确认按钮旁显示个数。 页面读得懂的字面量不算不透明：它认得的 calldata（第 5 节，以及 ERC-20 的 `transfer`、`approve`、`transferFrom`）解码后显示；`eip191` 的消息若是可打印的 UTF-8，则作为文本显示。
4. **看不见的字符**显示为码位，如 `[U+202E]`。 `text` 挑战码作为文本完整显示。
5. **谁在请求、答复去哪里** —— 浏览器核实过的是事实，否则是声明。

页面**按结构**认形状（EIP-712 类型、函数 selector），绝不按地址。页面认得的函数名是事实；其他函数名都是声明，因为 selector 只是名字哈希的前 4 个字节。它不认得的形状照样完整显示，其中的名字是声明。人话描述是加在完整显示之上的，绝不替代它。

**首屏**放的是实质内容和两个按钮。页面会穿过它认得的包装（`SafeMessage`、`SafeOp`、`SafeTx`），显示里面的东西：每一笔调用用大白话写出，消息显示为文本，类型化数据显示全部字段。对 `SafeOp`，页面再加上两条自己算出的事实：网络手续费的上限，以及签名何时过期。其余内容都在「全部值」里，一步可达；它标明自己包含多少个值，其中多少个被折叠、多少个不透明。页面什么都认不出时，「全部值」默认展开。

同一段字节只显示一次。页面解码了的地方，先显示解码结果，请求里的原始写法收在展开项里。

请求里有危险调用、不透明的值，或页面读不懂的调用时，签名前必须**多确认一次**。

页面从不修改请求。结果只有「签」和「不签」。

### 4.1 请解释器来解释

签名页显示的是被签的内容，它不说明合约会拿这些内容做什么。要了解后者，使用者可以把请求交给一个**解释器**，例如 [Elume](https://elume.dev)，有两种方式：

| 方式 | 做法 |
| --- | --- |
| 链接 | 点按钮，在新标签页打开 `<解释器>/inspect#r=<base64url(请求)>` |
| Lumen Code | 页面把请求显示成动态码（`signthis-request.json`），解释器在任意设备上拍下 |

- 请求原样逐字节交出，并且只在使用者要求时交出。
- 解释器必须（MUST）自己按配方算出挑战码并显示。使用者把它和签名页上的挑战码比对。
- 页面从不内嵌解释器，从不加载它的任何内容，也从不读回任何东西。解释属于声明，只留在解释器自己的页面上。
- 使用解释器会把请求发给第三方。页面在打开链接前说明这一点。

## 5. 签名页拒绝什么

无法求值的请求是 `malformed`。能求值、但页面不肯签的请求是 `refused`。

规则看的是**配方算出来的字节**，不看配方是怎么写的。calldata 按它的 selector 识别，并由页面自己解码，不管它是以 `call` 步骤、字面量还是别的方式给出的。

**一次执行**是页面能读出的三个值：`to`、`data`、`operation`。页面在这些地方找到它：

| 位置 | 识别依据 |
| --- | --- |
| Safe 交易 | 主类型为 `SafeTx` 的 `eip712` 步骤，带字段 `to: address`、`data: bytes`、`operation: uint8` |
| Safe 4337 操作 | 主类型为 `SafeOp` 的 `eip712` 步骤，带字段 `callData: bytes`、`validUntil: uint48`；执行在 `callData` 里面 |
| 账户调用 | `executeUserOp(address,uint256,bytes,uint8)`、`executeUserOpWithErrorString(address,uint256,bytes,uint8)`、`execTransactionFromModule(address,uint256,bytes,uint8)` 或 `execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)` 的 calldata |
| 批量里的一项 | `multiSend(bytes)` 里的每一个 `(uint8 operation, address to, uint256 value, uint256 length, bytes data)` |

执行的 `data` 按同样的方式再读，所以执行可以嵌套，最多 8 层。更深的 calldata 不再读：它显示为不透明；到达这个深度的 delegatecall 会被拒绝（`delegatecall_data`）。

| `reason` | 何时拒绝 | 为什么 |
| --- | --- | --- |
| `hash_of_signed_message` | 对第一个字节是 `0x19` 的数据做 `keccak256`，除非 `data` 是一个哈希步骤，或是第一项为哈希步骤的 `packed` 或 `abi` 步骤 | 必须写成 `eip712` 或 `eip191`，这样才会按它本来的样子显示 |
| `bad_operation` | 执行的 `operation` 既不是 0（call）也不是 1（delegatecall） | |
| `delegatecall_target` | delegatecall 的目标不在下面的名单里 | delegatecall 把账户交给那个地址上的代码 |
| `delegatecall_data` | delegatecall 的 `data` 不是格式正确的 `multiSend(bytes)` | 页面必须能读出每一项 |
| `delegatecall_in_batch` | 批量里的某一项本身是 delegatecall | |
| `no_expiry` | `SafeOp` 的 `validUntil = 0` | 签名不得永远有效 |

对同一次执行，各条规则按表中的顺序检查。没有任何一项的批量是格式正确的。批量规则适用于页面读到的每一个 `multiSend(bytes)`，包括以普通调用方式到达的。

页面不认得的 calldata 会完整显示，不适用任何规则。

认得的调用若改变账户的控制权，标为**危险**：`addOwnerWithThreshold`、`removeOwner`、`swapOwner`、`changeThreshold`、`enableModule`、`disableModule`、`setGuard`、`setFallbackHandler`。

页面接受的 delegatecall 目标 —— 这是页面唯一依赖地址的地方：

| 合约 | 地址 |
| --- | --- |
| MultiSend | `0x38869bf66a61cf6bdb996a6ae40d5853fd43b526` |
| MultiSendCallOnly | `0x9641d764fc13c8b624c04430c7356c1c7c8102e2` |

## 6. 答复

```json
{ "v": 1, "id": "0x…", "requestHash": "0x…",
  "signer": { "version": "0x…", "rpId": "example.com" },
  "result": { } }
```

失败时 `result` 换成 `"error": { "code": "…", "reason": "…" }`。`signer.version` 是签名页的版本哈希（[DEPLOY.zh.md](DEPLOY.zh.md)）；它是标签，不是证明。

`create` 的结果：

```json
{ "credential": { "id": "0x…", "alg": -7, "publicKey": "0x…",
    "attestationObject": "0x…", "clientDataJSON": "0x…",
    "transports": ["internal"], "attachment": "platform", "discoverable": true } }
```

`get` 的结果：

```json
{ "challenge": "0x…",
  "assertion": { "credentialId": "0x…", "authenticatorData": "0x…", "clientDataJSON": "0x…",
    "signature": "0x…", "userHandle": "0x…", "attachment": "platform" } }
```

签名页原样返回认证器的输出，从不验证它。`publicKey` 是 SubjectPublicKeyInfo 形式；浏览器无法导出该算法时为 `null`。因为签名页既不生成也不检查签名，新的算法不需要改页面。

| `code` | 含义 |
| --- | --- |
| `user_rejected` | 人拒绝或取消了。弹窗超时时 `reason: "timeout"` |
| `mismatch` | 签名页组装出的挑战码不等于 `expect` |
| `refused` | 第 5 节的某条规则。`reason` 指明是哪条 |
| `malformed` | 请求无法求值：解析失败、有未知字段、值放不进其类型，或超出限制 |
| `unsupported` | 不认识的 `method`、`op` 或版本；没有 WebAuthn；给出的算法都不可用 |
| `wrong_rp` | rpId 不一致，或没有配置 |
| `not_discoverable` | `create` 得到的凭据不可发现 |
| `failed` | 其他 WebAuthn 错误；`reason` 是平台的原文 |

**请求方必须验证每一个答复。** 答复是传输，不是授权依据：

1. `id` 在等待中，`requestHash` 与自己的请求一致。
2. `clientDataJSON.challenge` 是自己算出的挑战码，`type` 是 `webauthn.create` 或 `webauthn.get`。
3. `authenticatorData` 以 `SHA-256(rpId)` 开头，且 UV 位已置。
4. `clientDataJSON.origin` 是自己接受的签名页。
5. 签名对该账户的某把钥匙验证通过。

## 7. 一致性

实现必须通过 `vectors/` 下的每一个向量：每种步骤单独和嵌套的结果、每一种拒绝及其 `reason`、每个名字的事实/声明标记、严格解析。

## 8. v1 不包含

- **EOA。** passkey 产生不了 secp256k1 签名。SignThis 面向智能合约账户。
- **Safari 扩展作为请求方。** 见 [CHANNELS.zh.md](CHANNELS.zh.md)。
- **通过 Lumen Code 传入请求。** 请求只通过 URL 或 postMessage 到达。Lumen Code 只用于连接 AirKeys 和解释器。
- **Chrome 扩展。** 它在 [DEPLOY.zh.md](DEPLOY.zh.md) 里有规定，但尚未实现。
