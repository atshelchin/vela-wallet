# SignThis 协议 v2

> 本文是 [SPEC.md](SPEC.md) 的中文译本。两者不一致时以英文版为准。

SignThis 是一个签名页，面向以 passkey 为签名人的以太坊智能合约账户。

一次 passkey 仪式 —— 创建 passkey 或用它签名 —— 里，调用者能控制的值只有一个：**挑战码（challenge）**。整个协议就是关于它的一条规则：

> **请求说明挑战码由什么组成。签名页显示每一个组成部分，自己组装出挑战码，并且只签它。**

屏幕上的每样东西，要么是**事实**，要么是**声明**：

- **事实** —— 它进入挑战码，或者是签名页从进入挑战码的东西推出来的。
- **声明** —— 请求方这么说，签名页无法核实。声明永远不会被签。

签名页不认识任何账户、任何签名算法。它们都随请求到来。它凭地址认识的合约只有第 5 节的 MultiSend 合约、创建账户时它读其设置调用的三个合约（第 5 节），以及内置表里的代币（第 4.2 节）；对代币它只给出名称。

其他文档：[CHANNELS.zh.md](CHANNELS.zh.md)（请求怎样传递：URL、postMessage、摄像头、粘贴或本地消息）、[DEPLOY.zh.md](DEPLOY.zh.md)（发布、完整性、rpId、威胁）、[EXAMPLES.zh.md](EXAMPLES.zh.md)、[TOKENS.zh.md](TOKENS.zh.md)（签名页认识的网络和代币）。AirKeys 把冷签名器当作安全密钥使用：页面这一侧见 [CHANNELS.zh.md](CHANNELS.zh.md) 第 3.2 节，手机那一侧见 [AirKeys PROTOCOL 第 9 节](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone)。

状态：v2，2026 年 12 月 15 日以 **SIGNTHIS-PROTOCOL-002** 发布。它就是 v1（[SIGNTHIS-PROTOCOL-001](https://github.com/atshelchin/vela-wallet/blob/main/docs/spec/SIGNTHIS-PROTOCOL-001/README.md)，2026 年 12 月 14 日），只改了一条规则：**网页只为自己的主机名签名**（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 2 节）。消息仍是 v1 的，原样不变：每个请求和应答仍写 `v: 1`，每条通道也都相同。本文、[CHANNELS.zh.md](CHANNELS.zh.md) 和 [DEPLOY.zh.md](DEPLOY.zh.md) 是它的规范文本（以英文版为准）；它的标识页（[SIGNTHIS-PROTOCOL-002](https://github.com/atshelchin/vela-wallet/blob/main/docs/spec/SIGNTHIS-PROTOCOL-002/README.md)）收录请求与应答的 JSON Schema、各版本及每个版本实现的协议，并指向请求方打开签名页之前、接受应答之前必须做的检查。v1 的文本原样保存在它自己的标识页上，对实现它的版本仍然有效。改变请求或应答含义的改动用新的标识；已发布的内容保持原样。「必须」「应当」「可以」按 RFC 2119 理解。

## 1. 请求

```json
{ "v": 1, "id": "0x…", "method": "get", "rpId": "example.com", "params": { }, "claims": { } }
```

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| `v` | 是 | `1` |
| `id` | 是 | 16 个随机字节，每个请求重新生成 |
| `method` | 是 | `create` 或 `get` |
| `rpId` | 否 | 要为之签名的 rpId。在网页上：页面的主机名，不写也是主机名；写别的，包括主机所在的域名，一律拒绝（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 2 节）。在 Chrome 扩展里：使用者设置的 rpId 之一；不写则是其中第一个。其他的一律答复 `wrong_rp` |
| `params` | 是 | 第 2、3 节 |
| `claims` | 否 | 请求方的自由陈述，最多 32 个键，例如 `{"requester": "Example Wallet"}`。作为声明显示；不是字符串的值显示为紧凑 JSON |

格式：

- UTF-8 JSON，不超过 1 MiB。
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
- 最顶层的步骤必须是 `eip712`（不带 `output`，或 `output` 为 `"hash"`）、`eip191`、`keccak256`、`sha256`、`text` 或 `packed`。
- `text` 和顶层的 `packed` 用于不是哈希的挑战码，例如登录用的 nonce，或某种账户自己规定的拼接结构。两者的长度都是 1 到 1024 字节，并且**绝不能是 32 字节**：长度等于哈希的挑战码，必须由看得见的各部分算出。`text` 只能出现在最顶层。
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

**首屏**只放做决定所需要的东西：

1. **谁在请求** —— 浏览器核实过的是事实，否则是声明；答复不是交回请求者时，还显示答复去哪里。rpId 不是页面的主机名时，还说明是谁的 passkey 在签名：`get` 在这里单独一行，`create` 则是卡片里通行密钥所属的站点。
2. **警告**：危险调用、创建账户、不透明的值、页面读不懂的调用。它们之前，页面看到有东西改动了它时有一行说明（第 4.4 节）；然后，请求不是来自该 rpId 的网站、或经由链接而来时，有一行关于谁在请求的说明（[CHANNELS.zh.md](CHANNELS.zh.md) 第 2.1 节）：浏览器核实过的来源是普通的一行，其他情况是提醒。这两行都是陈述，不需要确认。
3. **签的是什么**，放在一张卡片里：一个标题说出这是什么操作，最要紧的那个值放大显示（转出的金额、谁可以花、通行密钥的站点、要签的文本），其余要紧的值各带标签列出。页面会穿过它认得的包装（`SafeMessage`、`SafeOp`、`SafeTx`），显示里面的东西：每一笔调用、作为文本的消息、类型化数据的各个字段。账户、链和过期时间以小字放在卡片底部；`SafeOp` 再加上网络手续费的上限。代币或链上原生币直接从账户本身转出时，账户作为转出方给出。创建账户（第 5 节）排在最前面。`create` 时，卡片列出通行密钥所属的站点、请求方建议的名称（标明是它的建议）以及挑战码是什么。
4. **请求方的说法**，在卡片下面单独一行，标明未核实；它与被签内容明显矛盾时，还显示这处不符（第 4.3 节）。
5. **指纹**、通往解释器的入口（第 4.1 节），以及两个按钮。

在首屏上，事实和声明靠位置区分：卡片里是页面从被签内容中读出来的，卡片下面那一行是请求方说的。

**其余内容一步可达**，都在「详情」里：「全部值」（配方里的每一个值及其类型，每一个名字及其来源）和请求的其他参数；页面看到自己被改动时，最前面还列出它看到了什么（第 4.4 节）。它标明自己包含多少个值，其中多少个被折叠、多少个不透明。长的值可以折叠，但必须点得到。「详情」默认收起；只有页面没法把被签内容放进卡片时（不透明的挑战码），才默认展开。

| 名字的来源 | 性质 | 例子 | 理由 |
| --- | --- | --- | --- |
| 被签 | 事实 | EIP-712 的类型名、字段名、域 | 它们被哈希进了挑战码。名字一改，合约就不认这个签名 |
| 页面 | 事实 | 页面按 selector 认出的函数；「向 0x… 转账 1000000000，代币 0x…」；内置表里的网络或代币（第 4.2 节）：「25 USDC」「Base (8453)」 | 页面用这些值自己算出来的 |
| 请求方 | 声明 | `name`、`names`、`claims`、页面不认得的 `function` 名、请求方关于代币说的任何话 | 无法核对 |

凡是显示出来的内容，都遵守这些规则：

- **指纹。** 八位十六进制，用来和钱包或解释器核对：取挑战码的前 4 个字节；顶层步骤是 `text` 或 `packed` 时，取 SHA-256(挑战码) 的前 4 个字节。
- **不透明的值要标出并计数。** 超过 4 字节的 `bytes` 字面量，或 `bytes32` 字面量，可能藏着内容。页面读得懂的字面量不算不透明：它认得的 calldata（第 5 节，以及 ERC-20 的 `transfer`、`approve`、`transferFrom`）、用来创建账户的 `SafeOp` `initCode` 及页面在其中读到的设置调用（第 5 节）、第 2–31 字节全为零的 ERC-7579 `mode`，以及内容是可打印 UTF-8 的 `eip191` 消息。
- 请求里有危险调用、创建账户、不透明的值，或页面读不懂的调用，或某条声明与被签内容矛盾（第 4.3 节）时，签名前必须**多确认一次**。这是一个勾选框，它的那句话列出所有适用的项。谁在请求、页面被什么改动（第 4.4 节），从来不是其中的项。
- **被签的值在任何语言下长得都一样。** 金额是被签的整数，写成纯数字；页面认识的代币或币（第 4.2 节）另外按该代币的单位精确给出。时间用 UTC。地址完整显示，绝不缩写。
- **不可见字符**显示成码点，例如 `[U+202E]`。`text` 挑战码完整显示。
- **同一段字节只显示一次。** 页面解码了的地方，先显示解码结果，请求里的原始写法收在展开项里。
- 页面**按结构**认形状（EIP-712 类型、函数 selector），绝不按地址；唯一的例外是创建账户时的设置调用（第 5 节），每个只在它公布的地址上才读。代币和网络只按第 4.2 节给出名称。卡片上的内容是加在完整显示之上的，绝不替代它。

页面从不修改请求。结果只有「签」和「不签」。

### 4.1 请解释器来解释

签名页显示的是被签的内容，它不说明合约会拿这些内容做什么。要了解后者，使用者可以把请求交给一个**解释器**，例如 [Elume](https://elume.dev)，有两种方式：

| 方式 | 做法 |
| --- | --- |
| 链接 | 点按钮，在新标签页打开 `<解释器>/inspect#r=<base64url(请求)>` |
| Lumen Code | 页面把请求显示成动态码（`signthis-request.json`），解释器在任意设备上拍下 |

- 请求原样逐字节交出，并且只在使用者要求时交出。
- 解释器必须（MUST）自己按配方算出挑战码，并显示它的指纹。使用者把它和签名页上的指纹比对。
- 页面从不内嵌解释器，从不加载它的任何内容，也从不读回任何东西。解释属于声明，只留在解释器自己的页面上。
- 使用解释器会把请求发给第三方。页面在打开链接前说明这一点。

### 4.2 签名页认识的网络和代币

签名页内置一张常见网络和代币的表，列在 [TOKENS.zh.md](TOKENS.zh.md) 中。这张表是签名页哈希字节的一部分：只随新版本改变。页面据此显示的内容是页面事实。

- **网络**：凡是显示链 ID 的地方，都给出网络名称：`Base (8453)`。
- **代币**只凭链 ID 和合约地址识别，两者都取自被签名的内容：执行该调用的 `SafeOp` 或 `SafeTx` 的 domain 中的链 ID，以及调用发往的地址。链 ID 不是这样被签名的调用（在哈希内部、在其他类型化数据中）不显示代币。
- **金额**：已识别代币的 `transfer`、`approve`、`transferFrom`，无论是否在批量里，金额都按该代币的单位加符号显示：整数除以 10^`decimals`，精确计算，小数点为 `.`，去掉末尾的零，不加分隔符，所有语言中都一样。被签的整数和合约地址仍显示在旁边。uint256 的最大值仍显示为不设上限。
- **链的币**：表里给出了币的网络上，随调用发送的数值和 `SafeOp` 的网络手续费上限也这样显示（`0.001 ETH`），旁边是以 wei 计的整数。
- **其他一切**照没有这张表时显示：最小单位的整数、地址、链 ID。

符号和小数位数是合约自己的 `symbol()` 和 `decimals()`。请求方关于代币的说法仍是声明：页面在旁边显示自己的事实，只为指出明显的矛盾才拿两者比较（第 4.3 节）。

### 4.3 请求方的说法与被签内容矛盾时

页面拿声明和自己的事实比较，只是为了指出不同之处。**它从不说某条声明是真的、相符的或已确认的。** 它只指出确定不同的地方：

- **何时比较。** 首屏显示的每一笔执行，都是内置表中代币（第 4.2 节）的 `transfer`、`approve` 或 `transferFrom`，或链上原生币的转出，并且没有别的东西转移价值：没有不被读作创建账户的 `initCode`，没有创建时的付款，没有 `SafeTx` 的手续费退款。这时请求的**金额**就是其中每一笔按代币或币的单位给出的数；uint256 最大值的授权不设上限。链的币也算请求涉及的代币：它代表网络，也支付手续费。
- **读哪些值。** 整个声明值是内置表里的一个**符号**（`USDT`），或是一个**数字**加一个符号、两者之间至多一个空格（`2.5 USDC`）。符号按表中的写法或全大写书写，`₮` 与 `T` 视为相同。其他值（成句的文字、单独的数字、其他大小写的符号）一概不读。键名无关紧要。
- **数字。** 数字之间可以有单个分隔符。`.` 或 `,` 可以作小数点（只出现一次，且在最后）；其余分隔符同属 `,` `.` `'` `’` 或空格中的一种，用作千位分隔：第一组 1 到 3 位且不以 `0` 开头，之后每组 3 位。一个数字可能有不止一种读法（`1,000` 是 1000 或 1）。一种读法都没有的不读。
- **视为一致的符号。** 忽略大小写、把 `₮` 读作 `T` 后：两者相等；或请求中的符号是声明的符号后接 `.e` 或 `0`；或是声明的符号前加 `W`，且声明的符号是某条链的币。按当前的表：`USDT` 与 `USD₮`、`USDt`、`USD₮0`、`USDT0`、`USDT.e`；`USDC` 与 `USDC.e`；`DAI` 与 `DAI.e`；每种币与它的包装代币（`WETH`、`WBNB`、`WPOL`、`WAVAX`、`WMON`、`WOKB`、`WMNT`、`WXDAI`）。反过来不算。
- **符号不符**：读到的值至少提到一个符号，且没有一个与请求的代币或链的币一致。
- **金额不符**：它的符号与请求转移的某个代币一致，而它的每种读法都不落在该代币的任何一个范围内，也不落在这些范围之和内。范围：一笔金额，精确等于它；不设上限的授权，从 0 起不设上限；链的币，页面显示手续费上限时，从 0 到该上限。
- **如何显示。** 请求方那一行里标出不符的文字，其下一行写明两者：「请求方称 USDT；签名的内容是 25 USDC。」此时签名需要多确认一次（第 4 节）。

### 4.4 页面被改动时

在网页部署上，使用者给了页面所在网站访问权限的浏览器扩展，可以改动页面显示的内容，也可以替换页面用来请求 passkey 的那个函数。它在页面自己的脚本之前运行，而且在同一个环境里，所以页面做的任何检查，都不能用来对付一个存心作恶的扩展（[DEPLOY.zh.md](DEPLOY.zh.md) 第 3 节）。页面挡不住这件事，只说出它看得到的。

- **看哪里。** `<html>`、`<head>`、`<body>` 下面直接的元素，和 `sign.html` 里的比对（[DEPLOY.zh.md](DEPLOY.zh.md) 第 1.1 节）：页面自己不在那里添加任何元素。`<html>` 和 `<body>` 的属性，和 `<html>` 上的 `lang` 比对，`lang` 是页面自己设置的。还有页面请求 passkey 所用的 `navigator.credentials.get` 和 `navigator.credentials.create` 是否仍是浏览器自带的函数。保管 passkey 的密码管理器会替换它们，这时签名的是那个扩展。
- **什么时候看。** 页面启动时、显示一个请求时、按下签名按钮时。看到过的改动会一直列着。
- **怎么显示。** 看到任何改动时，卡片上方有一行，和关于谁在请求的那一行一样画成提醒，陈述浏览器里或传输途中有东西改动了本页，本页无法知道它还改了什么。「详情」里列出看到的东西：每个元素的标签和位置、每个属性、每个函数。AirKeys 的画面在谁在请求的下面显示同一行。
- **只是陈述。** 这一行不是确认的项，也不拦下任何东西。有没有这一行，挑战码、答复和按钮都一样。
- **它不说的。** 在页面之前运行的扩展，也能把自己的改动藏起来，不让页面看到；很多改动也不在页面查看的位置。没有这一行的页面，也可能被改动过。
- 这些规则在没有被改动的页面上**不得**触发：在没有扩展的浏览器里，这一行不会出现。Chrome 扩展里运行的是同一份代码；其他扩展碰不到那个页面（[DEPLOY.zh.md](DEPLOY.zh.md) 第 1.3 节）。

## 5. 签名页拒绝什么

无法求值的请求是 `malformed`。能求值、但页面不肯签的请求是 `refused`。

规则看的是**配方算出来的字节**，不看配方是怎么写的。calldata 按它的 selector 识别，并由页面自己解码，不管它是以 `call` 步骤、字面量还是别的方式给出的。

**一次执行**是页面能读出的三个值：`to`、`data`、`operation`。页面在这些地方找到它：

| 位置 | 识别依据 |
| --- | --- |
| Safe 交易 | 主类型为 `SafeTx` 的 `eip712` 步骤，带字段 `to: address`、`data: bytes`、`operation: uint8` |
| Safe 4337 操作 | 主类型为 `SafeOp` 的 `eip712` 步骤，带字段 `callData: bytes`、`validUntil: uint48`；执行在 `callData` 里面 |
| Safe 账户调用 | `executeUserOp(address,uint256,bytes,uint8)`、`executeUserOpWithErrorString(address,uint256,bytes,uint8)`、`execTransactionFromModule(address,uint256,bytes,uint8)` 或 `execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)` 的 calldata |
| Safe 批量里的一项 | `multiSend(bytes)` 里的每一个 `(uint8 operation, address to, uint256 value, uint256 length, bytes data)` |
| 常见的账户调用 | `execute(address,uint256,bytes)`：一笔调用。`executeBatch((address,uint256,bytes)[])`、`executeBatch(address[],bytes[])`、`executeBatch(address[],uint256[],bytes[])`：多笔调用（各数组长度必须相等） |
| ERC-7579 账户调用 | `execute(bytes32 mode, bytes data)`，按 `mode` 的第一个字节区分：`0x00` 一笔调用，`data` = 目标 ‖ value ‖ calldata；`0x01` 多笔调用，`data` = `abi.encode((address,uint256,bytes)[])`；`0xff` 一次 delegatecall，`data` = 目标 ‖ calldata。第一个字节是其他值，或 `data` 不能严格解析时，算作页面读不懂的调用 |

执行的 `data` 按同样的方式再读，所以执行可以嵌套，最多 8 层。更深的 calldata 不再读：它显示为不透明；到达这个深度的 delegatecall 会被拒绝（`delegatecall_data`）。

| `reason` | 何时拒绝 | 为什么 |
| --- | --- | --- |
| `hash_of_signed_message` | 对第一个字节是 `0x19` 的数据做 `keccak256`，或顶层 `packed` 的第一个字节是 `0x19`，除非这个字节来自哈希步骤：`data` 本身是哈希步骤，或是第一项为哈希步骤的 `packed` 或 `abi` 步骤 | 必须写成 `eip712` 或 `eip191`，这样才会按它本来的样子显示 |
| `bad_operation` | 执行的 `operation` 既不是 0（call）也不是 1（delegatecall） | |
| `delegatecall_target` | delegatecall 的目标不在下面的名单里 | delegatecall 把账户交给那个地址上的代码 |
| `delegatecall_data` | delegatecall 的 `data` 不是格式正确的 `multiSend(bytes)` | 页面必须能读出每一项 |
| `delegatecall_in_batch` | 批量里的某一项本身是 delegatecall | |
| `no_expiry` | `SafeOp` 的 `validUntil = 0` | 签名不得永远有效 |

对同一次执行，各条规则按表中的顺序检查。没有任何一项的批量是格式正确的。批量规则适用于页面读到的每一个 `multiSend(bytes)`，包括以普通调用方式到达的。

**创建账户。** 在 `SafeOp` 里，`initCode` 按「工厂地址（20 字节）‖ calldata」来读。calldata 是 `createProxyWithNonce(address,bytes,uint256)`，且它的初始化数据是 `setup(address[],uint256,address,bytes,address,address,uint256,address)` 时，页面把它解码、排在最前面显示，并要求多确认一次，因为它决定了谁控制这个账户。`setup` 运行的内容可以是 delegatecall：`delegatecall_*` 这几条规则在它里面不适用，`bad_operation` 仍然适用。其他形式的 `initCode` 按字节显示。

**设置调用。** `setup` 的 `data` 是一个批量时，其中三种条目会被读：该条目的 operation 恰好是下表所列的、目标恰好是这个地址，且它的 data 恰好是这个调用，按严格方式解码（偏移和长度都是规范的，没有多余的尾部字节）。

| 合约 | 地址 | operation | 调用 | 显示 |
| --- | --- | --- | --- | --- |
| SafeModuleSetup 0.3.0 | `0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47` | delegatecall（1） | `enableModules(address[])` | 账户启用的模块 |
| SafeWebAuthnSharedSigner 0.2.1 | `0x94a4f6affbd8975951142c3999aeab7ecee555c2` | delegatecall（1） | `configure((uint256,uint256,uint176))` | 为账户签名的通行密钥：它的公钥 `x` 和 `y`（以 32 字节十六进制显示），以及 `verifiers` |
| SafeWebAuthnSignerFactory 0.2.1 | `0x1d31f259ee307358a26dfb23eb365939e8641195` | 普通调用（0） | `createSigner(uint256,uint256,uint176)` | 账户的又一个通行密钥：它的公钥 `x` 和 `y`（以 32 字节十六进制显示），以及 `verifiers`。用多个通行密钥创建的账户，第一个之后的每个通行密钥各有一个这样的条目 |

- 只有取页面认识的值时，它们才是一行普通内容：`enableModules` 只启用一个模块，即位于 `0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226` 的 Safe4337Module 0.3.0；`configure` 和 `createSigner` 的 `verifiers` = 256（`0x100`：不用预编译，P-256 验证者位于地址 `0x0000000000000000000000000000000000000100`，即 RIP-7212）。
- 取其他任何值时 —— 别的模块、不止一个、一个也没有、别的验证者 —— 页面仍然读出这个调用并连同它的值一起显示，同时标为**危险**。模块能对账户做任何事；接受任何签名的验证者等于把账户送了出去。
- `createSigner` 为一个通行密钥创建它的签名合约，地址由这个密钥推出。这个通行密钥是否控制账户，由 `setup` 的所有者列表决定，页面把所有者显示为地址。页面显示密钥，但不核对它就是某个所有者地址背后的那个密钥。
- 同一个 selector 出现在其他地方时不读：在别的地址上、operation 不是表中所列的、data 不能恰好解码，或不在创建账户的 `setup` 批量里。那里适用通用规则：来自字面量的字节是不透明的，`setup` 之外的 delegatecall 受 `delegatecall_*` 规则约束。
- 这三个地址不是页面接受的 delegatecall 目标。

认得的调用若改变账户的控制权，标为**危险**：

| 账户 | 调用 |
| --- | --- |
| Safe | `addOwnerWithThreshold`、`removeOwner`、`swapOwner`、`changeThreshold`、`enableModule`、`disableModule`、`setGuard`、`setModuleGuard`、`setFallbackHandler` |
| Coinbase Smart Wallet | `addOwnerPublicKey`、`addOwnerAddress`、`removeOwnerAtIndex`、`removeLastOwner` |
| 可升级的账户 | `upgradeTo`、`upgradeToAndCall` |
| ERC-7579 | `installModule`、`uninstallModule` |
| Safe 创建账户 | 上面的设置调用 `enableModules`、`configure` 和 `createSigner`，取页面认识的值以外的值时 |

页面接受的 delegatecall 目标。连同上面的设置调用，这些是页面仅有的依赖地址的地方。出了新的 MultiSend，就需要发布新版本的页面：

| 合约 | 地址 |
| --- | --- |
| MultiSend 1.4.1 | `0x38869bf66a61cf6bdb996a6ae40d5853fd43b526` |
| MultiSendCallOnly 1.4.1 | `0x9641d764fc13c8b624c04430c7356c1c7c8102e2` |
| MultiSend 1.5.0 | `0x218543288004cd07832472d464648173c77d7eb7` |
| MultiSendCallOnly 1.5.0 | `0xa83c336b20401af773b6219ba5027174338d1836` |

**这些规则管不到的地方。** 它们保护的是页面认得的东西。任何账户都可以用本页面签名，因为配方说明了它的挑战码怎么算；但对页面不认得的 calldata，页面只显示字节，把名字当作声明，什么都不拒绝。`no_expiry`、手续费和过期时间只从 `SafeOp` 里读。

## 6. 答复

```json
{ "v": 1, "id": "0x…", "requestHash": "0x…",
  "signer": { "version": "0x…", "rpId": "example.com" },
  "result": { } }
```

失败时 `result` 换成 `"error": { "code": "…", "reason": "…" }`。`signer.version` 是签名页的版本哈希（[DEPLOY.zh.md](DEPLOY.zh.md)）；它是标签，不是证明。`signer.rpId` 是页面所用的 rpId：页面接受了请求的 rpId 时就是它（第 1 节），否则在网页上是主机名，在扩展里是其设置中的第一个 rpId。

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
| `unsupported` | 不认识的 `method`、`op` 或版本；没有 WebAuthn；给出的算法都不可用；这个部署没有的通道（`no_native_messaging`，[CHANNELS.zh.md](CHANNELS.zh.md) 第 5 节） |
| `wrong_rp` | 请求的 `rpId` 不是页面可以为之签名的（`rp_id_differs`）：在网页上，不是主机名（包括主机所在的域名）；在扩展里，不是它的 rpId 之一。或者没有配置 rpId（`no_rp_id`），或扩展无权使用它（`no_host_permission`）（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 2 节） |
| `not_discoverable` | `create` 得到的凭据不可发现 |
| `failed` | 其他 WebAuthn 错误；`reason` 是平台的原文 |

**请求方必须验证每一个答复。** 答复是传输，不是授权依据：

- `id` 在等待中，`requestHash` 与自己的请求一致。
- `clientDataJSON.challenge` 是自己算出的挑战码，`type` 是 `webauthn.create` 或 `webauthn.get`。
- `signer.rpId` 是它期望的 rpId；`authenticatorData` 以这个 rpId 的 `SHA-256(rpId)` 开头，且 UV 位已置。
- `clientDataJSON.origin` 是自己接受的签名页。
- 对 `get`，`assertion.credentialId` 是该账户的某个凭据，且签名在该凭据的钥匙下验证通过。

这些检查只有一套编号，只在一处列出：[SIGNTHIS-PROTOCOL-001 §4.3](https://github.com/atshelchin/vela-wallet/blob/main/docs/spec/SIGNTHIS-PROTOCOL-001/README.md) 第 1 至 8 条（SIGNTHIS-PROTOCOL-002 原样沿用），它把每条落实到确切的值（哪些版本、哪个 origin、哪个凭据）。Vela 账户的请求方按那份清单检查。某条不通过时，丢弃答复，并用那里的编号告诉用户哪条未通过（“§4.3 第 5 条”）。

## 7. 一致性

实现必须通过 `vectors/` 下的每一个向量：每种步骤单独和嵌套的结果、每一种拒绝及其 `reason`、每个名字的事实/声明标记、严格解析。

## 8. 本协议不包含

- **EOA。** passkey 产生不了 secp256k1 签名。SignThis 面向智能合约账户。
- **Safari 扩展作为请求方。** 见 [CHANNELS.zh.md](CHANNELS.zh.md)。
