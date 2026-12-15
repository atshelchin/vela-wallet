# SignThis 部署 v2

SIGNTHIS-PROTOCOL-002 的一部分（见 [SPEC.zh.md](SPEC.zh.md) 的状态说明）。它与 v1 只差一条规则：网页只为自己的主机名签名（第 2 节）。

> 本文是 [DEPLOY.md](DEPLOY.md) 的中文译本。两者不一致时以英文版为准。

签名页的字节怎样发布才能被核对、部署用哪个 rpId、整套设计保护什么和不保护什么。协议本身见 [SPEC.zh.md](SPEC.zh.md)。

**用你自己的域名。** signthis.dev 只是演示。passkey 属于它的 rpId，谁控制那个域名，谁就能放一个页面，让这些钥匙签名。只有在你控制的域名下，passkey 才真正握在你自己手里：把页面部署在那里（第 1.2 节），或者安装 Chrome 扩展（第 1.3 节），把那个域名加入它的 rpId（第 2 节）。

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

同样的三个文件既在网页上运行，也在扩展里运行。页面在运行时自己判断身处哪里。

### 1.2 网页部署

- 每个版本发布在 `<base>/b/<H>/`，永不改变。它的脚本和样式表以 `Cache-Control: immutable` 提供。`sign.html` 以 `no-cache` 提供：浏览器每次都向服务器再确认一次，得到一个简短的“未修改”答复，这样途中被改动过的副本不会一直留在那个浏览器里。
- 每个响应都带 `Cache-Control: no-transform`：主机前面的网络不得改动任何一个字节。有的网络会为自己的统计往每个页面里加一段脚本（Cloudflare 的 Web Analytics 在域名上开启时就是这样）。页面的 CSP 不会让这样的脚本运行，但浏览器收到的字节就不再是被哈希的那些字节了。这类功能在该主机上也应当关闭。
- 没有任何地址表示「可以签名的最新版」。`<base>/` 只是索引。
- `<base>/releases.json` 列出每个版本：`H`、三个文件名、源码 commit、日期、是否已撤销，以及 `protocol`，即它实现的规则的标识（`SIGNTHIS-PROTOCOL-002`；没写的版本实现 `SIGNTHIS-PROTOCOL-001`）。两者的消息相同；请求方凭 `H` 分辨页面遵循哪套规则：打开页面之前它核对 `H`（第 1.5 节），应答里的 `signer.version` 也报出它。
- 每个路径必须带 `Content-Security-Policy: frame-ancestors 'none'` 和 `X-Frame-Options: DENY`。这两项无法在页面内部设置。
- `<base>/b/` 和 `releases.json` 必须带 `Access-Control-Allow-Origin: *`，这样网页请求方才能取到某个版本并核对它的哈希。
- 页面不得带会禁用摄像头的 `Permissions-Policy`：页面要用摄像头拍 AirKeys 的答复和来自另一台设备的请求（[CHANNELS.zh.md](CHANNELS.zh.md) 第 3 节）。
- 页面不得带 `Cross-Origin-Opener-Policy`：它会切断页面与打开它的页面之间的联系，postMessage 通道就不能用了。

**页面怎样知道自己的 `H`。** `H` 没法写进页面而不改变页面，页面也不能去取自己。页面用固定的模板，加上它自己的 `<script>` 和 `<link>` 的文件名与 `integrity` 值，重建出 `sign.html` 的文本，再对它求哈希。所以 `signer.version` 只是一个标签：一个被改过、但加载同一份脚本的 `sign.html`，报出的仍是原来的 `H`。

**部署你自己的。**

1. 用钉死版本的 Bun（`package.json` 里的 `packageManager`）构建：`bun run build`。它不接受属于某个部署的选项（第 1.6 节）。选项：`--outdir <目录>`（默认 `dist/`）；`--no-site`（见下）；`--explainer <https 源>`（默认 `https://elume.dev`；它被编译进脚本，换一个解释器就是另一个 `H`，是一个自己的版本，而不是某个发布的副本）；`--page-origin`，只影响本仓库的演示站，从不改变 `H`。
2. 上传 `b/<H>/`（那三个文件）和 `releases.json`。产物里的其余部分（`index.html`、`docs/`、`s/`）是本仓库的站点，用不到；`--no-site` 会把它略去。部署也可以把它一起提供：它的文件同样在每个主机上都相同。只要主机不是 `signthis.dev`，站点的脚本就会在它绘制的页面的顶栏下方、以及首页讲域名的那一节里说明：这是部署在该主机上的一份，不是官网。它的演示打开的是这份部署自己的签名页，并以主机名作为 rpId：在那里创建的 passkey，是该主机名下真实的 passkey。
3. 每个文件都按它的原路径提供，包括 `sign.html`，不能重定向到去掉 `.html` 的路径：请求方会从别的来源读取 `…/b/<H>/sign.html`，重定向会让这项核对失败。Cloudflare Pages 总是把 `.html` 重定向掉，所以不合适；用 Cloudflare Worker 以 `html_handling: "none"` 提供这些文件则可以（本仓库的 `wrangler.jsonc`）。
4. 按上面的要求设置响应头。构建会把它们写进 `_headers`（Cloudflare 静态资源和 Netlify 的格式）；换别的主机，就设置同样的几项。
5. rpId 是主机名（第 2 节）。所以页面能用到哪些 passkey，由主机决定：把页面放在应当使用其 passkey 的那台主机上，一次选定。换一台主机就是另一套钥匙。
6. 把应当接受的 `H` 告诉使用它的钱包（第 1.5 节）。

### 1.3 Chrome 扩展部署

- 扩展包含同样的三个文件，**逐字节相同**，所以 `H` 相同。
- 除此之外只有 `manifest.json` 和图标。设置是 `sign.html` 里的一个视图。
- 扩展包不含后台脚本、内容脚本或远程代码。

**其他扩展改不了它的页面。** 2026-11-28 在 Chromium 159 上测过，用的是一个持有 `<all_urls>`、`scripting` 和 `debugger` 权限的测试扩展。对网页主机上的页面，它的每一种手段都生效：隔离环境里的内容脚本、在文档开始时注入主环境的内容脚本（它在页面自己的脚本之前运行）、`chrome.scripting.executeScript` 和 `insertCSS`，以及 `chrome.debugger`。对 `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html`，它的内容脚本没有运行，`chrome.scripting` 和 `chrome.debugger` 都被拒绝，报错为 "Cannot access a chrome-extension:// URL of different extension"。这是扩展存在的主要理由（第 3 节）。没有测过：其他浏览器，不论是否基于 Chromium。挡不住的：别的扩展仍然可以把标签页从这个页面导航走、关掉它，或者给它截图。

它的 `manifest.json`（Manifest V3）只要尽可能少的东西：

| 键 | 值 | 为什么 |
| --- | --- | --- |
| `permissions` | `storage` | 保存 rpId 列表（`chrome.storage.local`）。安装时没有警告 |
| `optional_host_permissions` | `https://*/*` | 让页面能在一次点击里，为它的每个 rpId 申请正好的 `https://<rpId>/*`（第 2 节）。安装时什么也不授予 |
| `optional_permissions` | `nativeMessaging` | 让页面能和桌面 App 的宿主通信（[CHANNELS.zh.md](CHANNELS.zh.md) 第 5 节），在某个 App 第一次使用时经一次点击申请。安装时什么也不授予 |
| `web_accessible_resources` | `sign.html`，对所有站点 | 请求方要打开它（见 CHANNELS.zh.md）。脚本和样式表不必列出 |
| `content_security_policy.extension_pages` | 第 1.1 节的策略，加上 `frame-ancestors 'none'` | 任何站点都不能用框架嵌入它 |
| `action.default_popup`、`options_ui` | `sign.html` | 工具栏图标和扩展的「选项」都会在标签页里打开设置 |
| `minimum_chrome_version` | `122` | 第一个允许扩展使用网页 rpId 的 Chrome |
| `key` | `extension.pub` 里的公钥 | 固定扩展 ID（见下） |

**构建。** `bun run build:extension` 写出 `dist/extension/` 和 `dist/signthis-extension.zip`（同样的文件，打成一个包），并打印扩展 ID。选项：`--outdir`、`--explainer`（同第 1.2 节：要和网页构建一致，`H` 才相同）、`--version`、`--key`（代替 `extension.pub`）。`bun run build` 会清空 `dist/`，所以在它之后再构建扩展。

**扩展 ID。** 源 `chrome-extension://<id>` 会写进每一份 `clientDataJSON`，也是请求方钉住的东西，所以安装同一个发布版的每个人都必须得到同一个 ID。Chrome 由公钥推出 ID：公钥字节（DER SubjectPublicKeyInfo）的 SHA-256，取前 16 个字节，每个十六进制数字写成一个字母，`0`–`f` 对应 `a`–`p`。

| 安装来源 | ID 来自 |
| --- | --- |
| Chrome 应用商店 | 商店为该条目分配的密钥 |
| 一个文件夹，manifest 里有 `key` | 那个公钥 |
| 一个文件夹，没有 `key` | 文件夹的路径：每台机器都不同 |

所以一个发布版必须带上公钥。SignThis 的公钥是本文件旁边的 `extension.pub`（DER SubjectPublicKeyInfo 的 base64，一行，RSA 2048），它的发布版 ID 是 **`akjipodoldpmankbgdefhiljmfjeemhl`**。仓库里只有公钥；私钥由所有者另行保管。从文件夹加载只需要公钥；私钥只在签 `.crx` 时才用得到。要以自己的 ID 部署一个分支，用 `openssl`（Mac 自带）生成一对密钥，并替换 `extension.pub`：

```sh
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out extension-key.pem   # 私钥：永远不进仓库
openssl pkey -in extension-key.pem -pubout -outform DER | base64 > extension.pub     # 公钥：提交这个
base64 -d -i extension.pub | openssl dgst -sha256 -binary | head -c 16 | xxd -p | tr 0-9a-f a-p   # 它的 ID
```

**ID 证明什么。** 它指明的是使用者选择加载的那个扩展，而不是扩展的字节。`key` 是公开的，Chrome 也不核对文件夹里的 `key` 属于谁：任何人都能用同一个 `key` 构建一个不同的扩展包，在自己的浏览器里以同一个 ID 加载。证明字节的是 `H`：扩展包逐字节包含网页构建的三个文件，构建可复现（第 1.4 节），任何人都能重新构建发布版并比对；请求方也可以取回 `chrome-extension://<id>/sign.html`，把它的 SHA-256 和自己接受的 `H` 比对（第 1.5 节）。

**从文件夹安装。**

1. 运行 `bun run build:extension`，或解开一个发布版的 zip。
2. 打开 `chrome://extensions`，打开「开发者模式」，选「加载已解压的扩展程序」，选中 `dist/extension`。
3. 点工具栏图标。`sign.html` 在标签页里打开，显示 rpId：在你更改之前是 `getvela.app` 和 `signthis.getvela.app`（第 2 节）。
4. 选「允许 getvela.app, signthis.getvela.app」，或者加一个你控制的域名。Chrome 随后会请你允许扩展「读取和更改你在这些域名上的数据」。这是 Chrome 对它所要求的权限的说法，有了它扩展才能使用那个域名的 passkey：页面不发出任何网络请求（它的策略禁止），扩展包里也没有能读取网站的脚本。

**Chrome 应用商店。** SignThis 不在那里发布：发布版从文件夹安装，ID 就是上面那个。（商店里的条目会用商店密钥对应的 ID。）

**会问使用者什么。** 安装时什么也不问。第一次使用时申请各 rpId 的主机权限。拍 AirKeys 的答复或拍请求时申请摄像头（「SignThis 想要使用可用的摄像头」）。桌面 App 的第一个请求会申请让扩展「与协作的本机应用通信」（英文界面：「Communicate with cooperating native applications」）。

**桌面 App 的宿主**（[CHANNELS.zh.md](CHANNELS.zh.md) 第 5 节）。用本地消息发送请求的 App 安装一个宿主清单，以它的标签命名：

```json
{
  "name": "dev.signthis.example",
  "description": "Example's link to SignThis",
  "path": "/Applications/Example.app/Contents/MacOS/signthis-host",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/"]
}
```

- `name` 是 `dev.signthis.<app>`，`<app>` 是该 App 链接所用的标签（`[a-z0-9]{1,32}`）。`allowed_origins` 写扩展的来源，带结尾的 `/`；分叉版本自己的 id 是另一个来源。
- `path` 是宿主程序，绝对路径。Chrome 启动它时把调用方的来源 `chrome-extension://<id>/` 作为第一个参数，并通过它的标准输入和输出通信。宿主应当检查这个参数。
- 文件名为 `dev.signthis.<app>.json`，放在 Chrome 为这位使用者准备的宿主目录里：macOS 上是 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/`，Linux 上是 `~/.config/google-chrome/NativeMessagingHosts/`；Windows 上是注册表键 `HKEY_CURRENT_USER\Software\Google\Chrome\NativeMessagingHosts\dev.signthis.<app>`，其默认值为文件路径。Chrome 在它所用配置目录下的 `NativeMessagingHosts` 文件夹里查找，所以用 `--user-data-dir` 启动的浏览器有自己的这个文件夹。
- 2026-11-29 在 macOS 上用 Chromium 159（Playwright 的构建，无界面模式）测过，使用一次性的配置目录，并把测试宿主 `dev/native-host.ts` 放在它的文件夹里：页面先说明自己的版本；300 字节和 900 KB 的请求都在连接上得到答复；宿主发来超过 1 MiB 的消息、宿主退出、没有这个名字的宿主、宿主清单写的是别的扩展、页面关闭，结果都和 CHANNELS.zh.md 第 5 节所写一致。页面自己在 Chrome 之前问的那一步，用原样构建的扩展包试过；Chrome 自己的提示在无界面浏览器里无法应答，所以其余步骤用了一个在安装时就授予 `nativeMessaging` 的清单副本（页面的三个文件不变）。没有测过：Chrome 的提示本身、Windows、Linux、系统级目录、其他浏览器。

### 1.4 可复现构建

- 源码是 TypeScript，没有第三方包。构建只用一个钉死版本的 Bun。
- 不压缩，不混淆。产物应当能和源码并排对照着读。
- 同一个 commit 在任何机器上必须得到相同的 `H`，以及相同的扩展包和 zip。

### 1.5 请求方做什么

- 请求方内置一份它接受的 `H` 列表，只打开这些版本。
- 打开网页部署之前，它应当取回 `<base>/b/<H>/sign.html`，核对其 SHA-256 等于 `H`。
- 对扩展，它钉住源 `chrome-extension://<id>` 和它接受的 `H`。它可以在自己的页面里取回 `chrome-extension://<id>/sign.html`，核对其 SHA-256。这证明装的是哪个版本；不证明扩展包里还有什么，也不证明它从哪里来。
- 使用者可以把解开的扩展包和同一 commit 的构建逐个文件比对。

### 1.6 只有一种构建

构建只有一种，每个部署提供的都是它。部署是某个发布的文件的副本，即 `b/<H>/` 和 `releases.json`，按第 1.2 节的规则提供；它不是一份自己的构建。所以提供同一个发布的每台主机上，`H` 都相同，扩展里也相同（第 1.3 节）。

文件里没有任何东西取决于它们放在哪里。在网页上，rpId 来自主机（第 2 节）。谁在请求，按通道告诉页面的来说明，不去查名单（见 [CHANNELS.zh.md](CHANNELS.zh.md) 第 2.1 节）。

任何人都可以把一个部署和另一个部署比对，或和自己构建出的发布比对（第 1.4 节）：从每一处取回 `<base>/b/<H>/sign.html`，计算它的 SHA-256。哈希相同就是同一个页面，因为 `sign.html` 钉住了它的脚本和样式表（第 1.1 节）。

换一个解释器（`--explainer`）构建，`H` 就不同。那是另一个版本，不是某个发布的副本。

**Vela 的副本。** `deployments/getvela.wrangler.jsonc` 在 `https://signthis.getvela.app` 提供普通的构建。在本目录（`services/signthis`）下：

```sh
bun run build.ts --outdir out
wrangler deploy --config deployments/getvela.wrangler.jsonc
```

Wrangler 从配置文件所在的文件夹解析其中的路径，所以 `deployments/getvela.wrangler.jsonc` 写的是 `../out`，也就是 `wrangler.jsonc` 部署到 `signthis.dev` 的同一个目录。页面在 `https://signthis.getvela.app/b/<H>/sign.html` 提供，`H` 与 `signthis.dev` 上的相同。Vela 的新 passkey 属于 `signthis.getvela.app`，也就是这台主机本身，所以页面用它们签名。针对 `getvela.app`（Vela 早先 passkey 的 rpId）的请求，在那里问任何东西之前就被拒绝：那些 passkey 在扩展里签名（第 2 节）。

## 2. rpId

| 部署 | rpId | `clientDataJSON.origin` |
| --- | --- | --- |
| 网页 | 主机名。写了别的 rpId 的请求一律拒绝 | `https://<主机名>` |
| Chrome 扩展 | 扩展的 rpId 之一，这是使用者设置的一个列表：在使用者更改之前是 `getvela.app` 和 `signthis.getvela.app`。请求的 `rpId` 在列表里时用它；请求没有写，则是列表中的第一个 | `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl`（第 1.3 节） |

- **在网页上，页面只为自己的主机名签名。** 没有 `rpId`、或 `rpId` 正好是主机名的请求，为主机名签名。写了任何别的 rpId 的请求，在显示或询问任何东西之前就答复 `wrong_rp` / `rp_id_differs`；写主机所在域名的请求也一样，尽管 WebAuthn 允许页面使用它：`https://signthis.getvela.app` 不为 `getvela.app` 签名。对这样的域名，页面会说明它的 passkey 在 Chrome 扩展里签名。
- **为什么页面拒绝浏览器允许的事。** WebAuthn 允许页面使用自己的主机名，或它的一个可注册后缀。为上级域名签名的页面，会成为通往两套钥匙的路：它主机的，和上级域名的；而上级域名的 passkey，上级域名下的每台其他主机也都能请求。按本协议，网页只用得到一套钥匙，即它主机的。上级域名的 passkey 通过扩展使用，扩展的 rpId 由使用者自己选定（见下文）。（按 v1，即 SIGNTHIS-PROTOCOL-001，网页也为它主机所在的域名签名。）
- **这是页面的规则，不是浏览器的。** 这台主机上的任何其他页面，以及被改动过的页面，仍能请求上级域名的 passkey 签名：浏览器允许。这条规则约束的是固定下来的版本，请求方打开它之前会核对它的 `H`（第 1.5 节），并核对 `signer.rpId`，以及 `authenticatorData` 开头的 rpId 哈希（SPEC 第 6 节）。
- 在扩展里，rpId 从来不是页面的主机名，所以第一屏会说明是谁的 passkey 在签名（SPEC 第 4 节）。
- `clientDataJSON.origin` 是页面自己的来源：网页上是 `https://<主机名>`，扩展里是扩展的来源。请求方接受的是这个来源（SPEC 第 6 节）。
- 这意味着：这台主机及其下任何名字上的每个页面，都能让同一批钥匙签名（见下文）；把页面换到另一台主机，就是换到另一套钥匙。
- `getvela.app` 和 `signthis.getvela.app` 是 Vela Wallet 的域名，它的 passkey 都在这两个域名下。有了这个默认值，Vela 用户可以直接用已有的 passkey 签名，无论属于哪个域名。
- 只有扩展持有的某个主机权限的匹配模式覆盖 `https://<rpId>/` 时，Chrome 才让扩展页面使用网页 rpId（Chrome 122 起）。正好的 `https://<rpId>/*` 覆盖它；覆盖该主机的通配模式也覆盖它，例如 `https://*.getvela.app/*`，它覆盖 `getvela.app` 本身及其下的每个名字。只有上级域名的模式（对 `signthis.getvela.app` 而言的 `https://getvela.app/*`），或只有 rpId 之下某个名字的模式，都不覆盖它。IP 地址和公共后缀永远不被接受。在 Chromium 159 上测得（Vela spec 114）。页面只申请正好的模式，每个 rpId 一个：通配模式还会覆盖那个域名下现在和将来的每台其他主机。
- 页面在一次点击里申请这些权限：使用者允许在用的 rpId 时（尚未允许的那些，在一次 Chrome 提示里）、加入一个 rpId 时，或请求到达而它的 rpId 缺少权限时。对这个请求选择拒绝，答复 `wrong_rp` / `no_host_permission`。
- 在扩展里，请求里的 `rpId` 不是扩展的 rpId 之一，答复 `wrong_rp` / `rp_id_differs`，在申请任何东西之前。读不出的设置等于没有 rpId：`wrong_rp` / `no_rp_id`。在那里页面只为列表中的 rpId 签名，从不采用请求带来的 rpId，也从不自行退回默认值。
- 更改 rpId 是刻意的动作：使用者输入一个域名，看清它，再确认；Chrome 授予它的权限之后才加入，其他 rpId 的权限都不动。移除一个也要确认，并交还它的权限。列表永远不为空。
- 只保存了一个 rpId 的扩展（较早的版本）保留它：列表就是这一个。
- 这个域名不需要提供任何内容，甚至不需要能解析：Chrome 只看扩展有没有权限。`/.well-known/webauthn`、`assetlinks.json` 和 `apple-app-site-association` 都不起作用。
- passkey 属于它的 rpId。**换一个 rpId 就是另一套钥匙。** AirKeys 是例外：它的密钥来自助记词和昵称，在任何 rpId 下都相同（见 [AirKeys PROTOCOL 第 9.1 节](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone)）。
- 同一个 rpId 下，网页部署和扩展使用同一批钥匙。
- **谁能让这些钥匙签名：** 这个域名上的任何页面，以及使用者给了它该域名主机权限的任何扩展。所以控制这个域名的人，无论现在还是域名易主之后，都能放一个页面来请求签名，即使使用者只通过扩展签名。这就是 rpId 必须是你控制的域名的原因。

## 3. 这套设计保护什么，不保护什么

| 威胁 | 防线 | 剩下什么 |
| --- | --- | --- |
| 依赖投毒 | 零运行时依赖；构建只依赖 Bun | Bun 本身；靠可复现构建和独立重建来发现 |
| 服务器上的文件被换 | 按内容寻址的版本；SRI；请求方先核对 `H` | 请求方核对之后，浏览器会再取一次。两次之间被换，网页部署发现不了；扩展不受此影响 |
| 域名被接管 | 无 | 新的持有者可以放任何页面，并让该 rpId 下的钥匙签名，使用者用扩展时也一样。**高价值账户应当把 rpId 设在自己控制的域名上** |
| 所见非所签 | 页面用它显示的值来组装挑战码（SPEC 第 4 节） | — |
| 看见了但看不懂 | 不透明标记和认得的形状（SPEC 第 4 节） | 页面不认得的形状会完整显示，但没有解释。不透明的值会被标出，不会被解码。使用者可以请解释器来解释（SPEC 第 4.1 节） |
| 钓鱼站使用真页面 | 页面显示被签内容和核实过的来源；这个来源不是该 rpId 的网站时，说明请求来自哪里；请求经由任何人都能做出的链接而来时，给出提醒（[CHANNELS.zh.md](CHANNELS.zh.md) 第 2.1 节） | 人仍然可能批准一笔显示得很清楚的恶意交易 |
| 页面被复制到别的主机 | 它只为那台主机的名字签名（第 2 节）：副本用不到别的域名的钥匙，包括上级域名的 | — |
| 另一个 App 注册了同样的 `signthis-<app>` scheme | 请求方验证每一个答复 | 它能截走答复（请求方永远等不到），不能伪造答复 |
| 被注入的页面外泄数据 | CSP 在被哈希的字节里 | — |
| 能改动页面的浏览器扩展 | 网页部署上没有：任何网页都防不了这件事。页面看到自己被改动时会说出来（SPEC 第 4.4 节），但它只看得到一部分改动。扩展的页面不能被其他扩展改动（第 1.3 节） | 在网页部署上，使用者给了该网站访问权限的扩展，可以改动页面显示的内容，也可以替换页面用来请求 passkey 的函数，让 passkey 签下别的东西。它在页面之前运行，而且在同一个环境里，所以页面之后做的任何检查，都不能用来对付存心作恶的扩展。每一个网页钱包都是如此。没有这个风险的地方：Chrome 扩展；手机上系统浏览器的会话，那里不运行桌面扩展；不运行扩展的浏览器配置文件或无痕窗口；还需要一把浏览器之外的钥匙的账户，例如 AirKeys 作为第二个所有者 |
| 用扩展的 ID 装上别的字节 | Chrome 一个 ID 只装一个扩展；加载哪个文件夹由使用者选择 | `key` 是公开的：控制浏览器的人可以用同一个 ID 加载别的字节。ID 不证明字节；请求方可以核对 `H`（第 1.5 节） |
| 网站得知扩展已安装 | — | `sign.html` 对网页可访问，任何页面都能取回它，得知装的是哪个版本 |
| 别人做的、供拍摄的码或供粘贴的文字（[CHANNELS.zh.md](CHANNELS.zh.md) 第 3.3、4 节） | 页面说明任何人都能给它看码或给出文字，并显示签名内容 | 使用者仍可能批准一个显示得清清楚楚、却并非本意的请求 |
| 某个程序以别的 App 的名字安装宿主（[CHANNELS.zh.md](CHANNELS.zh.md) 第 5 节） | 请求方验证每个答复 | 这个程序能以那个 App 的名义发请求并收到答复，但伪造不了答复；使用者运行的程序本来就能读他的文件 |
| 网站用 `#ch=native` 打开扩展 | Chrome 授予权限之前页面会先问；宿主只在它的 App 有请求时才发请求 | Chrome 会启动那个 App 的宿主。网站什么也收不到 |
| 假页面让 AirKeys 签名（[AirKeys PROTOCOL 第 9.9 节](https://github.com/atshelchin/airkeys/blob/main/docs/PROTOCOL.md#9--passkeys--signthis-page--phone)） | 密钥从不接触网络；手机显示 rpId 和哈希的那几位 | AirKeys 签的是它读不懂的哈希，也没有浏览器把它的密钥绑定到域名。使用者拍下的任何页面都能拿到签名，所以页面必须是可信的版本 |

页面无法证明自己没被替换。证明来自页面之外：请求方的核对、扩展包固定的字节、以及任何人都能做的重建。
