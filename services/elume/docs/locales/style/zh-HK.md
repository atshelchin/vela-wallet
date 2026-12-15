# 繁體中文（香港）(zh-HK) — Elume style guide

## 0. Summary for the writer (10 lines max)

1. Write **formal written Chinese (書面語) with Hong Kong vocabulary**, not Cantonese colloquial (no 嘅 / 咗 / 唔 / 睇). Write it natively, never by converting zh-CN (OpenCC s2hk) and never by copying zh-TW.
2. Address the reader as **你**, like the SFC, IFEC, Apple HK and Rabby zh-HK. OSL uses 您; do not mix the two.
3. Quotes are **「」** (nested 『』). Use full-width punctuation, and a half-width space between Han and Latin/digits.
4. HK terms: 網絡 (not 網路), 軟件 (not 軟體), 私隱 (not 隱私), 交易哈希, 程式, 預設, 資訊 / 訊息, 帳戶, 智能合約, 授權, 撤銷授權, 無上限, 助記詞, 私鑰, 黑客, 流動裝置, 互聯網, 積分, 充值.
5. **Never show 北京時間.** Show the browser's zone, named. For Asia/Hong_Kong, Intl gives 香港標準時間; 香港時間 is the everyday name.
6. Language menu label: **繁體中文（香港）**. No flags. Do not use Intl's “中文（中國香港特別行政區）”.
7. Not-a-verdict line: “Elume 不會判斷你應否簽署。” Use SFC-style sobriety: “並不表示……作出保證”.
8. `lang="zh-Hant-HK"` (or `zh-HK`), with a font stack led by PingFang HK / Noto Sans HK, then Microsoft JhengHei.
9. The major exchanges (Binance, OKX) have **no** zh-HK pages. Their single zh-Hant is Taiwan-flavoured (Binance) or machine-converted (OKX), so do not treat them as HK models.

## 1. Register and form of address (decision + reason + evidence quotes with URLs)

**Decision: 你, formal written register, short and exact. Cantonese only in quoted user text, never in UI.**

Evidence for 你:

- SFC (the regulator): “你是否需要領取牌照或註冊？” and “你認識這些人士嗎？” in its own navigation (https://www.sfc.hk/TC/Welcome-to-the-Fintech-Contact-Point/Virtual-assets/Virtual-asset-trading-platforms-operators/Lists-of-virtual-asset-trading-platforms).
- IFEC (投委會): “你可以向銀行或經紀行等中介人遞交申請表” (https://www.ifec.org.hk/web/tc/financial-products/fintech/ico-bitcoin/virtual-asset-risks.page).
- Apple HK: “保障你的私隱，這就是 Apple。”, with 你 125 times and 您 0 times (https://www.apple.com/hk/privacy/).
- Rabby zh-HK UI: 你 314 times, 您 2 times (https://github.com/RabbyHub/Rabby/blob/develop/_raw/locales/zh-HK/messages.json).
- Counter-example: OSL (a licensed HK platform) uses 您: “鏈上充值是將您的加密貨幣從個人錢包轉入 OSL 平台的重要步驟” (https://www.osl.com/hk/support/how-to-deposit-crypto-on-chain). That is service-desk voice, and fine for an exchange; Elume is a tool.

Evidence on Cantonese vs written Chinese: IFEC body text is formal written Chinese (“助記詞等如另一個形式的私鑰，因此必須小心保存及不可外泄。”). Its promotional headlines switch to Cantonese for warmth: “教你6招防裝修中伏”, “帶住「矛盾」去旅行？這個app幫到你！” (https://www.ifec.org.hk/web/tc/financial-products/fintech/ico-bitcoin/virtual-asset-risks.page). The SFC and OSL never use Cantonese in instructions. So Elume's card, grades and sentences are written Chinese. Cantonese might be used, sparingly, in social posts or marketing (reviewer decision), never in statements about money.

HK written-register markers worth using: 毋須 (no need; IFEC “毋須購買額外的裝置”), 直至, 應否, 有關, 如 (if), 亦. Do not overdo them: the tone is IFEC's plain public-education voice, not a legal notice.

## 2. How trusted products in this market write (observed quotes, URLs, what to copy, what to avoid)

**SFC (證監會)** (list page URL above):

- “證監會發表本名單，並不表示對任何獲證監會發牌的虛擬資產交易平台的表現或信用作出保證。” This is the model for non-endorsement wording.
- “如虛擬資產交易平台終止運作、倒閉、遭黑客入侵或出現任何資產被挪用的情況，投資者或有可能損失在該平台上持有的全部投資”
- Quotes: the SFC mixes 「新資本投資者入境計劃」 with “持牌虛擬資產交易平台名單” and, on the overview page, “相同業務、相同風險、相同規則” (https://www.sfc.hk/TC/Welcome-to-the-Fintech-Contact-Point/Virtual-assets/Overview). Elume should pick 「」 (see section 5).
- Navigation uses 內地 for the mainland: “內地與香港股市互聯互通”.
- The SFC's Simplified Chinese site is a machine-converted mirror (sc.sfc.hk/TuniS/…). Hong Kong itself treats conversion as a convenience layer and authors in Traditional Chinese.

**IFEC (投委會) wallet guide** (https://www.ifec.org.hk/web/tc/financial-products/fintech/ico-bitcoin/virtual-asset-wallets.page):

- “在虛擬資產的世界裡，也會用「錢包」存放、接收或發送虛擬資產。”
- “有些錢包會產生一組通常由12至24個英文短詞組成的「助記詞」”
- “任何連接網絡的程式或裝置都有同一風險，就是一旦電腦或手機被病毒或惡意軟件入侵，當中的私鑰便有機會被盜取。”
- “冷錢包是指沒有連接網絡的硬體裝置”. Note 硬體 here, beside 軟件 elsewhere: HK usage is not fully uniform.
- Also on the page: 流動裝置 (mobile device), 互聯網, 用戶, 帳戶 (“像銀行帳戶號碼”).
- Copy: 網絡, 軟件, 程式, 私鑰, 助記詞, 黑客, 「」.

**OSL (licensed VATP)** (deposit guide URL above, and https://www.osl.com/hk/):

- “每種加密貨幣通常支持多個網絡，請務必根據 OSL 提供的充值地址所標明的網絡進行轉帳。錯誤網絡充值可能導致資金永久遺失，用戶需自行承擔損失。”
- “手動簽名驗證： 透過錢包產生簽名以完成驗證”
- “加密貨幣將於區塊鏈確認完成後自動計入您的賬戶。”
- Footer: “虛擬資產價格可能存在高度波動，請在參與任何投資活動前謹慎行事，並評估自身的風險承受能力。” and “本網站不構成任何數字資產或金融工具交易的招攬、邀請或要約。” Legal links: 「私隱政策」, 「風險披露」.
- Inconsistencies to avoid: the same page writes “Layer 2 網路” and “原生 Bitcoin 網路” next to 網絡, and 賬戶 next to 帳戶. Its homepage says 數位資產 (a TW form) next to 數字資產.

**Apple HK** (https://www.apple.com/hk/privacy/): 私隱 33 times, 隱私 0; 網絡 2, 網路 0; 軟件 2, 軟體 0; 保障你的私隱. Apple HK uses 户 (U+6237, the HK 常用字字形表 form), while the SFC and IFEC use 戶 (U+6236). Pick one for Elume (reviewer).

**Rabby zh-HK, the only major wallet with a dedicated HK locale** (labelled “繁體中文（香港）”: https://github.com/RabbyHub/Rabby/blob/develop/_raw/locales/index.json):

- “交易哈希”, “我明白，網絡費用僅為估算值，實際費用可能變動。”, “代幣授權”, “授權額度”, “取消代幣授權”, “合約呼叫”, “交易模擬結果”, “交易模擬失敗”, “一鍵批次撤銷”, “撤銷 EIP-7702 委託僅支援私鑰或助記詞地址”, “簽署類型化資料”, “無限額度”, “模擬在最新區塊中執行，更新於 {{time}}”, “這筆交易有留言”, “區塊瀏覽器 URL（選填）”, 「私隱政策」.
- Counts: 網絡 41 / 網路 0; 預設 5 / 默認 0; 資訊 15 / 信息 0; 支援 102 / 支持 1; 積分 20; 充值 39.
- It also carries Taiwan forms: 匯入 59, 批次, 擴充功能, 合約呼叫. A native HK reviewer may prefer 導入, 批量, 擴展程式, 調用. Mark as open questions; do not copy blindly.

**HashKey Exchange** (https://www.hashkey.com/zh-HK): geo-blocked from the research location. The page that was served had `lang="zh-CN"` and the notice “HashKey Exchange 不向您的司法管辖区提供服务”. **No HashKey zh-HK wording could be verified.**

**Binance / OKX**: no zh-HK. Binance hreflang has only zh-Hant / zh-Hans, and its zh-TC uses Taiwan vocabulary (交易雜湊, 網路, 部落格, 社群). OKX zh-hant is a character conversion of zh-hans (“目前，OKX Web3 錢包支持 80 多個網絡”, “設置錢包密碼”, “導入錢包”, “社交賬戶登錄”: https://www.okx.com/zh-hant/help/how-do-i-manage-my-wallet-app). HK readers are used to such pages, but trust a native one more.

**OpenCC s2hk demonstration** (opencc-js 1.x, run 2026-11-22):

| zh-CN                                | s2hk output                          | Natural zh-HK                        | Problem                                                         |
| ------------------------------------ | ------------------------------------ | ------------------------------------ | --------------------------------------------------------------- |
| 默认                                 | 默認                                 | 預設                                 | mainland word kept                                              |
| 信息                                 | 信息                                 | 資訊 / 訊息                          | mainland word kept                                              |
| 设置                                 | 設置                                 | 設定                                 | mainland word kept                                              |
| 创建                                 | 創建                                 | 建立                                 | acceptable in HK but stiff                                      |
| 登录                                 | 登錄                                 | 登入                                 | mainland word kept                                              |
| 账户                                 | 賬户                                 | 帳戶 / 賬戶                          | outputs 户 (U+6237) inside 賬户, a mix few HK sites use         |
| 支持                                 | 支持                                 | 支援                                 | ambiguous (OSL keeps 支持)                                      |
| 交互                                 | 交互                                 | 互動                                 | mainland word kept                                              |
| 里面                                 | 裏面                                 | 裡面 / 裏面                          | HK standard 裏, but Apple HK, IFEC and Rabby write 裡: pick one |
| 着急                                 | 着急                                 | 着急 / 著急                          | same issue                                                      |
| 按当前链上状态模拟，这笔交易会失败： | 按當前鏈上狀態模擬，這筆交易會失敗： | 按目前鏈上狀態模擬，這筆交易會失敗： | 當前 survives; Rabby zh-HK uses 目前 65 / 當前 0                |
| 北京时间 / 大白话                    | 北京時間 / 大白話                    | (browser zone) / 簡單來說            | conversion cannot fix meaning                                   |

Using zh-TW text for HK is wrong too: 網路, 軟體, 隱私 and 資料 (for data) read as Taiwanese to HK readers.

## 3. Glossary (table: concept | term | mark EN/TR-lit/TRANS | rejected alternatives and why | evidence)

Marks: **EN** = keep the Latin term; **TRANS** = translate.

| Concept                   | Term                      | Mark       | Rejected alternatives and why                                  | Evidence                                  |
| ------------------------- | ------------------------- | ---------- | -------------------------------------------------------------- | ----------------------------------------- |
| sign (verb)               | 簽署                      | TRANS      | 簽字 (paper)                                                   | Rabby zh-HK “簽署”                        |
| signature                 | 簽名                      | TRANS      | 簽章 (Taiwan legal)                                            | OSL “手動簽名驗證”                        |
| signer                    | 簽署人                    | TRANS      | 簽名方                                                         | unverified                                |
| signature request         | 簽名請求                  | TRANS      | —                                                              | Rabby zh-HK                               |
| approve                   | 授權                      | TRANS      | 核准 (Taiwan/Binance), 批准                                    | Rabby zh-HK “授權代幣”                    |
| allowance                 | 授權額度                  | TRANS      | 消費限額                                                       | Rabby zh-HK                               |
| unlimited                 | 無上限                    | TRANS      | 無限 (Rabby tag; fine for a short label)                       | Rabby “無限額度”                          |
| up to / at most           | 最多                      | TRANS      | —                                                              | —                                         |
| at least                  | 至少                      | TRANS      | —                                                              | —                                         |
| about (≈)                 | 約                        | TRANS      | —                                                              | —                                         |
| revoke                    | 撤銷授權                  | TRANS      | 取消授權 (Rabby, acceptable), 收回                             | Rabby “撤銷”                              |
| spender                   | 獲授權方                  | TRANS      | 被授權方 (also fine; HK formal prefers 獲)                     | SFC style “獲證監會發牌”                  |
| recipient                 | 收款方 / 接收方           | TRANS      | —                                                              | —                                         |
| sender                    | 發送方                    | TRANS      | —                                                              | IFEC “發送虛擬資產”                       |
| owner                     | 持有人                    | TRANS      | 所有者 (mainland feel)                                         | IFEC “私鑰持有人”                         |
| operator                  | 操作方                    | TRANS      | 營運者 (SFC uses it for platform operators; different meaning) | —                                         |
| contract / smart contract | 合約 / 智能合約           | TRANS      | 智慧合約 (Taiwan)                                              | Rabby zh-HK 智能合約 3 / 智慧合約 0       |
| call (noun)               | 調用 / 合約調用           | TRANS      | 呼叫 (Rabby zh-HK; Taiwan-leaning)                             | reviewer                                  |
| function                  | 函數                      | TRANS      | 函式 (Taiwan)                                                  | unverified                                |
| call data                 | 調用數據（calldata）      | TRANS+EN   | —                                                              | —                                         |
| simulate / simulation     | 模擬                      | TRANS      | 預執行                                                         | Rabby “交易模擬”                          |
| re-run                    | 重新執行                  | TRANS      | 重新運行 (mainland)                                            | Rabby “模擬在最新區塊中執行”              |
| test run                  | 試行                      | TRANS      | —                                                              | unverified                                |
| fact / claim / inference  | 事實 / 聲明 / 推斷        | TRANS      | —                                                              | —                                         |
| undetermined              | 未能確定                  | TRANS      | 無 / 沒有 (means none)                                         | HK formal 未能                            |
| not modelled              | 未納入模擬                | TRANS      | —                                                              | —                                         |
| verified / checked        | 已核實 / 已查證           | TRANS      | 已認證                                                         | —                                         |
| “node says”               | 節點所報                  | TRANS      | 節點顯示                                                       | unverified                                |
| batch of calls            | 一批調用 / 批量調用       | TRANS      | 批次 (Taiwan-leaning; Rabby uses it)                           | reviewer                                  |
| user operation            | 用戶操作（UserOperation） | TRANS+EN   | 使用者 (Taiwan)                                                | IFEC “用戶”                               |
| smart account             | 智能帳戶                  | TRANS      | —                                                              | —                                         |
| account                   | 帳戶                      | TRANS      | 賬戶 (OSL; also HK), 戶口 (bank accounts only)                 | IFEC, Rabby, Apple HK                     |
| address                   | 地址                      | TRANS      | —                                                              | IFEC                                      |
| delegate / delegation     | 委託                      | TRANS      | —                                                              | Rabby “EIP-7702 委託”                     |
| order / fill              | 訂單 / 掛單 / 成交        | TRANS      | —                                                              | —                                         |
| permit                    | Permit 簽名               | EN+TRANS   | —                                                              | —                                         |
| typed data                | 結構化訊息（EIP-712）     | TRANS      | 類型化資料 (Rabby; literal)                                    | —                                         |
| message                   | 訊息                      | TRANS      | 信息 (mainland), 留言 (Rabby uses it for tx notes)             | Rabby “訊息”                              |
| raw signature             | 原始簽名                  | TRANS      | —                                                              | —                                         |
| gas                       | Gas                       | EN         | 燃料, 礦工費                                                   | Rabby “Gas 費” 38 times                   |
| fee (network fee)         | 網絡費用（Gas 費）        | TRANS      | 手續費 (exchange fees; fine in prose)                          | Rabby “網絡費用”                          |
| gas price                 | Gas 價格                  | EN+TRANS   | —                                                              | Rabby                                     |
| nonce                     | Nonce                     | EN         | —                                                              | Rabby                                     |
| block                     | 區塊                      | TRANS      | —                                                              | Rabby                                     |
| mined / confirmed         | 已上鏈 / 已確認           | TRANS      | —                                                              | OSL “區塊鏈確認完成”                      |
| transaction               | 交易                      | TRANS      | —                                                              | —                                         |
| transaction hash          | 交易哈希（TxID）          | TRANS      | 交易雜湊 (Taiwan)                                              | Rabby zh-HK “交易哈希”                    |
| receipt                   | 交易收據                  | TRANS      | 回執                                                           | unverified                                |
| block explorer            | 區塊鏈瀏覽器              | TRANS      | 區塊瀏覽器 (Rabby, 1 occurrence; acceptable)                   | —                                         |
| wallet                    | 錢包                      | TRANS      | —                                                              | IFEC                                      |
| seed phrase               | 助記詞                    | TRANS      | 種子短語, 註記詞 (not observed anywhere)                       | IFEC, Rabby                               |
| private key               | 私鑰                      | TRANS      | 私人密碼匙 (older HK banking wording; unverified for crypto)   | IFEC                                      |
| network / chain           | 網絡 / 鏈                 | TRANS      | 網路 (Taiwan)                                                  | IFEC, Apple HK, Rabby                     |
| native coin               | 原生代幣                  | TRANS      | —                                                              | —                                         |
| token                     | 代幣                      | TRANS      | —                                                              | Rabby                                     |
| NFT / collection          | NFT / 系列                | EN / TRANS | —                                                              | —                                         |
| swap                      | 兌換                      | TRANS      | —                                                              | Rabby “兌換”                              |
| send / transfer           | 發送 / 轉帳               | TRANS      | 轉賬 (also HK; pick one)                                       | IFEC “發送”; OSL “轉帳”                   |
| receive                   | 接收                      | TRANS      | —                                                              | IFEC “接收”                               |
| deposit                   | 存入                      | TRANS      | 充值 (exchange deposit)                                        | OSL “充值”                                |
| borrow                    | 借入                      | TRANS      | —                                                              | —                                         |
| stake                     | 質押                      | TRANS      | —                                                              | Rabby                                     |
| sign in (wallet)          | 用錢包登入                | TRANS      | 登錄 (mainland)                                                | Rabby “登入”                              |
| expires / deadline        | 到期時間 / 截止時間       | TRANS      | —                                                              | Rabby “過期時間”                          |
| proxy                     | 代理合約                  | TRANS      | —                                                              | —                                         |
| implementation            | 實現合約                  | TRANS      | 實作 (Taiwan)                                                  | unverified                                |
| verified source code      | 已驗證源代碼              | TRANS      | 原始碼 (Taiwan; also understood)                               | unverified                                |
| descriptor (ERC-7730)     | 描述檔案（ERC-7730）      | TRANS      | 描述文件 (acceptable in HK)                                    | —                                         |
| token list                | 代幣列表                  | TRANS      | 清單 (also HK)                                                 | —                                         |
| points                    | 積分                      | TRANS      | 點數 (Taiwan feel)                                             | Rabby zh-HK “積分”                        |
| plan (subscription)       | 訂閱計劃                  | TRANS      | 套餐 (mainland/telecom), 方案 (Taiwan)                         | unverified                                |
| top-up / point pack       | 增值 / 積分包             | TRANS      | 充值 (also HK, exchange style), 加值 (Taiwan)                  | “增值” per Octopus convention, unverified |
| AI explanation            | AI 解說                   | EN+TRANS   | —                                                              | —                                         |
| “In plain words”          | 簡單來說                  | TRANS      | 大白話 (mainland), 白話 (Taiwan)                               | —                                         |
| “Original (English)”      | 原文（英文）              | TRANS      | —                                                              | —                                         |
| Simple / Pro view         | 簡易 / 專業               | TRANS      | 進階 (Taiwan)                                                  | —                                         |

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

- Slots never inflect. HK issues are classifiers, function words and formal connectives.
- Classifiers: 這筆交易 (Rabby “這筆交易有留言”; 一宗交易 is news register), 一個地址, 一項授權, 一批調用, 3 個調用. `{count}` templates must carry the classifier.
- Function words: 目前 (not 當前), 按 / 根據 (both fine in HK), 透過 (OSL uses it), 直至 (formal HK) or 直到.
- Spacing: “你授權 Permit2 動用你的 USDT，額度無上限。” No space before full-width punctuation; 0x8c79…b9A9 stays tight.
- Sample #11 with values: 你授權 Permit2 動用你的 USDT，額度無上限；簽署後會一直有效，直至你撤銷授權。 Capped amount: 你授權 Uniswap Universal Router 最多動用你的 1,000 USDC；簽署後會一直有效，直至你撤銷授權或額度用完。
- Sample #12: 按目前鏈上狀態模擬，這筆交易會失敗：「Min return not reached」。 Keep the revert text verbatim in 「」, with 。 outside. If the reason is empty, use a separate string: 「……會失敗，合約沒有提供原因。」
- Amounts: “1,000 USDT”, “至少 950 USDC”, “約 0.0021 ETH”. Do not use 萬 / 億 for token amounts.
- Cantonese grammar must not leak in: write 的 (not 嘅), 了 (not 咗), 不 (not 唔), 看 (not 睇), 這 (not 呢個), 他們 (not 佢哋).

## 5. Typography and formatting (quotes, punctuation, spacing, numbers, dates/times, units, line breaking)

- **Quotes:** 「」 primary, 『』 nested. IFEC and Apple HK use 「」 (Apple HK: 5 「, 0 “). The SFC mixes in “ ”, so Elume picks 「」 for consistency with HK consumer products.
- **Punctuation:** full-width ，。、：；？！（）, ellipsis ……, dash ——.
- **Spacing:** a half-width space between Han and Latin/digits (OSL “OSL 平台”, Rabby “Gas 費”).
- **Character variants:** HK 常用字字形表 forms (裏, 着, 綫, 户) vs Taiwan-style forms (裡, 著, 線, 戶). Observed HK web practice is mixed: Apple HK uses 户 but 什麼; IFEC uses 裡 / 線; Rabby zh-HK uses 裡 / 線 / 戶 / 什麼 (0 × 甚麼). Recommendation: 裡, 線, 著, 戶, 什麼 (the forms most HK web readers see daily), applied consistently. Reviewer to confirm.
- **Numbers:** 1,234,567.891 (Intl zh-HK). Currency, if ever: HK$ / 港元.
- **Dates:** 2026年11月22日 or 22/11/2026. HK uses day/month order in numeric dates, so avoid 11/22. Prefer the written form or ISO 2026-11-22 in tables.
- **Time:** Intl zh-HK prints “下午9:05:00”. Prefer 24-hour 21:05 for block times (`hourCycle: 'h23'`). Reviewer to confirm.
- **Time zone (code bug):** the code labels every zh* locale **北京時間**. For HK readers this is wrong. HK keeps its own time (香港時間, HKT), and labelling HK clocks Beijing time is a politically loaded erasure of HK's separate system that many HK users would resent. It does not matter that the offset is equal. Hard-coding 香港時間 is also wrong when the reader is in London or Vancouver, both large HK diaspora cities. **Use the browser's zone and name it**: `Intl.DateTimeFormat('zh-HK', { timeZone, timeZoneName: 'longGeneric' })` gives 香港標準時間 for Asia/Hong_Kong and 英國時間 for Europe/London (verified, Node 22). For Asia/Hong_Kong you may override the label to **香港時間**. Fallback: GMT+8.
- **Line breaking:** `line-break: strict` so 」，。 never start a line.
- **Fonts and glyphs:** `<html lang="zh-Hant-HK">` (or `zh-HK`). Stack: `"PingFang HK", "Noto Sans HK", "Noto Sans CJK HK", "Source Han Sans HC", "Microsoft JhengHei", sans-serif`. Windows has no HK-specific sans system font, so JhengHei (Taiwan glyph standard) is the usual fallback; ship Noto Sans HK as a web font if exact HK glyphs matter. One code point can have different SC, TC (Taiwan) and HK glyphs; that is why Noto ships separate SC, TC and HK families. With `lang="zh-TW"` or a bare `zh`, HK readers get Taiwan or mainland glyph shapes. HK must have its own `lang`.

## 6. Sensitivities (words, examples, colours, symbols, place/political naming, religious/gambling connotations, what in the English/Chinese copy would not carry over, the tagline)

- **Naming Hong Kong.** In UI, **香港**. Use 香港特別行政區 only in formal or legal contexts. Avoid 中國香港 in the language menu. Many HK users find it pointed, and Apple's region page simply says 香港 (https://www.apple.com/choose-country-region/). Microsoft's label is “中文 (繁體 香港特別行政區)” (https://learn.microsoft.com/en-us/locale); Google's is “中文（香港）” (https://accounts.google.com/signin?hl=en). CLDR (Intl.DisplayNames) produces “中文（中國香港特別行政區）”, so hard-code the label instead.
- **The mainland** is **內地** in HK usage (SFC “內地與香港股市互聯互通”). Not 大陸 or 中國 when contrasting with HK.
- **Taiwan**: if ever mentioned, 台灣. Never put political qualifiers in HK copy. The topic is sensitive in HK as well, so avoid it.
- **Language menu:** **繁體中文（香港）**, as Rabby labels it. The alternative 中文（香港） is acceptable. Never flags (the HK regional flag would raise questions about the Taiwan entry).
- **Colours:** HK quotes prices green = up, red = down (Western convention, unlike the mainland and Taiwan). This is from general knowledge, so verify. Elume should not rely on colour for gain/loss. Use signs and words (轉出 / 轉入).
- **Gambling and luck:** HK has strong 賭 / 馬 / 六合彩 associations. Avoid 博 / 搏 / 賭一把 / 中伏 / 爆倉 in UI. Avoid playful 4 (死) / 8 (發) number jokes in examples. Use neutral sample amounts.
- **Tagline:** “簽署之前，看清它會做什麼。” (or 甚麼 if the reviewer picks the HK 字形表 / government form; see section 5). Landing h1: “看清你要簽署的內容。” Avoid 放心簽 (a verdict) and Cantonese puns (e.g. 睇清楚先簽) except possibly in marketing, after review.
- **Carry-over traps:** 大白話 → 簡單來說. 以後 → 之後. 信息 → 資訊 / 訊息. 隱私 → 私隱. 網路 → 網絡. 軟體 → 軟件. 影片 / 視頻 → 影片 (HK uses both; 影片 is safer). 駭客 (Taiwan) → 黑客. 行動裝置 (Taiwan) → 流動裝置.

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

- **Context:** the SFC licenses virtual-asset trading platforms. Unlicensed promotion of VA trading to HK investors is a regulatory issue. Elume is not a platform and must not resemble one: no trading CTAs, no prices, no 投資 / 回報 wording.
- **SFC non-endorsement model:** “證監會發表本名單，並不表示對任何……的表現或信用作出保證。” OSL: “本網站不構成任何數字資產或金融工具交易的招攬、邀請或要約。” and “請在參與任何投資活動前謹慎行事，並評估自身的風險承受能力。” (URLs in section 2). The common HK phrase “以上內容僅供參考，並不構成任何投資建議” is widely seen but was **not verified** on a fetched page in this research.
- **Not-a-verdict, native options:**
  - Landing: “Elume 只說明這項請求會做什麼，不會判斷你應否簽署。”
  - Card footer: “以上為 Elume 核實、模擬或推斷的內容，並不表示對其安全性作出任何保證。”
  - AI line: “由 AI 撰寫，或有錯誤。請以卡片上 Elume 核實的內容為準。”
  - Simulation caveat: “模擬按目前鏈上狀態進行；鏈上狀態改變後，結果或會不同。”
  - Legal line if needed: “本頁內容僅供參考，並不構成任何投資建議，亦不代表對任何合約或對方作出保證。”
- **Avoid:** 安全 / 不安全 / 高風險 / 可信 / 騙局 (as a label) / 建議簽署 / 切勿簽署 / 放心. Describe consequences: “簽署後，獲授權方可隨時轉走你的 USDT，直至你撤銷授權。”

## 8. The 12 sample strings (table: # | English | native | confidence high/medium/low | note)

| #   | English                                                                                     | native                                                                       | confidence | note                                                         |
| --- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------ |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | 簽署之前，看清它會做什麼。（h1：看清你要簽署的內容。）                       | medium     | 甚麼 vs 什麼: section 5.                                     |
| 2   | Content (What you are signing)                                                              | 內容（你要簽署的是什麼）                                                     | high       | —                                                            |
| 3   | With                                                                                        | 對方                                                                         | high       | —                                                            |
| 4   | Simulated (Re-run)                                                                          | 模擬（重新執行）                                                             | high       | —                                                            |
| 5   | Later                                                                                       | 簽署之後                                                                     | medium     | Short form 之後.                                             |
| 6   | Fact                                                                                        | 事實                                                                         | high       | —                                                            |
| 7   | Simulation                                                                                  | 模擬                                                                         | high       | —                                                            |
| 8   | Claim                                                                                       | 聲明                                                                         | medium     | Alternatives 對方聲稱 / 第三方說法.                          |
| 9   | Inference                                                                                   | 推斷                                                                         | high       | —                                                            |
| 10  | unlimited                                                                                   | 無上限                                                                       | high       | Rabby uses 無限 / 無限額度; 無上限 is clearer in a sentence. |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | 你授權 Permit2 動用你的 USDT，額度無上限；簽署後會一直有效，直至你撤銷授權。 | high       | 直至 is HK formal; 直到 also fine.                           |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | 按目前鏈上狀態模擬，這筆交易會失敗：「{reason}」。                           | high       | 目前 not 當前 (Rabby zh-HK 目前 65 / 當前 0).                |

## 9. Open questions for the native reviewer

1. 調用 vs 呼叫, 批量 vs 批次, 導入 vs 匯入: Rabby zh-HK uses the Taiwan-leaning forms. Which does an HK DeFi user expect?
2. 積分 vs 點數 for points; 訂閱計劃 for plan; 增值 vs 充值 for top-up.
3. Character standard: 裡 / 線 / 著 / 戶 / 什麼 (web practice) or 裏 / 綫 / 着 / 户 / 甚麼 (HK 字形表, Apple HK partly)?
4. 獲授權方 or 被授權方 for spender?
5. Is any Cantonese acceptable in marketing (not in the card)?
6. 帳戶 or 賬戶? (OSL uses 賬戶; IFEC and Rabby use 帳戶.)
7. The green-up / red-down colour convention in HK: confirm before any colour coding.
