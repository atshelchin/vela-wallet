# SignThis 通道 v2

SIGNTHIS-PROTOCOL-002 的一部分（见 [SPEC.zh.md](SPEC.zh.md) 的状态说明）。各通道与 v1 相同，原样不变。

> 本文是 [CHANNELS.md](CHANNELS.md) 的中文译本。两者不一致时以英文版为准。

请求怎样到达签名页，答复怎样返回。请求和答复本身由 [SPEC.zh.md](SPEC.zh.md) 定义；通道只负责运送，绝不改变它们的含义。

每条通道都必须原样送达请求的字节；答复总是从请求到来的那条通道返回。每条通道上，请求方都用同一种方式把答复和请求对上：`id` 和 `requestHash`（SPEC 第 6 节）。

| 通道 | 用于 | 页面怎样说明谁在请求 | 答复 |
| --- | --- | --- | --- |
| URL（第 1 节） | 同一台设备上的 App | 链接指明的 App，是它自己的说法 | 经由该 App 的链接 `signthis-<app>://` |
| postMessage（第 2 节） | 同一浏览器里的网页钱包或浏览器扩展 | 浏览器报告的来源，是事实 | 发给那个来源 |
| 摄像头（第 3.3 节） | 另一台设备上的请求方 | 页面说不出是谁 | 以动态码显示在屏幕上 |
| 粘贴（第 4 节） | 最后的办法 | 页面说不出是谁 | 以文字显示，供复制 |
| 本地消息（第 5 节） | 桌面 App，经由 Chrome 扩展 | 以该 App 名字注册的程序，未核实 | 在同一条连接上 |

**片段**决定通道。按严格方式读取：`key=value` 对用 `&` 连接，顺序不限。未知的键、重复的键、没有键的对，或值超出它的字符集，都是 `malformed`（`bad_fragment`；`a` 超出字符集时为 `bad_app`）。

| 片段 | 通道 |
| --- | --- |
| `#r=<base64url(请求)>`，`&z=1` 和 `&a=<app>` 可选 | URL（第 1 节） |
| `#ch=post` | postMessage（第 2 节） |
| `#ch=native&a=<app>` | 本地消息（第 5 节），只在 Chrome 扩展里 |
| 没有片段 | 还没有请求：页面提供摄像头（第 3.3 节），最后是粘贴（第 4 节） |

## 1. URL

用于**同一台设备**上的原生 App 和签名页。一次访问一个请求。

Chrome 扩展的页面 `chrome-extension://<id>/sign.html` 也这样到达：由同一浏览器里的网页通过链接或 `window.open` 打开，或由一个程序把地址交给正在运行的 Chrome（在 macOS 上测过；在 Chrome 启动时交给它，地址会被拦下）。程序读不了这样的地址，所以无法在打开前得知页面的版本：本地消息（第 5 节）可以。

去程：

```
<签名页>#r=<base64url(请求)>&z=1&a=<app>
```

- 请求在片段里，永远不会到达服务器。
- `z=1`（可选）：请求经过 `deflate-raw` 压缩。
- `a`（可选）：请求方的 App 标签，`[a-z0-9]{1,32}`。它指明答复交给谁，不说明链接是谁做的：任何人都能写一个链接，`a` 想填什么就填什么（第 2.1 节）。
- 片段应当不超过 8 KB。

回程，是一次顶层跳转：

```
signthis-<app>://sign-result?r=<base64url(答复)>      给了 "a" 时
signthis://sign-result?r=<base64url(答复)>            否则
```

- 请求方注册自己的 scheme `signthis-<app>`。回程地址里再没有别的可以选：网站注册不了这样的 scheme，所以钓鱼站无法通过这条通道收到答复。
- 签名页显示目的地，例如「答复将交给注册为 signthis-vela 的 App」。它无法核实那是哪个 App。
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
- 签名页把这个来源同时显示为请求方和目的地，标明由浏览器核实；它不是该 rpId 的网站时，签名页会说明（第 2.1 节）。
- 收到 `bye`、任一窗口关闭、或 5 分钟没有请求时，会话结束。

**Chrome 扩展**（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 1.3 节）。请求方打开 `chrome-extension://<id>/sign.html#ch=post`。Chrome 为它保留 `window.opener`，签名页消息的 `event.origin` 是 `chrome-extension://<id>`：请求方只接受它钉住的那个源。扩展没有安装时，窗口显示 Chrome 的错误页，收不到 `ready`，所以请求方应当在短时间后放弃。

Safari 扩展没有 `window.opener`，这条通道到不了它。本协议不定义。

### 2.1 谁在请求

签名页不保存请求方名单。它按通道告诉它的，把谁在请求作为事实说明：

| 通道和请求方 | 签单上方 |
| --- | --- |
| postMessage，来自一个 `https` 来源，它的主机是 rpId 本身或其下的名字，按标签逐段比较 | 什么都不加：这样的网站不经过签名页，也能让这些钥匙签名（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 2 节） |
| postMessage，来自其他任何来源（别的网站、`http` 来源、浏览器扩展） | 普通的一行：请求来自这个来源（「请求来自 https://wallet.example。」）；对 `chrome-extension://…`，说明它是一个浏览器扩展。这是浏览器核实过的事实，不是提醒 |
| URL | 一行：任何人都能做出这样的链接；答复交给打开 `signthis-<a>://` 链接的那个 App。没有 `a` 的链接，则说明它没有指明 App |
| 摄像头（第 3.3 节） | 一行：任何人都能给本页看一个码；答复以码显示，谁拍下都能拿到 |
| 粘贴（第 4 节） | 一行：任何人都能给你一段文字来粘贴；答复显示在这里，由你复制 |
| 本地消息（第 5 节） | 一行：这台电脑上的任何程序都能注册为 `dev.signthis.<a>`；答复回到它那里 |

- 这一行是陈述。postMessage 的这一行以普通样式显示：来源经浏览器核实，而且一个网站上的钱包可能正当地请求另一个网站的通行密钥（`wallet.example` 上的钱包请求 `signthis.example` 的通行密钥）。其他通道的这一行以提醒的样式显示：任何人都能做出链接、出示动态码、给出文本或注册宿主。它不是需要确认的一项（SPEC 第 4 节），也不说明请求是否诚实：该 rpId 的网站可能转交一个不是它写的请求（SPEC 第 1 节，`claims`），别的来源也可能是诚实的。
- 来源照常按浏览器报告的显示（第 2 节）。
- 在摄像头和粘贴通道上，没有任何东西告诉页面请求是谁做的。页面只说明通道，从不说出请求方；请求对自己的说法（`claims`，例如 `requester`）照常作为说法显示在签单下方（SPEC 第 4 节）。
- 在 `localhost` 上开发时，同一条规则作用于主机名：主机是 `localhost` 的来源，就是 rpId `localhost` 的网站，`http` 也算。
- 在 Chrome 扩展里，rpId 是使用者的设置（见 [DEPLOY.zh.md](DEPLOY.zh.md) 第 2 节），对请求所用的那个 rpId，规则相同。

## 3. Lumen Code

[Lumen Code](https://github.com/mondaylabsltd/lumen-code/blob/main/docs/PROTOCOL.md) 把数据从屏幕传到摄像头：一方显示动态码，另一方拍下它。不联网，不配对。

页面在三处用它：

| 用途 | 页面显示 | 页面拍摄 |
| --- | --- | --- |
| 用 AirKeys 签名（第 3.2 节） | 发给手机的消息 | 手机回的简短答复 |
| 请解释器来解释（SPEC 第 4.1 节） | 请求，`signthis-request.json` | 不拍 |
| 来自另一台设备的请求（第 3.3 节） | 答复，`signthis-answer.json` | 请求，`signthis-request.json` |

所以页面发送的文件大小不限，接收的只有很小的文件。收到的文件超过 64 KiB（给抗量子算法的公钥和签名留出空间，也足够容纳 EXAMPLES.zh.md 里任何请求的许多倍），或不是它正在等的那个文件，页面就丢弃。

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

### 3.3 来自另一台设备的请求

用于另一台设备上能显示并拍摄 Lumen Code 的请求方，例如一个手机 App 通过电脑上的浏览器或 Chrome 扩展签名。一次一个请求。

**请求**是一个文件名恰好为 `signthis-request.json` 的 Lumen Code 文件，内容是请求的字节（SPEC 第 1 节）：也就是页面给解释器看的那个文件（SPEC 第 4.1 节）。可以像任何文件一样使用 Lumen Code 自己的压缩；没有别的压缩（没有 `z`）。

**答复**是文件名为 `signthis-answer.json` 的文件，内容是答复的字节（SPEC 第 6 节），按第 3.1 节显示。

页面在没有请求时打开：

1. **提供扫描**，在浏览器有摄像头时：「扫描请求」是没有请求时那一屏的主按钮；在 Chrome 扩展里，是 Chrome 允许它使用设置中每个 rpId 之后设置页的主按钮。只有使用者的点击才会打开摄像头。
2. **拍摄**，逐个判断完整收到的文件：

   | 文件 | 页面 |
   | --- | --- |
   | 文件名不是 `signthis-request.json` | 说明这不是请求，丢弃，继续拍 |
   | 超过 64 KiB | 说明它太大，继续拍。Lumen Code 的接收方从描述符就拒绝它，不等收完 |
   | `signthis-request.json` | 关闭摄像头。内容就是请求 |

   5 分钟内没有收到完整的请求，摄像头关闭；使用者可以再扫一次。
3. **处理请求**，和任何通道来的请求一样（SPEC 第 3–5 节）。读不了的请求答复 `malformed`，针对别的 rpId 的答复 `wrong_rp`，以此类推：拍到的每个请求都有答复。
4. **显示答复**，答复一产生就占满整个窗口，直到使用者关掉它。下面那一屏说明答复是给请求方拍的码，在页面打开期间可以再次显示，并提供扫描下一个请求。

- 谁在请求：浏览器无法得知是谁显示了这个码。页面说明任何人都能给它看一个码，答复以码显示，谁拍下都能拿到（第 2.1 节）。
- 请求方拍下答复，只在它的 `id` 正在等待、`requestHash` 是它所显示请求的哈希时才接受（SPEC 第 6 节）；其他文件一律丢弃。拍到别人答复的设备一无所获：答复不含秘密，也只回答那一个请求。
- 使用者可能在请求方拍到答复之前就关掉了它。请求方应当自己超时，也可以再显示一次同一个请求：页面会再答复一次。

## 4. 粘贴

最后的办法，给用不了其他任何通道的请求方：它把请求以文字交给使用者，使用者粘贴进页面，再把答复复制回去。页面只在没有请求时提供它，排在其他方式之后，绝不和主按钮并列。

**请求的文字：**

```
-----BEGIN SIGNTHIS REQUEST-----
ewogICJ2IjogMSwKICAiaWQiOiAiMHg1YzFmMGUyYTliN2Q0YzNlOGY2YTFiMmMz
…
-----END SIGNTHIS REQUEST-----
```

- 第一行和最后一行正是这两行。中间是请求字节的 base64url（RFC 4648 第 5 节），不带填充，每行长度不限；请求方应当每 64 个字符换一行。
- 会被忽略的：每行两端的空格和制表符、换行（LF 或 CR LF）、第一行之前和最后一行之后的空行。别的都不忽略：前面、中间、后面都不能有其他文字。
- 不压缩。
- 它一眼就能和地址区分开：它不是 URL，也不含 `:`、`/`、`?` 或 `#`。

**答复的文字**相同，换成 `SIGNTHIS ANSWER`：答复字节的 base64url，每行 64 个字符，最后一行后面没有换行。[EXAMPLES.zh.md](EXAMPLES.zh.md) 给出了同一个请求的这两段文字，`vectors/channels.json` 给出了下表的各种情况。

页面怎样处理粘贴进来的内容：

| 文字 | 页面 |
| --- | --- |
| 第一行不是 `-----BEGIN SIGNTHIS REQUEST-----`，或最后一行不是 `-----END SIGNTHIS REQUEST-----`：别的文字、一个地址、一个链接、一个答复、复制不全的内容 | 说明这不是 SignThis 请求，然后等待。不作任何答复 |
| 请求超过 2,097,152 个字符，或它的字节超过 1 MiB | `malformed` / `too_large` |
| 请求中间有一行不是 base64url，或无法解码 | `malformed` / `bad_base64url` |
| 能解码的请求 | 就是请求（SPEC 第 3–5 节） |

- 谁在请求：页面说明任何人都能给你一段文字来粘贴，答复显示在这里，由你复制（第 2.1 节）。
- 答复一产生就以文字显示，「复制」是主按钮。请求方只在它的 `id` 正在等待、`requestHash` 对得上时才接受（SPEC 第 6 节）。
- 页面只读粘贴进它自己输入框的内容，从不读取剪贴板。

## 5. 本地消息

用于桌面 App 和 Chrome 扩展（[DEPLOY.zh.md](DEPLOY.zh.md) 第 1.3 节）：放不进地址的大请求（第 1 节要求不超过 8 KB），以及必须在发请求之前得知页面版本的 App。一个会话可以有多个请求，按顺序答复。

网页没有本地消息。在网页部署上用 `#ch=native` 打开时，页面答复 `unsupported` / `no_native_messaging`，只显示在页面上，和它答复一个读不了的片段一样。

**宿主。** 使用这条通道的 App 安装一个名为 `dev.signthis.<app>` 的本地消息宿主，`<app>` 是它在第 1 节的标签，`[a-z0-9]{1,32}`。宿主的清单允许扩展的来源（[DEPLOY.zh.md](DEPLOY.zh.md) 第 1.3 节）。页面连接时 Chrome 启动宿主，页面关闭时 Chrome 关闭连接。

去程：

```
chrome-extension://<id>/sign.html#ch=native&a=<app>
```

片段只含 `ch=native` 和 `a`，别的都不能有。`a` 超出字符集时没有宿主可以答复：答复只显示在页面上。

**权限。** `nativeMessaging` 是可选权限：安装时什么都不授予。第一次使用这条通道时，页面先问使用者，使用者点击后 Chrome 也会问（英文界面的提示是「Communicate with cooperating native applications」）。任一方拒绝，就没有连接，什么都不发送；页面会说明。授予之后 Chrome 会保留它，页面一打开就连接。

**消息**，每条是一个 JSON 对象，用 Chrome 的分帧（一个按本机字节序的 32 位长度，然后是这么多字节的 UTF-8 JSON）：

```js
// 签名页 → 宿主，一连上就发：页面先说明自己的版本和 rpId
{ signthis: "ready", v: 1, version: "0x<H>", rpId: "example.com" }
// 宿主 → 签名页
{ signthis: "request", request: "<请求 JSON，字符串>" }
// 签名页 → 宿主
{ signthis: "response", response: "<答复 JSON，字符串>" }
// 宿主 → 签名页，结束会话
{ signthis: "bye" }
```

- `version` 是页面的 `signer.version`（SPEC 第 6 节），是一个标签。`rpId` 是扩展设置中的第一个 rpId（[DEPLOY.zh.md](DEPLOY.zh.md) 第 2 节），也就是没写 rpId 的请求所用的那个；读不到设置时为 `""`。请求也可以写设置中的其他 rpId。宿主的 App 不接受这个版本或这个 rpId 时，宿主只发 `bye`，由 App 告诉使用者原因：请求永远不会到达 App 会拒绝的页面。
- 宿主在 `ready` 之前什么都不发，只有它的 App 为这条连接准备好了请求时才发请求。任何人都能用这个片段打开页面，Chrome 随之启动宿主；App 没在等的连接，得到的是 `bye`。
- 请求以字符串传递，这样 `requestHash` 才定义在确切的字节上：这个字符串的 UTF-8。
- `request` 消息恰好有这两个成员，`request` 是字符串；否则答复 `malformed` / `bad_message`。`signthis` 不是字符串或是别的词的消息，一律忽略。
- 请求方按 `id` 找到待答复的请求。

**上限。** 宿主发来的消息大于 1 MiB（1,048,576 字节的 JSON）时，Chrome 拒收并关闭连接。所以这条通道上的请求最多是一条消息放得下的大小：1 MiB，减去外层信封和字符串的转义。页面发出的消息是答复，远低于 Chrome 的 64 MiB。

**会话结束**的几种情形：

| 发生了什么 | 页面 |
| --- | --- |
| `bye` | 结束会话，关闭连接 |
| 5 分钟没有请求，也没有未答复的请求 | 同上 |
| 宿主关闭连接，或 Chrome 关闭它：宿主退出、消息太大、分帧错误 | 结束会话。仍在屏幕上、尚未确认的请求被撤回：页面说明 App 已经离开，没有签名任何内容。之后才产生的答复发不出去，显示出来供复制 |
| 没有安装这个名字的宿主（Chrome：「Specified native messaging host not found.」） | 说明这台电脑上没有注册为 `dev.signthis.<app>` 的程序。什么都没发送 |
| 宿主的清单不允许这个扩展（「Access to the specified native messaging host is forbidden.」） | 说明 `dev.signthis.<app>` 不接受这个扩展。什么都没发送 |
| 使用者关闭页面 | Chrome 关闭连接，宿主读到输入结束。没有答复 |

- 谁在请求：Chrome 为 `dev.signthis.<app>` 启动的那个程序。它是哪个程序，页面无法核实：使用者运行的任何程序都能安装这个名字的宿主。页面写出这个名字，标为未核实，并说明答复回到它那里（第 2.1 节）。
- 请求的 rpId 不是扩展的 rpId 之一时，在连接上答复 `wrong_rp`，和其他答复一样。
