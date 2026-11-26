# AirKeys 作为认证器（草案）

AirKeys 是一台永不联网的手机上的冷签名器。对 SignThis 来说，它就是一把**安全密钥**，和 YubiKey 一样。区别只在连线方式：不走 USB，而是用摄像头拍动态码（[Lumen Code](https://lumencode.link)）。

| WebAuthn 角色 | 用 YubiKey 时 | 用 AirKeys 时 |
| --- | --- | --- |
| 客户端：构造 `clientDataJSON` 并求哈希 | 浏览器 | SignThis 页面 |
| 认证器：持有密钥、构造 `authenticatorData`、签名 | YubiKey | AirKeys |
| 传输 | USB / NFC | Lumen Code，双向 |

[SPEC.zh.md](SPEC.zh.md) 里的请求、配方、显示和答复都不变。请求方拿到的答复和任何 passkey 的答复一样。

**信任的是什么。** 和安全密钥一样，AirKeys 签的是一个它读不懂的哈希。签什么由 SignThis 页面决定，AirKeys 只负责让密钥不接触网络。所以与 AirKeys 配合的页面必须是使用者信任的版本（见 [DEPLOY.zh.md](DEPLOY.zh.md)）。

## 1. 密钥

AirKeys 的 passkey 不是创建出来的，而是由助记词和昵称**算**出来的。同样的助记词和昵称，永远得到同一把密钥。

- `h` = 昵称的 SHA-256：昵称长 1–32 个字符，只能是 `a`–`z` 和 `0`–`9`，按 ASCII 字节计算（见第 6 节）。不做任何规范化。
- `n` = COSE 算法编号去掉负号：ES256（`-7`）是 `7`。
- 路径：`m/65738275'/8075'/n'/a'/b'/c'/d'`，每一级都是硬化派生。`a b c d` 是 `h` 的前四个 32 位大端字，各自清掉最高位。`65738275` 是 AirKeys 自己的根（"AIRK"），`8075` 是 "PK"。
- **凭据 id** = 2 字节的 `n` ‖ `h` 的前 16 字节，共 18 字节，例如 `0007 3fa9c1d2…`。它包含了整条路径，所以 AirKeys 只凭凭据 id 就能算出密钥，也可以由使用者输入的昵称算出。

rpId 不进路径，只进 `authenticatorData`。

**算法。** v1 只定义一种：ES256（P-256），按 SLIP-10（`nist256p1`）派生。以后的算法（包括抗量子算法）各自有自己的 `n`，以及自己的"由路径得到密钥"的规则。路径、凭据 id 和下面的消息都不变，已有的密钥不受影响。SignThis 页面不需要改：它原样转交 `algs`，原样返回 AirKeys 给的结果。

## 2. 消息

消息遵守 AirKeys 协议的规则：每个 Lumen Code 文件是一个 JSON 对象，带 `"airkeys": 1`，小写十六进制且不带 `0x`，未知字段一律拒绝。

页面 → AirKeys：

```json
{ "airkeys": 1, "type": "passkey", "id": "…", "method": "get",
  "rpId": "example.com", "clientDataHash": "…",
  "credentials": ["…"], "name": "Alice", "algs": [-7] }
```

| 字段 | 含义 |
| --- | --- |
| `method` | `create` 或 `get` |
| `rpId` | 页面的 rpId |
| `clientDataHash` | 页面构造的 `clientDataJSON` 的 SHA-256 |
| `credentials` | 仅 `get`：允许应答的凭据 id。没有时任何 passkey 都可以应答 |
| `name` | 仅 `create`：请求方建议的名字，可以是任意文字（SPEC 第 2 节），不一定是合法的昵称。密钥取决于使用者实际输入的昵称 |
| `algs` | 仅 `create`：请求里的 `algs`，原样转交。AirKeys 用它支持的第一个 |

AirKeys → 页面：

```json
{ "airkeys": 1, "type": "passkey-signed", "id": "…",
  "credentialId": "…", "alg": -7, "publicKey": "…",
  "authenticatorData": "…", "signature": "…" }
```

`alg` 和 `publicKey`（SubjectPublicKeyInfo）只在 `create` 时出现。

## 3. 使用者怎么操作

AirKeys 只记一个秘密：助记词。它不保存昵称、不保存密钥、也不保存任何列表。昵称不是秘密，助记词才是。

使用者在页面上选择"本机的 passkey"还是"AirKeys"。每次操作都是两次扫码：手机拍页面，然后页面拍手机。

| 请求 | 手机拍完页面之后 |
| --- | --- |
| 指定了一个凭据 id（为某个账户签名） | 不用输入。手机由这个 id 算出密钥，显示 `example.com · 3fa9c1d2 · <哈希的那几位>`，确认 |
| 没有指定凭据，或指定了多个（登录） | 输入昵称，就像登录时输入账号，确认 |
| `create` | 输入两次昵称，确认 |

`3fa9c1d2` 是这个 passkey 的**标记**：`h` 的开头，同一个昵称永远相同。页面上也显示它。

输错昵称会得到另一把同样有效的密钥。能发现它的地方：

- **指定了多个凭据 id：** 输入的昵称算不出其中任何一个，手机就拒绝。
- **`create`：** 输入两次。建议的 `name` 转成小写后若是另一个合法的昵称，手机会指出。若它根本当不了昵称，手机会说明站点建议的名字不能照原样使用。由使用者决定。
- **登录且未指定凭据：** 手机无法核对。使用者可以认标记；昵称错了，请求方会找不到账户。

昵称长 1–32 个字符，只能是 `a`–`z` 和 `0`–`9`。这样它在任何键盘上都只有一种写法，也不会有看不见的字符或长得一样的字符。输入 `A`–`Z` 时手机自动转成 `a`–`z`，其他字符一律拒绝。输入时明文显示。

## 4. 两边各做什么

**页面**先把 SPEC 第 3 节做到第 4 步结束（构造、比对、显示、确认），然后：

1. 像浏览器一样构造 `clientDataJSON`：`{"type":"webauthn.get","challenge":"<base64url>","origin":"<页面 origin>","crossOrigin":false}`（`create` 时为 `webauthn.create`）。
2. 把消息显示成动态码，同时显示 `clientDataHash` 的前 8 位十六进制。
3. 拍下回复，核对 `id`。页面不验证签名，由请求方验证（SPEC 第 6 节）。
4. 按 SPEC 第 6 节返回答复，`attachment` 为 `"cross-platform"`。`create` 时把回复包成 `attestationObject`（格式 `packed`，自证明，算法取回复里的 `alg`）。页面自己不处理任何密钥格式或签名格式。

**AirKeys**：

1. 由凭据 id 或输入的昵称派生密钥（第 1、3 节）。
2. 显示 rpId、标记和 `clientDataHash` 的前 8 位十六进制。使用者与页面核对后确认。
3. 构造 `authenticatorData`：`SHA-256(rpId) ‖ 标志 ‖ 00000000`。`get` 的标志是 `0x05`（在场、已验证）；`create` 是 `0x45`，后面接凭据数据。计数器恒为零。
4. 用密钥对应的算法对 `authenticatorData ‖ clientDataHash` 签名。ES256 是：基于 SHA-256 的 ECDSA，确定性（RFC 6979）、low-S、DER 编码。

`create` 时签名由新密钥自己完成。它证明持有这把密钥，并且覆盖了 `create` 的 challenge。

## 5. 与浏览器 passkey 的差别

| | 浏览器 passkey | AirKeys |
| --- | --- | --- |
| 用同一个昵称 `create` 两次 | 两把不同的密钥 | 同一把密钥 |
| 证明（attestation） | 来自认证器厂商 | 自签：证明的是密钥，不是设备 |
| rpId 检查 | 浏览器强制 | 页面说明，AirKeys 显示 |
| `userHandle` | 有 | `null` |
| 没有凭据 id 时怎样找到 passkey | 设备列出它存的 | 使用者输入昵称。`discoverable` 为 `true` |
| 设备上存什么 | 密钥 | 只有助记词 |
| 算法 | 取决于平台 | 取决于 AirKeys 的实现；v1 是 ES256 |

## 6. 精确字节

以下各项的测试向量在 `vectors/airkeys/test-vectors.json`。

**助记词。** BIP-39，NFKD，可选口令；得到的种子交给 SLIP-10。

**昵称。** 1–32 个字符，每个都是 `a`–`z` 或 `0`–`9`。`h` 是这些 ASCII 字节的 SHA-256。不做任何规范化：含有其他任何字符（大写字母、空格、连字符、ASCII 以外的字母、控制字符）的文字不是昵称，直接拒绝，绝不裁剪或替换。输入框可以把输入的 `A`–`Z` 转成 `a`–`z`，除此之外什么都不做。

**`clientDataJSON`。** 严格是 `{"type":…,"challenge":…,"origin":…,"crossOrigin":false}`，按这个顺序，没有别的成员。`challenge` 是不带填充的 base64url。字符串按 WebAuthn 的规定转义：`"` 和 `\` 前加反斜杠，控制字符写成 `\u00xx`。

**消息。** `id` 是请求的 id 去掉 `0x`。`name` 和 `algs` 在 `create` 时必填，在 `get` 时不出现。各项上限同 SPEC：凭据 1–16 个，算法 1–16 个，名字 1–64 字节。`rpId` 是小写主机名，不是 IP 地址。只发送恰好 18 字节的凭据 id。请求指定了凭据、但没有一个是 18 字节时，页面不提供 AirKeys。

**AirKeys 拒绝什么。** 带未知字段、带 `null`、凭据 id 不是 18 字节、凭据 id 重复，或没有任何它支持的算法的消息。算法它不认得的 18 字节 id 会被忽略。

**用来核对的那一行。** 请求恰好指定一个 passkey 时，页面显示「rpId · 标记 · 哈希的那几位」；其他情况显示「rpId · 哈希的那几位」。AirKeys 总是显示三段，其中的标记在输入昵称之后才出现。

**文件。** `airkeys-passkey.json` 和 `airkeys-passkey-signed.json`。两边都按内容判断，不按文件名。

**`create` 的 `authenticatorData`。** `SHA-256(rpId) ‖ 45 ‖ 00000000 ‖ AAGUID（16 个零字节） ‖ 0012 ‖ 凭据 id ‖ COSE 公钥`。ES256 的 COSE 公钥是 `{1: 2, 3: -7, -1: 1, -2: x, -3: y}`，共 77 字节。

**签名（ES256）。** 按 RFC 6979 算出 `(r, s)`；`s` 若是两者中较大的那个，换成 `n − s`；最后做 DER 编码。

**页面对答复的检查。** 文件不超过 64 KiB；`id` 是正在等的那个；没有未知字段；`get` 时 `credentialId` 是它发出去的之一，且没有 `alg`、`publicKey`；`create` 时 `alg` 是请求里的之一，`credentialId` 不在 `exclude` 里。页面不检查签名、标志位或哈希。

**答复。** `attachment: "cross-platform"`，`userHandle: null`；`create` 时 `transports: []`、`discoverable: true`，`attestationObject` = CBOR `{"fmt": "packed", "attStmt": {"alg", "sig"}, "authData"}`。

## 7. 使用前要知道的

- **同一个昵称在每个站点都是同一把密钥。** rpId 不进路径。签名仍然通过 `authenticatorData` 绑定在一个站点上，但两个站点能看出用的是同一把密钥。
- **假页面可以报任何站点。** 对 AirKeys 来说，没有浏览器替它检查 rpId。使用者拍下的页面可以为任何 rpId 索要签名，AirKeys 只是把它显示出来。请看清手机上显示的站点。
- **昵称可能被猜到。** 凭据 id 是昵称的哈希，猜中昵称的人能算出这个 id。这不会让他拿到密钥。
