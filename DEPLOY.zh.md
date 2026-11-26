# SignThis 部署 v1（草案）

> 本文是 [DEPLOY.md](DEPLOY.md) 的中文译本。两者不一致时以英文版为准。

签名页的字节怎样发布才能被核对、部署用哪个 rpId、整套设计保护什么和不保护什么。协议本身见 [SPEC.zh.md](SPEC.zh.md)。

## 1. 发布与完整性

### 1.1 一个版本是什么

```
sign.html
sign.<sha256>.js
sign.<sha256>.css
```

- 文件名里的 `<sha256>` 是该文件的 SHA-256，64 位十六进制。
- `sign.html` 用子资源完整性（`integrity="sha256-…"`）加载这两个文件。浏览器在运行任何东西之前核对哈希，对不上就不加载。
- `sign.html` 没有内联脚本、没有内联事件处理器、没有其他子资源。图标是内联 SVG，或样式表里的 `data:` URI。
- `sign.html` 在 `<meta>` 元素里声明：

  ```
  default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'
  ```

  带这条策略的页面发不出网络请求：没有 `fetch`，没有 WebSocket，没有远程图片，没有字体。

**版本哈希 `H` 是 `sign.html` 的 SHA-256。** `sign.html` 通过 SRI 锁定了脚本和样式表，所以一个 `H` 确定了全部可执行字节。

### 1.2 网页部署

- 每个版本发布在 `<base>/b/<H>/`，永不改变（`Cache-Control: immutable`）。
- 没有任何地址表示「可以签名的最新版」。`<base>/` 只是索引。
- `<base>/releases.json` 列出每个版本：`H`、三个文件名、源码 commit、日期、是否已撤销。
- 每个路径必须带 `Content-Security-Policy: frame-ancestors 'none'` 和 `X-Frame-Options: DENY`。这两项无法在页面内部设置。
- `<base>/b/` 和 `releases.json` 必须带 `Access-Control-Allow-Origin: *`，这样网页请求方才能取到某个版本并核对它的哈希。
- 页面不得带会禁用摄像头的 `Permissions-Policy`：页面要用摄像头拍 AirKeys 的答复。
- 页面不得带 `Cross-Origin-Opener-Policy`：它会切断页面与打开它的页面之间的联系，postMessage 通道就不能用了。

**页面怎样知道自己的 `H`。** `H` 没法写进页面而不改变页面，页面也不能去取自己。页面用固定的模板，加上它自己的 `<script>` 和 `<link>` 的文件名与 `integrity` 值，重建出 `sign.html` 的文本，再对它求哈希。所以 `signer.version` 只是一个标签：一个被改过、但加载同一份脚本的 `sign.html`，报出的仍是原来的 `H`。

### 1.3 Chrome 扩展部署

- 扩展包含同样的三个文件，**逐字节相同**，所以 `H` 相同。
- 除此之外只有 `manifest.json` 和图标。设置是 `sign.html` 里的一个视图。
- 扩展包不含后台脚本、内容脚本或远程代码。

### 1.4 可复现构建

- 源码是 TypeScript，没有第三方包。构建只用一个钉死版本的 Bun。
- 不压缩，不混淆。产物应当能和源码并排对照着读。
- 同一个 commit 在任何机器上必须得到相同的 `H`。

### 1.5 请求方做什么

- 请求方内置一份它接受的 `H` 列表，只打开这些版本。
- 打开网页部署之前，它应当取回 `<base>/b/<H>/sign.html`，核对其 SHA-256 等于 `H`。

## 2. rpId

| 部署 | rpId | `clientDataJSON.origin` |
| --- | --- | --- |
| 网页 | 部署的主机名 | `https://<主机名>` |
| Chrome 扩展 | 安装者在扩展里设置的域名 | `chrome-extension://<扩展 ID>` |

- 扩展需要该域名的主机权限，并在设置 rpId 时申请。
- 没有 rpId 的扩展对每个请求答复 `wrong_rp`。
- passkey 属于它的 rpId。**换一个 rpId 就是另一套钥匙。** AirKeys 是例外：它的密钥来自助记词和昵称，在任何 rpId 下都相同（见 [AIRKEYS.zh.md](AIRKEYS.zh.md)）。
- 同一个 rpId 下，网页部署和扩展使用同一批钥匙。

## 3. 这套设计保护什么，不保护什么

| 威胁 | 防线 | 剩下什么 |
| --- | --- | --- |
| 依赖投毒 | 零运行时依赖；构建只依赖 Bun | Bun 本身；靠可复现构建和独立重建来发现 |
| 服务器上的文件被换 | 按内容寻址的版本；SRI；请求方先核对 `H` | 请求方核对之后，浏览器会再取一次。两次之间被换，网页部署发现不了；扩展不受此影响 |
| 域名被接管 | 无 | 新的持有者可以放任何页面，并让该 rpId 下的钥匙签名。**高价值账户应当用扩展，rpId 设在自己控制的域名上** |
| 所见非所签 | 页面用它显示的值来组装挑战码（SPEC 第 4 节） | — |
| 看见了但看不懂 | 不透明标记和认得的形状（SPEC 第 4 节） | 页面不认得的形状会完整显示，但没有解释。不透明的值会被标出，不会被解码。使用者可以请解释器来解释（SPEC 第 4.1 节） |
| 钓鱼站使用真页面 | 页面显示被签内容和核实过的来源；部署可以限制来源 | 人仍然可能批准一笔显示得很清楚的恶意交易 |
| 另一个 App 注册了同样的 `signthis-<app>` scheme | 请求方验证每一个答复 | 它能截走答复（请求方永远等不到），不能伪造答复 |
| 被注入的页面外泄数据 | CSP 在被哈希的字节里 | — |
| 假页面让 AirKeys 签名（[AIRKEYS.zh.md](AIRKEYS.zh.md)） | 密钥从不接触网络；手机显示 rpId 和哈希的那几位 | AirKeys 签的是它读不懂的哈希，也没有浏览器把它的密钥绑定到域名。使用者拍下的任何页面都能拿到签名，所以页面必须是可信的版本 |

页面无法证明自己没被替换。证明来自页面之外：请求方的核对、扩展包固定的字节、以及任何人都能做的重建。
