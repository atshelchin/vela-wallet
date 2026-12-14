# 简体中文 (zh-CN) — Elume style guide

## 0. Summary for the writer (10 lines max)

1. Write mainland Simplified Chinese, product voice, **你** (never 您), plain and exact. The big exchanges use 您 but Apple CN, ethereum.org and TokenPocket use 你. Elume's rule stays.
2. Quotes are **“ ”** (nested ‘ ’). Never 「」 (the test enforces it), even though TokenPocket and Binance put 「」/【】 around button names.
3. Put one half-width space between Han and Latin letters or digits: 授权 Permit2 动用你的 USDT。Punctuation is full-width.
4. Core terms: 签名 / 签署, 签名请求, 授权, 授权额度, 无上限, 撤销授权, 被授权方, 智能合约, 网络费（Gas）, 交易哈希, 区块浏览器, 助记词, 私钥, 钱包, 代币, 模拟.
5. Never say 安全 / 有风险 / 放心签 / 别签 as a verdict. The natural line is “Elume 不判断你该不该签。”
6. The time label 北京时间 is correct only when the browser zone really is Asia/Shanghai. Otherwise show the browser's own zone, named (section 5).
7. Language menu: write **简体中文** in its own script, next to 繁體中文（台灣） and 繁體中文（香港）. No flags.
8. zh-TW and zh-HK are separate native guides. Never generate them from this file with OpenCC (see their guides).
9. Mainland context: virtual-currency trading services are illegal. Elume explains requests and must not read as a trading or investment pitch.
10. Fonts: `lang="zh-CN"` (or `zh-Hans-CN`) on the root, with a font stack led by PingFang SC / Microsoft YaHei / Noto Sans SC.

## 1. Register and form of address (decision + reason + evidence quotes with URLs)

**Decision: 你, never 您. Neutral, calm, instructional sentences, like a careful colleague.**

The market splits into two voices:

| Voice               | Who uses it                              | Observed                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 您 (service desk)   | Binance, OKX, MetaMask help, Revoke.cash | Binance zh-CN: “无论您是想确认交易是否到账……” (https://www.binance.com/zh-CN/academy/articles/what-is-etherscan-and-how-to-use-it) · MetaMask: “切勿分享您的私钥助记词” (https://support.metamask.com/zh-cn/) · OKX: “请务必妥善保管您的助记词和密码，切勿与他人分享，以避免任何损失。” (https://www.okx.com/zh-hans/help/how-do-i-manage-my-wallet-app) · Revoke.cash: “检查并撤销代币授权，保护您的钱包免受漏洞攻击和诈骗侵害。” (https://revoke.cash/zh)             |
| 你 (product / tool) | Apple CN, ethereum.org, TokenPocket      | Apple: “当你给别人看手机屏幕时，锁定 app 功能可以帮你保护手机里的敏感内容。” (https://www.apple.com/cn/privacy/, 88 × 你, 0 × 您) · ethereum.org: “本指南将教你如何查看已允许访问你资金的所有智能合约列表，以及如何取消这些授权。” (https://ethereum.org/zh/guides/how-to-revoke-token-access/) · TokenPocket: “授权是指你允许指定的智能合约，在授权范围内使用你钱包中的某种代币。” (https://help.tokenpocket.pro/cn/security-knowledge/protective-measures/tp-approve) |

Why 你 still fits: Elume is a tool that states facts about one request. It is not a customer-service desk. 您 adds a deferential layer that reads like an exchange or a bank. The well-known wallets that address the user as 你 (TokenPocket) are exactly the products Elume's users sign with. Keep the voice consistent: no mixing 你/您 in one page, and no 亲 or other e-commerce warmth.

Register rules:

- Use declarative sentences that state what happens: “这笔交易会把 100 USDT 转给 0x8c79…b9A9。”
- No exclamation marks in card text. No emoji.
- Do not soften facts with 可能 unless the grade is 推断 or 模拟. Hedging belongs to the grade, not to every sentence.
- Avoid internet slang (韭菜, 梭哈, 上车, 冲). It is common in Chinese crypto communities and destroys credibility here.

## 2. How trusted products in this market write (observed quotes, URLs, what to copy, what to avoid)

**Binance Academy zh-CN** (https://www.binance.com/zh-CN/academy/articles/what-is-etherscan-and-how-to-use-it). This is the closest model: polished, consistent, spaced.

- “交易哈希：该笔交易的唯一标识符”
- “Gas 价格：每单位 Gas 的成本”
- “代币默认按市值从高到低排序。”
- “在 Etherscan 首页的【更多】选项卡下，找到 Token Approval Checker。”
- “每次撤销操作都需要支付一笔小额 Gas 费，因为撤销授权本身也属于以太坊上的一笔交易。”
- “Etherscan 也是其他区块浏览器（如 BscScan）的基础”
- Copy: 交易哈希, 区块浏览器, Gas 费 / Gas 价格, 撤销授权, the spacing. Avoid: 【】 around UI names (Elume uses “ ” or no marks), and 您.

**Binance blog zh-CN** (https://www.binance.com/zh-CN/blog/all/web3-%E9%92%B1%E5%8C%85%E5%AE%89%E5%85%A8%E6%99%BA%E8%83%BD%E5%90%88%E7%BA%A6%E4%BA%A4%E6%98%93%E6%8E%88%E6%9D%83%E9%A3%8E%E9%99%A9-4317275693972329667), quoted through the fetch tool:

- “诈骗者经常会利用无限制授权和未经验证的合约来骗取资金，因此用户务必限制授权，并在不必要时撤销授权。”
- “授权如果不撤销，就会一直有效……”
- Copy the meaning of “一直有效，直到撤销”, which is the same claim as Elume's sample #11.

**MetaMask extension zh_CN UI strings** (https://github.com/MetaMask/metamask-extension/blob/main/app/_locales/zh_CN/messages.json, 4,039 keys):

- approve “批准消费限额”, spendingCap “支出上限”, unlimited “无限制”, spender “支出者”, networkFee “网络费”, gasLimit “燃料限额”, confirmTitleSignature “签名请求”, blockExplorerUrl “区块浏览器 URL”, secretRecoveryPhrase “私钥助记词”, message “消息”, smartAccountUpgradeBannerTitle “切换至智能账户”, estimatedChanges “预计变化”.
- simulationsSettingDescription: “开启后，可在您确认交易或签名前预估余额变化，但不保证最终结果。” This is a good model for how to say a simulation is not a guarantee.
- simulationErrorMessageV2: “我们无法估算燃料。合约中可能存在错误，这笔交易可能会失败。”
- Avoid: 燃料 for gas (a literal translation; Binance and TokenPocket use Gas). Also avoid 支出者 / 消费限额, which are MetaMask-only phrasings that readers do not use.

**MetaMask Help Centre zh-cn** (https://support.metamask.com/zh-cn/). Only the navigation is translated: the revoke article body is still English (https://support.metamask.com/zh-cn/more-web3/learn/how-to-revoke-smart-contract-allowances-token-approvals/). Translated pages use 您 and 私钥助记词: “您的私钥助记词 (SRP)，也称为助记词，是您首次设置 MetaMask 时生成的一组由 12 个单词组成的唯一短语。” and “请记住：MetaMask 无法帮您恢复钱包。” (https://support.metamask.com/zh-cn/start/user-guide-secret-recovery-phrase-password-and-private-keys/). The popular-topics row reads “燃料不足 交易失败 无法提现 代币丢失 忘记助记词”. Language label: “中文 (简体)”.

**TokenPocket help (cn)** (https://help.tokenpocket.pro/cn/security-knowledge/protective-measures/tp-approve):

- “为了提升使用体验，许多 DApp 会默认申请较高甚至无限额度（Unlimited Approval）的授权。”
- “授权本身是正常的链上交互，并不代表资产已经被立即转走。” This is a model of calm, non-alarmist wording.
- “在需要进行检测的钱包地址找到「授权」栏目”: note the 「」 here. Do not copy them.
- Fees: “矿工费（Gas Fee）是用户在区块链网络上执行交易或操作智能合约时支付的费用。” (https://help.tokenpocket.pro/cn/the-basics/what-is-the-miner-fee). 矿工费 is legacy wording from before Ethereum moved to proof of stake. Readers know it, but Elume should say 网络费 / Gas 费.

**OKX zh-hans wallet help** (https://www.okx.com/zh-hans/help/how-do-i-manage-my-wallet-app): “OKX Wallet 是一款非托管且去中心化的多链钱包”, “同时支持助记词导入及地址派生”. Copy 助记词, 非托管.

**Rabby zh-CN** (https://github.com/RabbyHub/Rabby/tree/develop/_raw/locales/zh-CN): “代币授权”, “授权额度”, “取消代币授权”, “合约调用”, “交易模拟结果”, “交易模拟失败”, “批量撤销 Permit2 授权”, “签署类型化数据”, “无限额度”, “交易哈希”. This is the closest product to Elume's domain, so copy its nouns.

**Revoke.cash zh** (https://revoke.cash/zh): the homepage is natural (“撤销不再使用的授权，防止您的资金被擅自动用。”). The Learn section mixes untranslated English titles with “如何撤销代币批准”: 批准 here is an inconsistent leftover beside 授权 elsewhere. Do not mix 批准 and 授权.

**ethereum.org zh** (https://ethereum.org/zh/guides/how-to-revoke-token-access/): “此类平台会要求用户授权使用**无限数量的代币**”, “合约权限没有到期日。”, “点击“连接钱包 (Connect wallet)””. This confirms the “ ” convention and keeping the English UI name in brackets.

**Etherscan**: no Chinese UI. cn.etherscan.com now redirects to etherscan.io (`lang="en"`, observed 2026-11-22). So when Elume links to an explorer, the target page is English. Say “在区块浏览器中查看”, not a Chinese page name.

## 3. Glossary (table: concept | term | mark EN/TR-lit/TRANS | rejected alternatives and why | evidence)

Marks: **EN** = keep the Latin term (Chinese readers write it in Latin letters). **TRANS** = translate. Chinese has no transliteration convention for these terms, so TR-lit is not used.

| Concept                          | Term                               | Mark       | Rejected alternatives and why                                                                                   | Evidence                                        |
| -------------------------------- | ---------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| sign (verb)                      | 签名 (short UI) / 签署 (sentences) | TRANS      | 签字 (pen on paper); 署名 (authorship)                                                                          | MetaMask “签名请求”; Rabby “签署类型化数据”     |
| signature                        | 签名                               | TRANS      | 签章 (seal, legal)                                                                                              | MetaMask                                        |
| signer                           | 签名者                             | TRANS      | 签名方 / 签名人 (fixed rule)                                                                                    | Elume rule                                      |
| signature request                | 签名请求                           | TRANS      | 签名申请                                                                                                        | MetaMask confirmTitleSignature                  |
| approve                          | 授权                               | TRANS      | 批准 (MetaMask, Revoke.cash Learn): reads as a bureaucratic “approve a request”                                 | Binance, TokenPocket, Rabby                     |
| approval / allowance             | 授权 / 授权额度                    | TRANS      | 消费限额, 支出上限 (MetaMask only)                                                                              | Rabby “授权额度”; Binance                       |
| unlimited                        | 无上限                             | TRANS      | 无限制 (vaguer); 无限 (fine in tags, too short in sentences)                                                    | ethereum.org “无限数量的代币”; Rabby “无限额度” |
| up to / at most                  | 最多                               | TRANS      | 不超过 (fine in legal text, stiff in UI)                                                                        | —                                               |
| at least                         | 至少                               | TRANS      | 不低于 (acceptable for amounts)                                                                                 | —                                               |
| about (≈)                        | 约                                 | TRANS      | 大约 (too loose for a number)                                                                                   | —                                               |
| revoke                           | 撤销授权 / 收回（授权）            | TRANS      | 取消授权 (Rabby uses it; acceptable synonym, but pick one per screen); 撤回 (sounds like withdrawing a message) | Binance “撤销授权”; Rabby “取消代币授权”        |
| spender                          | 被授权方                           | TRANS      | 花费方 (fixed rule), 支出者 (MetaMask)                                                                          | Elume rule; TokenPocket “授权对象”              |
| recipient                        | 收款方 / 接收方                    | TRANS      | 收件人 (email)                                                                                                  | Binance “接收方地址”                            |
| sender                           | 发送方                             | TRANS      | 寄件人                                                                                                          | Binance “发送方地址”                            |
| owner                            | 持有者 / 所有者                    | TRANS      | 主人                                                                                                            | Binance blog “所有者”                           |
| operator                         | 操作方（NFT 授权对象）             | TRANS      | 运营商 (telecom/business)                                                                                       | unverified, no market source                    |
| contract / smart contract        | 合约 / 智能合约                    | TRANS      | 智慧合约 (Taiwan form)                                                                                          | all sources                                     |
| call (noun)                      | 调用                               | TRANS      | 呼叫 (Taiwan form)                                                                                              | Rabby “合约调用”                                |
| function                         | 函数                               | TRANS      | 功能 (ambiguous)                                                                                                | —                                               |
| call data                        | 调用数据（calldata）               | TRANS+EN   | 输入数据 (Etherscan's “Input Data” is fine when quoting the explorer)                                           | —                                               |
| simulate / simulation            | 模拟                               | TRANS      | 预执行 (Rabby internal), 仿真 (engineering)                                                                     | Rabby “交易模拟结果”                            |
| re-run (mined tx)                | 重新运行                           | TRANS      | 重放 (replay attack connotation)                                                                                | Elume                                           |
| test run                         | 试运行                             | TRANS      | 测试                                                                                                            | —                                               |
| fact / claim / inference         | 事实 / 声明 / 推断                 | TRANS      | 断言 (logic), 猜测 (too weak)                                                                                   | Elume                                           |
| undetermined / inconclusive      | 无法确定 / 不确定                  | TRANS      | 未知 (means “unknown”, OK for a field value only); never 无                                                     | MetaMask “未知”                                 |
| not modelled                     | 未纳入模拟                         | TRANS      | 未建模 (jargon)                                                                                                 | —                                               |
| verified / checked               | 已核实 / 已检查                    | TRANS      | 已认证 (implies certification)                                                                                  | —                                               |
| “node says”                      | 节点所称                           | TRANS      | 节点显示 (sounds verified)                                                                                      | Elume                                           |
| batch of calls                   | 一批调用 / 批量调用                | TRANS      | 打包交易                                                                                                        | Rabby “批量撤销”                                |
| user operation                   | 用户操作（UserOperation）          | TRANS+EN   | —                                                                                                               | Elume                                           |
| smart account                    | 智能账户                           | TRANS      | 智能钱包 (a product category)                                                                                   | MetaMask “切换至智能账户”                       |
| account                          | 账户                               | TRANS      | 帐户 (Taiwan form), 账号 (login name)                                                                           | MetaMask, Binance                               |
| address                          | 地址                               | TRANS      | —                                                                                                               | all                                             |
| delegate / delegation (EIP-7702) | 委托                               | TRANS      | 代理 (proxy meaning)                                                                                            | Rabby “撤销 EIP-7702 委托”                      |
| order / fill                     | 订单 / 挂单 / 成交                 | TRANS      | —                                                                                                               | Elume                                           |
| permit (Permit2 signature)       | Permit 签名 / Permit2 授权         | EN+TRANS   | 许可 (MetaMask, vague)                                                                                          | Rabby “代币授权 Permit2”                        |
| typed data                       | 结构化消息（EIP-712）              | TRANS      | 类型化数据 (Rabby; literal)                                                                                     | Elume rule                                      |
| message (personal_sign)          | 签名消息 / 消息                    | TRANS      | 信息 (means information)                                                                                        | MetaMask “消息”                                 |
| raw signature                    | 原始签名                           | TRANS      | 裸签名 (slang)                                                                                                  | —                                               |
| gas                              | Gas                                | EN         | 燃料 (MetaMask; nobody says it), 矿工费 (pre-PoS)                                                               | Binance “Gas 价格”; TokenPocket                 |
| fee (network fee)                | 网络费（Gas 费）                   | TRANS      | 手续费 (exchange withdrawal fee, OK in prose), 矿工费                                                           | MetaMask “网络费”; Binance “Gas 费”             |
| gas price                        | Gas 价格                           | EN+TRANS   | 燃料价格                                                                                                        | Binance, Rabby                                  |
| nonce                            | Nonce                              | EN         | 随机数 (wrong meaning)                                                                                          | MetaMask, Rabby keep “Nonce”                    |
| block                            | 区块                               | TRANS      | —                                                                                                               | Binance                                         |
| mined / confirmed                | 已上链 / 已确认                    | TRANS      | 已挖出 (pre-PoS)                                                                                                | Binance “确认次数”                              |
| transaction                      | 交易                               | TRANS      | 事务 (database)                                                                                                 | all                                             |
| transaction hash                 | 交易哈希                           | TRANS      | 交易散列 (academic), TxID (OK in brackets)                                                                      | Binance “交易哈希”                              |
| receipt                          | 交易回执                           | TRANS      | 收据 (shopping)                                                                                                 | unverified                                      |
| block explorer                   | 区块浏览器                         | TRANS      | 区块链浏览器 (fine; longer)                                                                                     | Binance “区块浏览器”                            |
| wallet                           | 钱包                               | TRANS      | —                                                                                                               | all                                             |
| seed / recovery phrase           | 助记词                             | TRANS      | 私钥助记词 (MetaMask-only), 种子短语 (literal)                                                                  | OKX, TokenPocket, Binance                       |
| private key                      | 私钥                               | TRANS      | 私人密钥                                                                                                        | all                                             |
| network / chain                  | 网络 / 链                          | TRANS      | 网路 (Taiwan form)                                                                                              | Binance, OKX                                    |
| native coin                      | 原生代币                           | TRANS      | 本币 / 主币 (colloquial; 主币 acceptable in prose)                                                              | MetaMask “原生代币”                             |
| token                            | 代币                               | TRANS      | 令牌 (security-token meaning), 通证 (2018-era policy wording, dated)                                            | all                                             |
| NFT / collection                 | NFT / 系列                         | EN / TRANS | 藏品 (Chinese “digital collectible” platforms; different product)                                               | —                                               |
| swap                             | 兑换                               | TRANS      | 闪兑 (brand-ish)                                                                                                | MetaMask “兑换”                                 |
| send / transfer                  | 转账 / 发送 / 转移                 | TRANS      | 汇款 (bank)                                                                                                     | MetaMask “发送”                                 |
| receive                          | 收款 / 接收                        | TRANS      | —                                                                                                               | MetaMask “收款”                                 |
| deposit                          | 存入                               | TRANS      | 充值 (exchange top-up, different)                                                                               | —                                               |
| borrow                           | 借入                               | TRANS      | 贷款 (bank)                                                                                                     | —                                               |
| stake                            | 质押                               | TRANS      | 抵押 (collateral)                                                                                               | Binance “ETH 质押”                              |
| sign in (with a wallet)          | 用钱包登录                         | TRANS      | 登陆 (common typo; wrong character)                                                                             | MetaMask “登录”                                 |
| expires / deadline               | 到期时间 / 截止时间                | TRANS      | 过期 (fine for “has expired”)                                                                                   | Rabby “过期时间”                                |
| proxy                            | 代理合约                           | TRANS      | —                                                                                                               | —                                               |
| implementation                   | 实现合约                           | TRANS      | 逻辑合约 (also used; pick one)                                                                                  | unverified                                      |
| verified source code             | 已验证源代码                       | TRANS      | 开源 (not the same)                                                                                             | —                                               |
| descriptor (ERC-7730)            | 描述文件（ERC-7730）               | TRANS      | 描述符 (programming jargon)                                                                                     | —                                               |
| token list                       | 代币列表                           | TRANS      | —                                                                                                               | —                                               |
| points                           | 点数                               | TRANS      | 积分 (loyalty-reward feel; acceptable)                                                                          | reviewer to choose                              |
| plan (subscription)              | 订阅方案                           | TRANS      | 套餐 (telecom feel; acceptable), 会员                                                                           | —                                               |
| top-up / point pack              | 充值 / 点数包                      | TRANS      | 补充包                                                                                                          | —                                               |
| AI explanation                   | AI 解释                            | EN+TRANS   | 人工智能解读                                                                                                    | Elume                                           |
| “In plain words”                 | 大白话                             | TRANS      | 通俗说法 (stiffer)                                                                                              | Elume                                           |
| “Original (English)” mark        | 原文（英文）                       | TRANS      | —                                                                                                               | Elume                                           |
| Simple / Pro view                | 简洁 / 专业                        | TRANS      | 小白模式 (condescending)                                                                                        | —                                               |

### Cross-market vocabulary at a glance (zh-CN / zh-TW / zh-HK)

The same table appears in all three Chinese guides. Each cell names its source; “—” means there is no clean distinction or it was not observed.

| English            | zh-CN                    | zh-TW                           | zh-HK                     | Evidence                                                                                        |
| ------------------ | ------------------------ | ------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------- |
| smart contract     | 智能合约                 | 智能合約 (智慧合約 also seen)   | 智能合約                  | Binance zh-CN; MaiCoin + Binance Academy zh-TC (智能) vs Binance blog zh-TC (智慧); Rabby zh-HK |
| wallet             | 钱包                     | 錢包                            | 錢包                      | all                                                                                             |
| blockchain         | 区块链                   | 區塊鏈                          | 區塊鏈                    | all                                                                                             |
| transaction hash   | 交易哈希                 | 交易雜湊                        | 交易哈希                  | Binance zh-CN / Binance zh-TC / Rabby zh-HK                                                     |
| approve / approval | 授权                     | 授權 (Binance: 核准)            | 授權                      | Binance zh-CN; MaiCoin, ethereum.org zh-tw; Rabby zh-HK                                         |
| information        | 信息                     | 資訊                            | 資訊                      | Binance zh-CN “其他信息”; MAX “入金資訊”; Rabby zh-HK 資訊 15 / 信息 0                          |
| message            | 消息                     | 訊息                            | 訊息                      | MetaMask zh_CN / zh_TW; Rabby zh-HK                                                             |
| network            | 网络                     | 網路                            | 網絡                      | Binance zh-CN; MAX, Apple TW; IFEC, Apple HK, Rabby zh-HK                                       |
| default            | 默认                     | 預設                            | 預設                      | Binance zh-CN “默认”; Binance zh-TC “預設”; Rabby zh-HK                                         |
| software           | 软件                     | 軟體                            | 軟件                      | MaiCoin “錢包軟體”, Apple TW; IFEC “惡意軟件”, Apple HK                                         |
| program / code     | 程序 / 代码              | 程式 / 程式碼                   | 程式 / 程式碼             | MaiCoin, Binance zh-TC; IFEC “軟件程式”                                                         |
| data               | 数据                     | 資料                            | 數據 / 資料               | Binance zh-CN / zh-TC; Rabby zh-HK both                                                         |
| privacy            | 隐私                     | 隱私                            | 私隱                      | Apple CN / TW / HK                                                                              |
| address            | 地址                     | 地址                            | 地址                      | all                                                                                             |
| token              | 代币                     | 代幣                            | 代幣                      | all                                                                                             |
| network fee        | 网络费 / Gas 费 / 手续费 | 網路手續費 / 燃料費 / 礦工費    | 網絡費用 / Gas 費         | MetaMask zh_CN; Binance zh-TC, MaiCoin; Rabby zh-HK                                             |
| block explorer     | 区块浏览器               | 區塊鏈瀏覽器                    | 區塊鏈瀏覽器 / 區塊瀏覽器 | Binance zh-CN; Binance zh-TC, MetaMask zh_TW; Rabby zh-HK                                       |
| seed phrase        | 助记词                   | 助記詞 (MetaMask zh_TW: 助憶詞) | 助記詞                    | OKX; MaiCoin; IFEC. 註記詞 was not observed in any source.                                      |
| private key        | 私钥                     | 私鑰                            | 私鑰                      | all                                                                                             |
| account            | 账户                     | 帳戶                            | 帳戶 / 賬戶               | MetaMask zh_CN; Binance zh-TC; IFEC vs OSL                                                      |
| user               | 用户                     | 使用者 / 用戶                   | 用戶                      | ethereum.org zh-tw / Binance zh-TC; IFEC                                                        |
| sign in            | 登录                     | 登入                            | 登入                      | Rabby zh-CN / zh-HK                                                                             |
| settings           | 设置                     | 設定                            | 設定                      | Rabby zh-HK 設定 70 / 設置 0                                                                    |
| interact           | 交互                     | 互動                            | 互動                      | Rabby zh-CN / zh-HK                                                                             |
| hacker             | 黑客                     | 駭客                            | 黑客                      | IFEC, SFC (HK); TW “駭客” seen only in a 動區 headline via search snippet (unverified)          |
| mobile device      | 移动设备                 | 行動裝置                        | 流動裝置                  | IFEC “流動裝置”; zh-CN and zh-TW from general usage                                             |
| mainland China     | 内地 / 大陆              | 中國 / 中國大陸                 | 內地                      | SFC “內地”; CNA “赴陸”                                                                          |
| top-up             | 充值                     | 加值                            | 增值 / 充值               | BitoPro “加值”; OSL “充值”                                                                      |
| points             | 点数 / 积分              | 點數                            | 積分                      | BitoPro “點數換幣”; Rabby zh-HK “積分”                                                          |
| quote marks        | “ ”                      | 「」                            | 「」                      | Apple CN / TW / HK                                                                              |

## 4. Grammar notes for templates with inserted values (case/particles/plural/gender/word order, with Elume examples)

Chinese has no case, gender, plural or verb agreement, so slot values never inflect. The risks are elsewhere:

1. **Measure words.** A count needs a classifier: 一笔交易, 一个地址, 一项授权, 一批调用, 3 个调用, 2 项授权. Templates that insert `{count}` must include the classifier: “这批共 {count} 个调用。” Never “{count} 调用”.
2. **No plural branching.** Do not write 们 after things: 地址们 is wrong. A single string serves every count, but number and classifier must match the noun (1 个 / 5 个).
3. **Spacing around slots.** Put a half-width space between a Han character and a Latin/digit slot, and no space before full-width punctuation: “你授权 Permit2 动用你的 USDT，额度无上限。” Before 。，：, end the slot with no space: “…失败：“Min return not reached”。” A truncated address keeps its ellipsis tight: 0x8c79…b9A9 (U+2026, no spaces).
4. **Word order with long slots.** Chinese puts modifiers before the noun, so a long slot (an ENS name or a token name with spaces) before 的 creates a heavy left branch. Prefer to put the slot after the verb: “收款方是 {recipient}。” rather than “{recipient} 的收款……”.
5. **的 stacking.** Avoid “你的 USDT 的授权的额度”. Use “你对 USDT 的授权额度”.
6. **Amounts.** Put the number, a space, then the unit: “1,000 USDT”, “至少 950 USDC”, “约 0.0021 ETH”. Do not use 万 / 亿 for token amounts (precision loss). Keep the token's decimals as computed.
7. **Third-party text.** `{reason}` is the contract's revert string: keep it verbatim inside “ ”, never translate it, and put 。 outside: 按当前链上状态模拟，这笔交易会失败：“Min return not reached”。 If the reason is empty, use a separate string (“……会失败，合约没有给出原因。”), not an empty pair of quotes.
8. **Sample #11 with real values:** 你授权 Permit2 动用你的 USDT，额度无上限；签署后一直有效，直到你撤销授权。 With a capped amount: 你授权 Uniswap Universal Router 最多动用你的 1,000 USDC；签署后一直有效，直到你撤销授权或额度用完。 With an address only: 你授权 0x8c79…b9A9 动用你的 USDT，额度无上限……. No particle changes in any case.
9. **Negation of uncertainty.** “无法确定” (cannot be determined) ≠ “没有” (none). Never collapse an undetermined result into 无 / 没有.

## 5. Typography and formatting (quotes, punctuation, spacing, numbers, dates/times, units, line breaking)

- **Quotes:** “ ” outside, ‘ ’ nested. This follows the mainland punctuation standard for horizontal text, GB/T 15834-2011 (cited from knowledge; text not fetched). Apple CN uses “ ” 15 times and 「」 zero times (https://www.apple.com/cn/privacy/). Some wallets use 「」 or 【】 for UI labels (TokenPocket, Binance): Elume does not. Book/product titles: 《 》 only for publications.
- **Punctuation:** full-width ，。：；？！（） in Chinese sentences. Use half-width punctuation only inside code, addresses and English quotes. Ellipsis is …… (two U+2026) in prose, while a single … truncates addresses. Dash: ——.
- **Spacing:** one half-width space between Han and Latin/digits. Binance and Apple CN do this (“币安 Web3 钱包”, “锁定 app 功能”). Do not put a space next to full-width punctuation.
- **Numbers:** Western grouping 1,234,567.891 (Intl zh-CN output, verified with Node 22). Percent: 12.5%. No Chinese numerals for data.
- **Dates:** 2026年11月22日 (no spaces inside, the Intl default) or 2026-11-22 in tables. 24-hour time: 21:05. Intl zh-CN prints “2026年11月22日 GMT+8 21:05:00”, with an awkward position for the zone. Format date, time and zone separately.
- **Time zone (code bug):** the code labels every `zh*` locale “北京时间”. For zh-CN it is right only if the reader's browser zone is Asia/Shanghai (or another UTC+8 zone the reader calls Beijing time). A mainland user travelling in Tokyo sees 北京时间 next to a time that is not their clock. Recommendation: render in the browser's zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) and name it. For `Asia/Shanghai` (and `Asia/Urumqi` only if the reader chose it) label it **北京时间**, the standard mainland term. For any other zone use Intl's `timeZoneName: 'longGeneric'` (e.g. “太平洋时间”) or the offset (GMT+9). Never apply 北京时间 to zh-TW / zh-HK readers (see their guides).
- **Units:** Gwei, ETH, USDT stay Latin. Write “Gas 价格：12 Gwei”.
- **Line breaking:** set `word-break: normal; line-break: strict;` so 。，」 never start a line. Allow addresses to break anywhere (`overflow-wrap: anywhere`) only inside the address element.
- **Fonts:** `<html lang="zh-CN">` (or `zh-Hans-CN`). Stack: `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif`. The same code points (骨, 直, 角, 令, 次) render with different regional glyphs in SC/TC/HK fonts. If a zh-CN page loses `lang`, Chrome on Windows may pick a Japanese or TC font, and 直/骨 look foreign. Each locale page must carry its own `lang`. Mixed-language spans (an English quote) get `lang="en"`.

## 6. Sensitivities (words, examples, colours, symbols, place/political naming, religious/gambling connotations, what in the English/Chinese copy would not carry over, the tagline)

- **Place names.** Elume should not need a country list. If one ever appears, head it “国家/地区” and do not list 台湾 or 香港 as a 国家. Mainland norms expect 中国台湾 / 中国香港 in country pickers, which in turn offends TW/HK readers. That is a reason to avoid region pickers altogether. In zh-CN copy, mainland relative to HK is 内地.
- **Language menu.** Each label in its own script: 简体中文 · 繁體中文（台灣） · 繁體中文（香港）. Observed practice: Google sign-in lists 简体中文 / 繁體中文 / 中文（香港） (https://accounts.google.com/signin?hl=en). Microsoft Learn lists 中文 (简体) / 中文 (繁體) / 中文 (繁體 香港特別行政區) (https://learn.microsoft.com/en-us/locale). Binance and OKX list 简体中文 / 繁體中文 only. Rabby lists 简体中文 / 繁體中文（香港） (https://github.com/RabbyHub/Rabby/blob/develop/_raw/locales/index.json). Apple's region page lists 中国大陆 / 香港 / 澳門 / 台灣 (https://www.apple.com/choose-country-region/). **Never flags**: flag emoji for Taiwan is a known flashpoint and is widely reported as hidden on iOS devices set to mainland China (from general knowledge; not fetched). **Never** “Chinese (Taiwan, Province of China)”, the ISO 3166 short name. Do not generate labels with `Intl.DisplayNames`. In a zh-CN UI it renders TW as “台湾”, and zh-HK as “中文（中國香港特別行政區）” (Node 22 / CLDR, verified). Hard-code the three labels.
- **Colours.** In mainland China, red = price up and green = down (the reverse of the West; Hong Kong follows the Western convention). Elume shows balance changes, not prices. Use neutral colours plus explicit +/− signs and words (转出 / 转入), so no reader misreads a loss as a gain.
- **Gambling and speculation.** Avoid 赌, 梭哈, 上车, 暴富, 炒币, 稳赚. Officials frame crypto as 炒作 and 非法金融活动, so words like these make Elume look like a trading promoter.
- **Tagline.** “解释你签署的内容，展示它的执行效果。” is correct but stiff: 展示…执行效果 reads like a software spec. Natural options: “签之前，看懂它会做什么。” or “看懂你要签的是什么，看清它会做什么。” (h1: “看懂你要签署的内容。”). Avoid 让你放心签 (that is a verdict).
- **What does not carry over from English.** “Later” → 以后 reads as “some day in the future”. Prefer “签署之后” or “此后” for the row label (section 8). “With” → 对方 is good. “Claim” → 声明 can read as an official statement. That is acceptable because Elume marks third-party statements, but the AI must not call Elume's own text 声明.

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

- **Mainland legal context.** The 2021 ten-agency notice 《关于进一步防范和处置虚拟货币交易炒作风险的通知》（银发〔2021〕237号） classifies virtual-currency exchange and related services as 非法金融活动 (https://www.gov.cn/zhengce/zhengceku/2021-10/08/content_5641404.htm; the title and number were confirmed through search results, but I did not read the full text). Wikisource notes that a February 2026 notice replaced it and extends to RWA tokenisation. **Unverified**: confirm with counsel. Implications for copy: no price talk, no 投资 / 收益 / 理财 wording, no “买币” call to action, and never describe Elume as helping anyone trade.
- **Not-a-verdict phrasing (native options):**
  - Landing: “Elume 只说明这笔请求会做什么，不判断你该不该签。”
  - Card footer: “这里列出的是 Elume 核实、模拟或推断的内容，不是安全评估。”
  - AI line: “AI 生成，可能有误。以卡片中 Elume 核实的内容为准。”
  - Simulation caveat, modelled on MetaMask's “……预估余额变化，但不保证最终结果。”: “模拟基于当前链上状态，链上状态变化后结果可能不同。”
- **Disclaimer register.** Binance Academy: “免责声明：本文内容按“原样”提供，仅作一般资讯及教育用途，不构成任何陈述或保证。本文不应解释为财务、法律或其他专业建议……” (https://www.binance.com/zh-CN/academy/articles/what-is-etherscan-and-how-to-use-it). If Elume needs a legal line: “本页内容仅说明签名请求的作用，不构成投资建议，也不代表对任何合约或对方的担保。”
- **Avoid:** 安全 / 不安全 / 高风险 / 低风险 / 可信 / 骗局 / 建议签署 / 请勿签署 / 放心. Avoid 风险提示 as a heading, because it implies Elume rates risk. Describe consequences instead: “签署后，被授权方可以随时转走你的 USDT，直到你撤销授权。”

## 8. The 12 sample strings (table: # | English | native | confidence high/medium/low | note)

| #   | English                                                                                     | native                                                                     | confidence | note                                                                                          |
| --- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------- |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | 签之前，看懂它会做什么。（h1：看懂你要签署的内容。）                       | medium     | The current 解释你签署的内容，展示它的执行效果。 is accurate but reads translated (执行效果). |
| 2   | Content (What you are signing)                                                              | 内容（你要签署什么）                                                       | high       | Keep.                                                                                         |
| 3   | With                                                                                        | 对方                                                                       | high       | Keep.                                                                                         |
| 4   | Simulated (Re-run)                                                                          | 模拟（重新运行）                                                           | high       | 重新运行 is fine for a mined tx; do not use 重放.                                             |
| 5   | Later                                                                                       | 签署之后                                                                   | medium     | 以后 alone reads as “in the future”; 此后 is a shorter alternative.                           |
| 6   | Fact                                                                                        | 事实                                                                       | high       | —                                                                                             |
| 7   | Simulation                                                                                  | 模拟                                                                       | high       | Same word as row #4; acceptable because the meaning matches.                                  |
| 8   | Claim                                                                                       | 声明                                                                       | medium     | Alternative 第三方说法 if testers read 声明 as official.                                      |
| 9   | Inference                                                                                   | 推断                                                                       | high       | —                                                                                             |
| 10  | unlimited                                                                                   | 无上限                                                                     | high       | —                                                                                             |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | 你授权 Permit2 动用你的 USDT，额度无上限；签署后一直有效，直到你撤销授权。 | high       | Current 数额不限…收回 is correct; this version reuses the glossary words 无上限 / 撤销授权.   |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | 按当前链上状态模拟，这笔交易会失败：“{reason}”。                           | high       | Quote the revert text with “ ”; 。 outside the quotes.                                        |

## 9. Open questions for the native reviewer

1. 点数 or 积分 for points; 订阅方案 or 套餐 for plan?
2. Row label #5: 签署之后 vs 此后 vs 以后. Which reads best in a narrow column?
3. 撤销授权 vs 取消授权: Rabby uses 取消, Binance 撤销. Elume fixes 撤销授权 / 收回. Is 收回 natural for a casual reader?
4. Is 大白话 too colloquial next to 事实/推断 for a money tool, or exactly right? (通俗说法 is the formal alternative.)
5. Should 签名 vs 签署 be strictly split (noun vs verb), or is 签名 as a verb acceptable everywhere?
6. Legal: does the 2026 notice (unverified) change what an explainer site may say to mainland readers?
