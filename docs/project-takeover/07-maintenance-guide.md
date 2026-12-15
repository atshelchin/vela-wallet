> **勘误（2026-09-11，spec 039）**：本文写于 Expo / React Native 应用仍在仓库内的时期。该应用（`src/`、`e2e/`、`modules/`、`plugins/`、`targets/`）及其工具链已在 spec 039（`specs/039-retire-expo-tree/`）退役并删除；文中出现的 `src/**` 路径与 `npm run build:web`、`npx expo …`、`eas build`、`jest`、`playwright` 等根目录命令已不存在。现行实现与命令见 `app-web/vela-wallet` 的 README(`app-ios`、`app-android` 已在 spec 111 D8 删除,`app-desktop` 已在 D9 删除)，以及 `scripts/package.json` 里的工具脚本（根目录不放任何 npm 文件）。正文按原样保留，作为历史记录。

> **勘误(2026-12-06,spec 111)**:iOS / Android 应用、多签、通讯录(联系人)、内置 dApp 浏览器,以及 `ethereum-data`(链信息/代币列表)、`vela-currency`(汇率)、`p256-index`(公钥索引)三个服务均已移除。Vela 现只发 Web 钱包与由它构建、Vela 自行分发的浏览器扩展(不上任何商店;桌面应用也已在同日的 D9 移除);网络信息随构建内置,代币只内置 USDC / USDT(USDT0)/ DAI,价格只来自以太坊主网的 Chainlink;钱包在以太坊上的第一笔交易(激活,账户自付,Vela 不赞助)即是公钥的链上记录,新设备「先填地址」登录,Gnosis 注册表合约只为老钱包只读;语言只剩英文与简体中文。下文凡涉及上述已移除内容(含商店上架、付费下载、原生壳、索引服务恢复链路),均为历史,不是现状——现状见 01 / 02 / 05。

# 07 — 维护指南 (Maintenance Guide)

## 修改任何东西之前

1. `git pull` + 全绿基线:`tsc --noEmit` / `expo lint`(0 errors)/ `jest --ci` / `playwright test`
2. 判断改动落在哪个风险区(下表),按对应验证清单执行
3. 小步提交;money-path 改动必须带回归测试(仓库惯例如此,保持)

## 风险分区与验证要求

### 🔴 红区(错一字节 = 资金/安全事故)

| 模块 | 改动前必读 | 必须验证 |
|---|---|---|
| `safe-transaction.ts`(SafeOp hash/签名编码/MultiSend/initCode) | 03 文档 §2;全部手写无 viem 兜底 | `jest safe-transaction` + parallel space 真实链上小额发送 |
| `approval-guard.ts` | "never unlimited" 是产品承诺;上限 1<<200 / 1<<152 | `jest approval-guard` + e2e approval-guard.spec + clear-signing 场景页 |
| `use-dapp-signing.ts` | 所有新签名路径必须过 `enforceNoUnlimited`(:322,:367)与模拟 | `jest dapp-signing*`(4 个套件)+ e2e parallel-dapp |
| `modules/passkey/` + `modules/vela-passkey/`(原生) | attestation/clientDataJSON 字段顺序是 Safe 合约级约束 | 真机 iOS+Android 创建/签名;`validateCreateClientData` 不许放宽 |
| gas 定价链(`getBundlerGasQuote`/`isQuoteAbusive`/tier) | **bundler 是权威**,钱包 RPC 永不否决报价;Gnosis 是回归高发链 | `jest bundler-service` + Gnosis 真实估算 |
| `tempo.ts` + Tempo 分支 | 报销 transfer 位置/380k 垫值/2× 边际是实测值 | Tempo 测试网真实发送 |

### 🟡 黄区(坏了核心体验)

- `rpc-pool.ts`(评分/封禁):跑 `jest rpc-pool` 两个套件;`vela.rateLimitRpc` 手测 429 静默
- `wallet-api.ts`(余额合并):**失败链绝不清零** —— `jest` merge-by-chain 用例是底线
- `walletpair-transport.ts` / `dapp-connection.tsx`:e2e parallel-dapp + 真实 dApp 连接
- `activity.ts`:pending-at-submit 持久化语义不能破坏(关页不丢交易)
- i18n:新 key ≤3 段深;14 语言全补(缺失会渲染键名);`resources.ts` 记得接 namespace

### 🟢 绿区(UI/文案/文档)

设计语言约束仍在:de-container、hairline 分割、开放式 hero、弱化 $(`docs/DESIGN-LANGUAGE.md`)。动画/手感参考 `feedback_premium_custom_ux`(自定义反馈优于原生默认)。

## 跨仓库耦合(改之前想到另一边)

| 本仓库 | 对端 | 耦合物 |
|---|---|---|
| `parseBundlerUnderfunded`(bundler-service.ts:367) | vela-relay handlers.ts | **错误文案字符串** |
| gas 报价消费逻辑 | vela-relay 报价接口 | `pimlico_getUserOperationGasPrice` 语义/markup |
| 核心 `send.rs` 金库探针分路(spec 098) | vela-relay `GET /v1/treasury/{chainId}` | **状态码语义**:200+`bootstrapNeeded` → 充值单;404 → 到不了,签名前停;503 → 暂时,继续。中继侧规则 `docs/rpc.md` |
| 每个中继请求的 `x-vela-rpc-url` 头(web) | vela-relay `utils/rpc.rs` / `arms/rpc.rs` | 头名、只收公开 https(除非中继设 `VELA_RELAY_ALLOW_PRIVATE_RPC`)、广播不用它 |
| ~~`public-key-index.ts`~~ | ~~p256-index~~ | 已作废:spec 111 移除了索引服务 |
| ~~`.well-known` 两个路由(getvela.app)~~ | ~~iOS entitlements / Android 签名指纹~~ | 已作废:手机应用在 spec 111 移除(官网的 app-link 文件见 01) |
| ~~WalletPair v1 协议实现~~ | ~~WalletPair relay~~ | 已随 Expo 应用退役(见 01) |

## 测试策略

- **单测**(`src/__tests__/`,79 套件):纯逻辑,node env,`__DEV__=true`(fixture seam 需要);新增 money-path 代码 → 必须同 PR 带测试
- **网络集成**:`RUN_NETWORK_TESTS=1 npx jest price-query` —— 只在怀疑链上接口变更时手跑
- **E2E**(Playwright,parallel space):新用户流程 → 新增 spec;断言**必须限定在语义文本/元素**,不要对整页 body 做否定匹配(2026-07-02 的教训,见 04 §P1-5)
- **真机**:passkey/相机/键盘类改动在真实浏览器(含手机浏览器)上手测(原 `docs/NATIVE-LAUNCH-CHECKLIST.md` 已随手机应用在 spec 111 删除)

## 依赖管理

- 锁文件必须提交;`npm audit` critical/high 保持 0(当前基线 11 moderate = expo 工具链,升 expo 大版本时一并消)
- `xlsx` 用的是 SheetJS 官方 CDN tarball(0.20.3,npm registry 版本停更在 0.18.5 有漏洞)——升级时继续用 `https://cdn.sheetjs.com/xlsx-<ver>/xlsx-<ver>.tgz`
- expo SDK 升级是大动作:单独分支,全量真机回归

## 生成物与禁改清单

- `src/constants/build-info.ts`:静态源码,但值由 `app.config.js` 构建时注入(`extra.gitCommit`)——改版本号去 `app.json`/`package.json`,别在这里硬编码
- `android/` `ios/`:部分由 `expo prebuild` + `plugins/with-native-modules.js` 管理;手改原生文件前确认它不会被 prebuild 覆盖(签名配置、Manifest 我们已手改,重跑 prebuild 时需比对 app.json 的 `allowBackup: false` 是否保留了语义)
- `dist/`:构建产物
