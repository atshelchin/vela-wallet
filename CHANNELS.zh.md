# SignThis 通道 v1（草案）

> 本文是 [CHANNELS.md](CHANNELS.md) 的中文译本。两者不一致时以英文版为准。

请求怎样到达签名页，答复怎样返回。请求和答复本身由 [SPEC.zh.md](SPEC.zh.md) 定义；通道只负责运送，绝不改变它们的含义。

每条通道都必须原样送达请求的字节；答复总是从请求到来的那条通道返回。

## 1. URL

用于**同一台设备**上的原生 App 和签名页。一次访问一个请求。

Chrome 扩展的页面 `chrome-extension://<id>/sign.html` 无法从浏览器外打开：对它来说，这条通道服务于同一浏览器里的网页，通过链接或 `window.open`。

去程：

```
<签名页>#r=<base64url(请求)>&z=1&a=<app>
```

- 请求在片段里，永远不会到达服务器。
- `z=1`（可选）：请求经过 `deflate-raw` 压缩。
- `a`（可选）：请求方的 App 标签，`[a-z0-9]{1,32}`。
- 片段应当不超过 8 KB。

回程，是一次顶层跳转：

```
signthis-<app>://sign-result?r=<base64url(答复)>      给了 "a" 时
signthis://sign-result?r=<base64url(答复)>            否则
```

- 请求方注册自己的 scheme `signthis-<app>`。回程地址里再没有别的可以选：网站注册不了这样的 scheme，所以钓鱼站无法通过这条通道收到答复。
- 签名页显示目的地，例如「答复将交给注册为 signthis-vela 的 App」。它无法核实那是哪个 App。
- 部署可以列出它认识的 App（第 2.1 节）。名单上的 App 是已知的目的地，从来不是已知的请求者。
- 请求方按 `id` 找到待答复的请求；没在等的答复静默丢弃。
- 关掉页面不会发送任何东西。请求方应当自己超时。
- 浏览器只在刚刚发生过点击时才肯打开 App 链接。答复准备好时如果没有这样一次点击（页面一加载就发现错误、仪式耗时较长），页面显示一个「带着答复打开 App」的按钮，并把答复本身显示出来供复制。
- 片段按严格方式读取：未知的键、重复的键，或 `z` 不是 `1`，都是 `malformed`。`a` 无效时没有回程地址，答复只显示在页面上。

## 2. postMessage

用于**同一个浏览器**里的网页钱包或浏览器扩展。一个会话可以有多个请求。

请求方用 `window.open` 打开 `<签名页>#ch=post`，然后：

```js
// 签名页 → 打开者，就绪时
{ signthis: "ready", v: 1 }
// 请求方 → 签名页
{ signthis: "request", request: "<请求 JSON，字符串>" }
// 签名页 → 请求方
{ signthis: "response", response: "<答复 JSON，字符串>" }
// 请求方 → 签名页，结束会话
{ signthis: "bye" }
```

- 请求以字符串传递，这样 `requestHash` 才定义在确切的字节上。
- 签名页只接受来自 `window.opener` 的消息。第一个请求的来源（浏览器报告的 `event.origin`）固定了会话：签名页只答复这个来源，忽略其他一切。
- 签名页把这个来源同时显示为请求方和目的地，并标明由浏览器核实。
- 收到 `bye`、任一窗口关闭、或 5 分钟没有请求时，会话结束。

**Chrome 扩展**（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 1.3 节）。请求方打开 `chrome-extension://<id>/sign.html#ch=post`。Chrome 为它保留 `window.opener`，签名页消息的 `event.origin` 是 `chrome-extension://<id>`：请求方只接受它钉住的那个源。扩展没有安装时，窗口显示 Chrome 的错误页，收不到 `ready`，所以请求方应当在短时间后放弃。

Safari 扩展没有 `window.opener`，这条通道到不了它。v1 不定义。

### 2.1 已知的请求方

部署可以在构建时编入它认识的请求方（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 1.6 节）：postMessage 的来源，URL 通道的 App 名（`a`）；以及对其他一切请求方怎么做：`refuse`（拒绝）或 `warn`（警告）。名单在被哈希的字节里，所以这样的构建有它自己的版本哈希。「认识」在每条通道上的含义不同：

| 通道 | 何时算认识 | 它说明什么 | 它不说明什么 |
| --- | --- | --- | --- |
| postMessage | 会话的来源（由浏览器报告）在名单上 | 请求来自那个站点 | 请求是诚实的，或请求出自那个站点之手：钱包可能转交某个网站的请求（SPEC 第 1 节，`claims`） |
| URL | 链接的 `a` 在名单上 | 答复只会回到 `signthis-<app>://`，那是该 App 注册的（只要没有别的 App 占用这个 scheme），而该 App 会丢掉不是它发出的请求的答复 | 链接是谁做的：任何人都能写一个，`a` 想填什么就填什么 |

不被认识的请求方是：不在名单上的来源、`a` 不在名单上的链接、没有 `a` 的链接。

- **`refuse`。** 不被认识的请求方看不到带签名按钮的画面。它的每个请求都在自己的通道上答复 `refused` / `unknown_requester`，能读出时附上 `id` 和 `requestHash`；页面说明它只为名单上的请求方服务。`a` 在名单上的链接照常处理。
- **`warn`。** 每个请求都会显示。对不被认识的请求方，签单上方的第一条警告说明页面不知道是谁在请求（对链接则说明：任何人都能做出它，以及它指明了哪个 App，如果有的话），而且「不明的请求方」是需要确认的第一项（SPEC 第 4 节）。
- **被认识的请求方**显示得与没有名单时一样。只有「详情」里写明它在名单上（「是，这个来源」；对链接是「答复所去的应用在；链接是谁做的则无从得知」）。第一屏不写，因为那里的标记会被读成对请求的担保。

名单上的 `a` 不带警告，是因为警告在那里帮不上忙：页面分不出该 App 自己的链接和别人的链接，警告会出现在该 App 的每一个请求上，却什么也没告诉使用者；而任何带这个 `a` 的链接得到的东西只会交给该 App，它会丢掉不是它要的答复。剩下的是占用了这个 scheme 的 App（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 3 节），以及页面同时显示出来供复制的答复。

## 3. Lumen Code

[Lumen Code](https://github.com/mondaylabsltd/lumen-code/blob/main/docs/PROTOCOL.md) 把数据从屏幕传到摄像头：一方显示动态码，另一方拍下它。不联网，不配对。

v1 里页面只在两处用它：

| 用途 | 页面显示 | 页面拍摄 |
| --- | --- | --- |
| 用 AirKeys 签名（第 3.2 节） | 发给手机的消息 | 手机回的简短答复 |
| 请解释器来解释（SPEC 第 4.1 节） | 请求，`signthis-request.json` | 不拍 |

所以页面发送的文件大小不限，接收的只有很小的文件。收到的文件超过 64 KiB（给抗量子算法的公钥和签名留出空间），或不是它正在等的那个答复，页面就丢弃。

**v1 不包含：** 另一台设备上的请求方把请求显示成动态码、由页面来拍。请求只通过 URL 或 postMessage 到达页面。

### 3.1 动态码怎么显示

**大小。** 动态码占满窗口：除了上方一行文字和下方一排控件，其余都是它。网格的形状跟随这块区域，长边不超过短边的 2.4 倍。每一帧的格子越多，传得越快，所以页面不会把动态码放在一个小框里。

**速度。** 每个动态码都用 Lumen Code 参考发送器的低密度（基准的 0.72 倍：每格约 1.04 mm，短边最多约 108 格；格子是整数个屏幕像素，所以数字会略有出入）、四种颜色、16% 的校验占比，这样任何接收方都能读。使用者在三档速度里选一档，三档只有帧率不同，页面记住这个选择。速度由发送方决定：页面无法知道接收方的摄像头有多快。

| 速度 | 每秒帧数 |
| --- | --- |
| 慢 | 12 |
| 快（默认） | 20 |
| 超快 | 30 |

- 屏幕刷新率低于所选帧率时，按屏幕自己的刷新率播放。帧率总是刷新率除以一个整数，取不超过所选帧率的最大值（超快：60、90、120 Hz 的屏幕上为 30，144 Hz 上为 28.8）。
- 摄像头的拍摄帧率至少是播放帧率的两倍时读得最好，所以超快对摄像头要求最高：每秒拍 30 帧的摄像头读它不如读「快」。跟不上的摄像头，用更慢的一档反而更早读完。
- 三档都是标准的 Lumen Code v1，任何接收方都能读。

网格既与速度无关，也与文件大小无关：很短的消息和很长的消息用同样的密度显示，和 Lumen Code 参考发送器一致。接收方的摄像头要能分辨这个密度：大约每格四个像素，动态码短边上约 430 个像素。

### 3.2 用 AirKeys 签名

[AirKeys](https://airkeys.app/zh/passkey/) 是一部从不联网的手机，通过 Lumen Code 充当安全密钥。页面是 WebAuthn 客户端，AirKeys 是认证器。密钥、手机做什么、两条消息的格式都属于 AirKeys：见 [AirKeys PROTOCOL 第 9 节](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone)。本节只写页面做什么。

**什么时候提供。** 浏览器有摄像头时；不需要 WebAuthn。手机会拒绝这条消息、或无法应答时不提供（AirKeys 第 9.5 节）：

- rpId 按手机的规则不是域名：1–253 字节，各标签由 1–63 个小写 ASCII 字母、数字和连字符组成，不以连字符开头或结尾，最后一个标签不全是数字（因此不能是 IP 地址）；
- `create` 的 `algs` 不含 −7（ES256，AirKeys 第 1 版唯一的算法）；
- `get` 指定了凭据，但没有一个是 18 字节，或者 18 字节的凭据 ID 全都指向别的算法（AirKeys 凭据 ID 以两个字节的算法编号开头：ES256 为 `0007`）。

`route.hints` 以 `"airkeys"` 开头，或浏览器没有 WebAuthn 时，它是主按钮。

页面先把 SPEC 第 3 节做到第 4 步结束（构造、比对、显示、确认），然后：

1. **构造 `clientDataJSON`**，和浏览器逐字节相同：
   `{"type":"webauthn.get","challenge":"…","origin":"…","crossOrigin":false}`，`create` 时为 `webauthn.create`。正是这四个成员、这个顺序，没有别的。`challenge` 是 SPEC 第 3 节第 1 步构造出的 challenge，不带填充的 base64url；`origin` 是页面自己的。字符串按 WebAuthn 的 CCDToString 转义：`"` 和 `\` 前加反斜杠，U+0020 以下的每个码位写成 `\u00xx`（小写十六进制），别的不转义。`clientDataHash` 是它的 UTF-8 字节的 SHA-256。
2. **把 `passkey` 消息显示成动态码**（格式见 AirKeys 第 9.2 节），文件名 `airkeys-passkey.json`：

   | 字段 | 页面填什么 |
   | --- | --- |
   | `id` | 请求的 `id`，去掉 `0x` |
   | `method` | 请求的 `method` |
   | `rpId` | 页面签名所用的 rpId（`signer.rpId`，SPEC 第 6 节） |
   | `clientDataHash` | 第 1 步的哈希 |
   | `credentials` | 仅 `get`：请求里恰好 18 字节的凭据 id，去掉 `0x`，每个只出现一次；其他的不发。请求没有指定凭据时不出现 |
   | `name` | 仅 `create`：请求的 `name`，原样 |
   | `algs` | 仅 `create`：请求的 `algs`，原样；请求没有时为 `[-7]` |

   不发 `exclude`：由第 4 步执行。
3. **显示用来核对的那一行**，在动态码上方，动态码显示多久它就一直可见：`credentials` 恰好有一个 id 时为「rpId · 标记 · 那几位」，其他情况为「rpId · 那几位」。「那几位」是 `clientDataHash` 的前 8 位十六进制；「标记」是那个 id 前 2 字节之后的 4 个字节，写成十六进制。页面告诉使用者：手机显示的有任何不同，就取消。
4. **拍下回复**（格式见 AirKeys 第 9.3 节），按内容判断，不按文件名：

   | 文件 | 页面 |
   | --- | --- |
   | 超过 64 KiB、不是 JSON 对象、不是 `"airkeys": 1` 且 `"type": "passkey-signed"`，或 `id` 不同 | 丢弃，继续拍 |
   | `id` 是正在等的那个，但有未知、缺少或重复的成员（`get` 时 `alg` 和 `publicKey` 算未知），或某个值的形式不对 | 答复 `failed`，`reason: "airkeys_reply:<原因>"` |
   | `get`：`credentialId` 不是发出去的那些之一（发了凭据时） | 同上 |
   | `create`：`alg` 不在请求的 `algs` 里，或 `credentialId` 在 `exclude` 里 | 同上 |
   | 其他情况 | 第 5 步 |

   形式正确的值：字节写成不带 `0x` 的小写十六进制，`credentialId` 1–1023 字节，`authenticatorData` 37–8192 字节，`signature` 和 `publicKey` 1–8192 字节；`alg` 是 32 位整数。页面不检查签名、标志位或哈希：由请求方验证（SPEC 第 6 节）。
5. **答复**，按 SPEC 第 6 节，回复里的字节原样不动，`clientDataJSON` 用第 1 步的：

   | | `get`：`assertion` | `create`：`credential` |
   | --- | --- | --- |
   | 取自回复 | `credentialId`、`authenticatorData`、`signature` | `id`（回复的 `credentialId`）、`alg`、`publicKey` |
   | 由页面设定 | `userHandle: null`、`attachment: "cross-platform"` | `attestationObject`、`transports: []`、`attachment: "cross-platform"`、`discoverable: true` |

   `attestationObject` 是规范 CBOR `{"fmt": "packed", "attStmt": {"alg": alg, "sig": signature}, "authData": authenticatorData}`：自证明，没有 `x5c`。

取消时答复 `user_rejected` / `cancelled`；5 分钟内没有回复，答复 `user_rejected` / `timeout`。

**信任。** AirKeys 签的是它读不懂的哈希：它签的就是这个页面构造并显示的内容。所以和它对话的页面必须是使用者信任的版本（[DEPLOY.zh.md](DEPLOY.zh.md)）。
