# 繁體中文（台灣）(zh-TW) — Elume style guide

## 0. Summary for the writer (10 lines max)

1. Write Taiwan Mandarin natively in Traditional characters. **Never** produce this locale by converting zh-CN, whether with OpenCC s2t, s2tw or s2twp (section 2 shows the damage).
2. Address the reader as **你**. Apple TW, ethereum.org zh-tw and recent Binance zh-TC academy pages use 你. 您 appears in exchange marketing; do not mix the two.
3. Quotes are **「」** (nested 『』). Use full-width punctuation, and a half-width space between Han and Latin/digits.
4. Core terms: 簽署 / 簽名, 簽名請求, 授權 (Binance uses 核准), 授權額度, 無上限, 撤銷授權, 智能合約 (智慧合約 is also seen), 網路, 交易雜湊, 區塊鏈瀏覽器, 助記詞, 私鑰, 錢包, 代幣, 帳戶, 模擬, 預設, 資訊, 軟體, 程式.
5. **Never show 北京時間.** Show the browser's time zone, named. For Asia/Taipei, Intl gives 台北標準時間; 台灣時間 is the everyday name.
6. Language menu label: **繁體中文（台灣）**. No flags, and never “中國台灣” or “Taiwan, Province of China”.
7. Not-a-verdict line: “Elume 不會替你判斷該不該簽。” Never write 安全 / 有風險 / 建議簽署.
8. `lang="zh-Hant-TW"` (or `zh-TW`), with a font stack led by PingFang TC / Microsoft JhengHei / Noto Sans TC.
9. Taiwan vocabulary is not Hong Kong vocabulary (網路 vs 網絡, 軟體 vs 軟件, 隱私 vs 私隱). zh-HK has its own guide.

## 1. Register and form of address (decision + reason + evidence quotes with URLs)

**Decision: 你. Calm, precise, friendly-neutral. Not salesy, not bureaucratic.**

Evidence:

- Apple TW privacy page: “保護你的隱私，這就是 Apple。”, with 你 116 times and 您 0 times (https://www.apple.com/tw/privacy/).
- Binance Academy zh-TC (2026): “你不需要建立帳戶即可使用 Etherscan 的大多數功能。” Its disclaimer also uses 你: “你應向適當的專業顧問尋求自身建議。” (https://www.binance.com/zh-TC/academy/articles/what-is-etherscan-and-how-to-use-it). The older Binance zh-TC blog used 您 (“一旦授予核准，此權限將保持有效，直至您核准的金額消耗完或手動撤銷它。”, quoted through the fetch tool: https://www.binance.com/zh-TC/blog/all/web3-%E9%8C%A2%E5%8C%85%E5%AE%89%E5%85%A8%E6%A0%B8%E5%87%86%E6%99%BA%E6%85%A7%E5%90%88%E7%B4%84%E4%BA%A4%E6%98%93%E7%9A%84%E9%A2%A8%E9%9A%AA-4317275693972329667?hl=zh-TC).
- ethereum.org zh-tw: “本指南將教你如何檢視所有已獲准存取你資金的智能合約清單，以及如何取消這些權限。” (https://ethereum.org/zh-tw/guides/how-to-revoke-token-access/).
- Local exchanges mix the two forms. BitoPro's homepage has both “幣託是你信賴的靠山” and “保護您的資產，我們竭盡全力” (https://www.bitopro.com/ns/home). The MAX blog body uses 你 (“新增你想提領的地址”) with 您 in a compliance sentence (“需額外選擇您轉出的目的地”) (https://blog.maicoin.com/2026/10/29/max-exchange-deposit-withdrawal-travel-rule-guide/). MaiCoin's security article uses 您 (“透徹理解您在簽什麼”).

Reason: in Taiwan, 你 is the standard voice of consumer software (Apple, Google, LINE). 您 signals customer service or finance marketing. Elume is a tool stating facts, so 你 fits, and it matches zh-CN's 你 without being a copy of it. Keep one form per page.

Register rules: short declarative sentences; use Taiwan function words (目前 not 當前, 依 / 根據 not 按, 透過 not 通過, 之後 not 以後 for “afterwards”). Avoid mainland internet words (靠譜, 牛, 小白, 搞定). Avoid PTT slang (韭菜, 割韭菜, all in) in UI.

## 2. How trusted products in this market write (observed quotes, URLs, what to copy, what to avoid)

**Binance Academy zh-TC** (https://www.binance.com/zh-TC/academy/articles/what-is-etherscan-and-how-to-use-it). This is a fully Taiwan-localised page and the best model for terms:

- “交易雜湊：此交易的唯一識別碼”
- “燃料價格：交易每單位燃料的成本”
- “代幣預設會依市值排序。”
- “這些權限稱為代幣核准，除非你撤銷，否則會無限期保持有效。”
- “若你對某合約授予無上限核准，而該合約日後遭到利用，你的資金可能面臨風險。”
- “每次撤銷都需要支付少量燃料費來處理，因為撤銷核准本身就是以太坊上的一筆交易。”
- “Etherscan 也提供 AI 驅動的程式碼閱讀器，可用淺顯易懂的語言解釋智能合約程式碼的作用。”
- UI names in [ ]: “點擊 [合約] 分頁”. In prose it uses 「」: “本內容以「現狀」提供”.
- Copy: 交易雜湊, 預設, 依, 無上限, 撤銷, 程式碼, 網路, 帳戶, 區塊鏈瀏覽器. Note its choices 核准 (approve) and 燃料費 (gas fee): legitimate Taiwan forms, but not the only ones (see the glossary).

**Same Binance article in zh-CN** (https://www.binance.com/zh-CN/academy/articles/what-is-etherscan-and-how-to-use-it). It is a separate native write-up, not a conversion: 交易哈希 ↔ 交易雜湊, Gas 价格 ↔ 燃料價格, 代币默认 ↔ 代幣預設, 代币授权 ↔ 代幣核准, 您 ↔ 你, 【更多】 ↔ [更多]. This shows that trusted brands write zh-TW separately.

**ethereum.org zh-tw** (https://ethereum.org/zh-tw/guides/how-to-revoke-token-access/):

- “試圖在未來節省少量的燃料” (gas = 燃料)
- “進入網站後，點擊「連接錢包 (Connect wallet)」。”
- “確保你在錢包和網站中使用相同的網路。”
- “為什麼專案會設定無上限的代幣授權額度？” and “合約權限沒有到期日。”
- Copy: 「」, 網路, 專案 (not 項目), 設定, 存取, 使用者, 清單, 無上限, 授權額度.

**MaiCoin / MAX (Taiwan's largest local exchange group).** Its help centre (support.maicoin.com) returned 403 to automated fetches, so the blog is used instead:

- “Smart Contract（智能合約）／智能合約是部署在區塊鏈上的自動執行程式” and “Gas Fee（礦工費）／在區塊鏈上進行交易時需支付的手續費，費用高低會隨網路壅塞程度變動。” plus “Seed Phrase（助記詞）”, “Private Key（私鑰）” (https://blog.maicoin.com/2026/01/05/maicoin-crypto-beginners-60-cryptocurrency-terms-dyor-fomo-dao/).
- “在按下確認鍵前，請審核螢幕上的合約地址、互動函數 (Function)、以及授權對象。” and “理想情況下，這是一台除了錢包軟體和作業系統更新外，不與外界進行非必要網路通訊的裝置。” and “果斷撤銷所有非必要的、陳舊的或可疑的合約授權。” (https://blog.maicoin.com/2025/10/15/crypto-whales-security-part1/).
- “進入「錢包」，找到「TWD」新臺幣餘額，再點選「入金」。”, “加密貨幣轉帳則可能涉及區塊鏈網路、錢包地址、主網選擇等。”, “⛔️區塊鏈交易一旦成功發送，無法像銀行轉帳一樣直接取消或撤回。” (MAX blog, URL above).
- Copy: 智能合約, 授權, 撤銷, 軟體, 網路, 螢幕, 點選, 「」 around UI labels, 發送. Avoid: emoji in UI.

**BitoPro** (https://www.bitopro.com/ns/home). The help centre support.bitopro.com returned 403. Homepage quotes: “完成身分驗證 (KYC)” (身分, not 身份), “點數換幣，有點賺”, “加值台幣 可以透過超商加值以及匯款加值！”, “首波支援「全家」會員”. The disclaimer page shows a slip worth avoiding: “本公司作為“網絡服務提供者”的第三方平台……” (https://www.bitopro.com/ns/disclaimer). Its 網絡 and “ ” are mainland forms inside a Taiwan legal text. This is the kind of residue that conversion leaves.

**MetaMask in Taiwan.** The Help Centre has no zh-TW locale: hreflang lists only zh-CN for Chinese (https://support.metamask.com/zh-cn/). In the extension, zh_TW has 318 strings against 4,039 for zh_CN (https://github.com/MetaMask/metamask-extension/tree/main/app/_locales), so Taiwan users mostly see English. Its few zh_TW strings are still useful: “批准花費上限”, “無限”, “區塊鏈瀏覽器”, “這個網路的區塊鏈瀏覽器網址。”, sign “簽署”, message “訊息”, account “帳戶”, “助憶詞為 12, 15, 18, 21 或 24 個單字” (助憶詞 is a rare variant; the market says 助記詞).

**OKX zh-hant: a converted page (what not to do).** OKX serves one zh-Hant for all Traditional readers (hreflang has zh-Hant, no zh-TW or zh-HK). The text is a character conversion of zh-hans (https://www.okx.com/zh-hant/help/how-do-i-manage-my-wallet-app):

- “OKX Wallet 是一款非託管且去中心化的多鏈錢包，為全球用戶提供一站式資產管理、安全存儲、劃轉及其他功能。”
- “目前，OKX Web3 錢包支持 80 多個網絡” · “設置錢包密碼” · “導入錢包” · “硬件錢包” · “社交賬戶登錄” · “在多個平臺（iOS、Android 和網頁擴展）上”
- A Taiwan writer would write 支援, 網路, 設定, 匯入, 硬體錢包, 帳戶, 登入, 擴充功能. Every one of those lines reads as “mainland text in Traditional characters”.

**OpenCC demonstration** (opencc-js 1.x, run 2026-11-22 on the zh-CN source strings):

| zh-CN                                | s2t / s2tw                           | s2twp (phrase mode) | Natural zh-TW                        | Problem                                    |
| ------------------------------------ | ------------------------------------ | ------------------- | ------------------------------------ | ------------------------------------------ |
| 软件                                 | 軟件                                 | 軟體                | 軟體                                 | s2t gives the HK/mainland word             |
| 信息                                 | 信息                                 | 資訊                | 資訊 / 訊息                          | s2t keeps a mainland word                  |
| 网络                                 | 網絡                                 | 網路                | 網路                                 | —                                          |
| 默认                                 | 默認                                 | 預設                | 預設                                 | —                                          |
| 程序                                 | 程序                                 | 程式                | 程式                                 | —                                          |
| 账户                                 | 賬戶                                 | 賬戶                | 帳戶                                 | **even s2twp is wrong**                    |
| 交易哈希                             | 交易哈希                             | 交易雜湊            | 交易雜湊                             | —                                          |
| 用户                                 | 用戶                                 | 使用者              | 使用者 / 用戶                        | s2twp changes the register                 |
| 发送                                 | 發送                                 | 傳送                | 發送 (MAX “發送”)                    | **s2twp over-converts**                    |
| 智能合约                             | 智能合約                             | 智慧合約            | 智能合約 (MaiCoin, Binance Academy)  | s2twp forces the less common industry form |
| 文件                                 | 文件                                 | 檔案                | 文件 (document) / 檔案 (file)        | s2twp cannot tell the meanings apart       |
| 在后台运行程序                       | 在後臺運行程序                       | 在後臺執行程式      | 在背景執行程式                       | 後臺 is a stage-backstage word here        |
| 按当前链上状态模拟，这笔交易会失败： | 按當前鏈上狀態模擬，這筆交易會失敗： | (same)              | 依目前鏈上狀態模擬，這筆交易會失敗： | phrasing (按 / 當前) is untouched          |
| 北京时间                             | 北京時間                             | 北京時間            | (browser zone)                       | conversion cannot fix meaning              |
| 大白话                               | 大白話                               | 大白話              | 白話說明                             | a mainland northern colloquialism survives |

Conclusion: no conversion mode is acceptable. Write every string in Taiwan Chinese, then have a Taiwan reviewer read it aloud.

## 3. Glossary (table: concept | term | mark EN/TR-lit/TRANS | rejected alternatives and why | evidence)

Marks: **EN** = keep the Latin term; **TRANS** = translate. No transliteration convention applies.

| Concept                   | Term                        | Mark       | Rejected alternatives and why                                                                                                                                                     | Evidence                                          |
| ------------------------- | --------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| sign (verb)               | 簽署                        | TRANS      | 簽字 (paper); 簽章 (legal/PKI register)                                                                                                                                           | MetaMask zh_TW “簽署”; MaiCoin “簽署交易”         |
| signature                 | 簽名                        | TRANS      | 簽章 (formal 數位簽章, too legal for UI)                                                                                                                                          | 動區 / Binance “簽名”                             |
| signer                    | 簽署者                      | TRANS      | 簽名方 / 簽名人                                                                                                                                                                   | —                                                 |
| signature request         | 簽名請求                    | TRANS      | 簽署要求                                                                                                                                                                          | Rabby zh-HK “簽名請求” (shared Traditional term)  |
| approve                   | 授權                        | TRANS      | 核准 (Binance zh-TC; correct but bureaucratic in Taiwan, like a permit approval); 批准 (MetaMask)                                                                                 | MaiCoin “合約授權”; ethereum.org zh-tw “授權”     |
| approval / allowance      | 授權 / 授權額度             | TRANS      | 花費上限 (MetaMask)                                                                                                                                                               | ethereum.org zh-tw “代幣授權額度”                 |
| unlimited                 | 無上限                      | TRANS      | 無限 (short tag only), 無限制                                                                                                                                                     | ethereum.org zh-tw “無上限”; Binance “無上限核准” |
| up to / at most           | 最多                        | TRANS      | —                                                                                                                                                                                 | —                                                 |
| at least                  | 至少                        | TRANS      | —                                                                                                                                                                                 | —                                                 |
| about (≈)                 | 約                          | TRANS      | 大約                                                                                                                                                                              | —                                                 |
| revoke                    | 撤銷授權                    | TRANS      | 取消授權 (acceptable; pick one), 收回 (OK in sentences)                                                                                                                           | MaiCoin, Binance “撤銷”                           |
| spender                   | 被授權方                    | TRANS      | 花費者                                                                                                                                                                            | MaiCoin “授權對象” (acceptable synonym)           |
| recipient                 | 接收方 / 收款方             | TRANS      | —                                                                                                                                                                                 | Binance zh-TC “接收地址”                          |
| sender                    | 發送方                      | TRANS      | 寄件者                                                                                                                                                                            | Binance zh-TC “發送地址”                          |
| owner                     | 擁有者 / 持有者             | TRANS      | 所有者 (mainland-leaning)                                                                                                                                                         | Binance zh-TC “持有者”                            |
| operator                  | 操作方                      | TRANS      | 營運商                                                                                                                                                                            | unverified                                        |
| contract / smart contract | 合約 / 智能合約             | TRANS      | 智慧合約: common Taiwan general-tech form (Binance blog zh-TC, OpenCC s2twp), but MaiCoin, Binance Academy zh-TC and ethereum.org zh-tw use 智能合約. Reviewer decides; never mix | see section 2                                     |
| call (noun)               | 呼叫 / 合約呼叫             | TRANS      | 調用 (mainland)                                                                                                                                                                   | Rabby zh-HK “合約呼叫”; s2twp                     |
| function                  | 函式                        | TRANS      | 函數 (math; MaiCoin uses 互動函數, acceptable)                                                                                                                                    | Taiwan programming usage                          |
| call data                 | 呼叫資料（calldata）        | TRANS+EN   | 調用數據                                                                                                                                                                          | —                                                 |
| simulate / simulation     | 模擬                        | TRANS      | 仿真                                                                                                                                                                              | Rabby “交易模擬”                                  |
| re-run                    | 重新執行                    | TRANS      | 重新運行 (mainland)                                                                                                                                                               | s2twp; Taiwan usage                               |
| test run                  | 試跑 / 試執行               | TRANS      | —                                                                                                                                                                                 | unverified                                        |
| fact / claim / inference  | 事實 / 聲明 / 推斷          | TRANS      | 推論 (also fine)                                                                                                                                                                  | —                                                 |
| undetermined              | 無法確定                    | TRANS      | 無 / 沒有 (means none)                                                                                                                                                            | —                                                 |
| not modelled              | 未納入模擬                  | TRANS      | 未建模                                                                                                                                                                            | —                                                 |
| verified / checked        | 已查核 / 已驗證             | TRANS      | 已核實 (mainland/HK feel)                                                                                                                                                         | Taiwan “事實查核”                                 |
| “node says”               | 節點回報                    | TRANS      | 節點所稱 (stiff)                                                                                                                                                                  | unverified                                        |
| batch of calls            | 一批呼叫 / 批次呼叫         | TRANS      | 批量 (mainland)                                                                                                                                                                   | s2twp “批次”                                      |
| user operation            | 使用者操作（UserOperation） | TRANS+EN   | 用戶操作                                                                                                                                                                          | —                                                 |
| smart account             | 智能帳戶                    | TRANS      | 智慧帳戶 (match the smart-contract decision)                                                                                                                                      | —                                                 |
| account                   | 帳戶                        | TRANS      | 賬戶, 賬號                                                                                                                                                                        | Binance zh-TC, BitoPro, MAX                       |
| address                   | 地址                        | TRANS      | 位址 (networking term; not used in crypto)                                                                                                                                        | MAX “錢包地址”                                    |
| delegate / delegation     | 委託                        | TRANS      | 代理                                                                                                                                                                              | Rabby “EIP-7702 委託”                             |
| order / fill              | 訂單 / 掛單 / 成交          | TRANS      | —                                                                                                                                                                                 | —                                                 |
| permit                    | Permit 簽名                 | EN+TRANS   | 許可                                                                                                                                                                              | —                                                 |
| typed data                | 結構化訊息（EIP-712）       | TRANS      | 類型化資料 (Rabby; literal)                                                                                                                                                       | —                                                 |
| message                   | 訊息                        | TRANS      | 信息, 消息 (mainland)                                                                                                                                                             | MetaMask zh_TW “訊息”                             |
| raw signature             | 原始簽名                    | TRANS      | —                                                                                                                                                                                 | —                                                 |
| gas                       | Gas                         | EN         | 燃料 (Binance, ethereum.org: understood but literal), 礦工費 (MaiCoin glossary; pre-PoS)                                                                                          | section 2                                         |
| fee (network fee)         | 網路手續費（Gas 費）        | TRANS      | 燃料費 (fine in prose), 礦工費                                                                                                                                                    | MAX “礦工費或網路費” (search snippet, unverified) |
| gas price                 | Gas 價格                    | EN+TRANS   | 燃料價格                                                                                                                                                                          | Rabby “Gas 價格”                                  |
| nonce                     | Nonce                       | EN         | —                                                                                                                                                                                 | —                                                 |
| block                     | 區塊                        | TRANS      | —                                                                                                                                                                                 | Binance zh-TC                                     |
| mined / confirmed         | 已上鏈 / 已確認             | TRANS      | —                                                                                                                                                                                 | —                                                 |
| transaction               | 交易                        | TRANS      | —                                                                                                                                                                                 | —                                                 |
| transaction hash          | 交易雜湊（TxID）            | TRANS      | 交易哈希 (mainland/HK); 交易序號                                                                                                                                                  | Binance zh-TC “交易雜湊”                          |
| receipt                   | 交易收據                    | TRANS      | 回執 (mainland)                                                                                                                                                                   | unverified                                        |
| block explorer            | 區塊鏈瀏覽器                | TRANS      | 區塊瀏覽器 (s2t output)                                                                                                                                                           | Binance zh-TC; MetaMask zh_TW                     |
| wallet                    | 錢包                        | TRANS      | —                                                                                                                                                                                 | —                                                 |
| seed phrase               | 助記詞                      | TRANS      | 助憶詞 (MetaMask zh_TW, rare), 種子短語 (literal), 註記詞 (not observed anywhere; treat as an error)                                                                              | MaiCoin, OKX                                      |
| private key               | 私鑰                        | TRANS      | 私人金鑰 (formal PKI)                                                                                                                                                             | MaiCoin                                           |
| network / chain           | 網路 / 鏈 / 主網            | TRANS      | 網絡 (HK/mainland)                                                                                                                                                                | MAX “區塊鏈網路”                                  |
| native coin               | 原生代幣                    | TRANS      | 主幣 (colloquial)                                                                                                                                                                 | —                                                 |
| token                     | 代幣                        | TRANS      | 通證, 令牌                                                                                                                                                                        | all                                               |
| NFT / collection          | NFT / 系列                  | EN / TRANS | 合集 (mainland)                                                                                                                                                                   | —                                                 |
| swap                      | 兌換                        | TRANS      | 閃兌                                                                                                                                                                              | —                                                 |
| send / transfer           | 發送 / 轉帳                 | TRANS      | 傳送 (s2twp; not crypto usage), 轉賬                                                                                                                                              | MAX “發送”, “轉帳”                                |
| receive                   | 接收                        | TRANS      | 收款 (fine)                                                                                                                                                                       | MetaMask zh_TW “接收”                             |
| deposit                   | 存入                        | TRANS      | 入金 (exchange-specific: fiat in)                                                                                                                                                 | MAX “入金”                                        |
| borrow                    | 借入                        | TRANS      | —                                                                                                                                                                                 | —                                                 |
| stake                     | 質押                        | TRANS      | 抵押                                                                                                                                                                              | —                                                 |
| sign in (wallet)          | 用錢包登入                  | TRANS      | 登錄 (mainland)                                                                                                                                                                   | Taiwan usage                                      |
| expires / deadline        | 到期時間 / 截止時間         | TRANS      | —                                                                                                                                                                                 | —                                                 |
| proxy                     | 代理合約                    | TRANS      | —                                                                                                                                                                                 | —                                                 |
| implementation            | 實作合約                    | TRANS      | 實現合約 (mainland)                                                                                                                                                               | Taiwan programming usage                          |
| verified source code      | 已驗證原始碼                | TRANS      | 源代碼 (mainland)                                                                                                                                                                 | Binance zh-TC “程式碼”                            |
| descriptor (ERC-7730)     | 描述檔（ERC-7730）          | TRANS      | 描述文件 (文件 = document in Taiwan)                                                                                                                                              | —                                                 |
| token list                | 代幣清單                    | TRANS      | 代幣列表                                                                                                                                                                          | ethereum.org zh-tw “清單”                         |
| points                    | 點數                        | TRANS      | 積分 (HK/mainland feel)                                                                                                                                                           | BitoPro “點數換幣”                                |
| plan (subscription)       | 訂閱方案                    | TRANS      | 套餐 (mainland)                                                                                                                                                                   | Taiwan usage                                      |
| top-up / point pack       | 加值 / 點數包               | TRANS      | 充值 (mainland)                                                                                                                                                                   | BitoPro “超商加值”                                |
| AI explanation            | AI 說明                     | EN+TRANS   | AI 解讀                                                                                                                                                                           | —                                                 |
| “In plain words”          | 白話說明                    | TRANS      | 大白話 (mainland colloquial)                                                                                                                                                      | Binance zh-TC “淺顯易懂的語言”                    |
| “Original (English)”      | 原文（英文）                | TRANS      | —                                                                                                                                                                                 | —                                                 |
| Simple / Pro view         | 簡易 / 進階                 | TRANS      | 專業 (fine), 小白                                                                                                                                                                 | s2twp “進階設定”                                  |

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

- No inflection: slots never change form. The Taiwan-specific issues are function words and classifiers.
- Classifiers: 一筆交易, 一個地址, 一項授權, 一批呼叫, 3 個呼叫. Always include the classifier in `{count}` templates: “這批共 {count} 個呼叫。”
- Function words: 依 / 根據 (not 按), 目前 (not 當前), 透過 (not 通過), 之後 (for afterwards), 直到 (fine) or 直至 (formal).
- Spacing: “你授權 Permit2 動用你的 USDT，額度無上限。” Put no space before full-width punctuation, and keep a truncated address tight: 0x8c79…b9A9.
- Sample #11 with values: 你授權 Permit2 動用你的 USDT，額度無上限；簽署後會一直有效，直到你撤銷授權。 Capped amount: 你授權 Uniswap Universal Router 最多動用你的 1,000 USDC；簽署後會一直有效，直到你撤銷授權或額度用完。 Neither value forces any change.
- Sample #12: 依目前鏈上狀態模擬，這筆交易會失敗：「Min return not reached」。 Keep the revert text verbatim inside 「」 with 。 outside. If the reason itself contains 「」, nest with 『』. If the reason is empty, use a separate string: 「……會失敗，合約沒有提供原因。」
- 的 stacking: “你對 USDT 的授權額度”, not “你的 USDT 的授權的額度”.
- Amounts: “1,000 USDT”, “至少 950 USDC”, “約 0.0021 ETH”. Do not use 萬 / 億 for token amounts.

## 5. Typography and formatting (quotes, punctuation, spacing, numbers, dates/times, units, line breaking)

- **Quotes:** 「」 primary, 『』 nested. This is the Ministry of Education standard (from knowledge; text not fetched). Apple TW uses 「 33 times and “ 0 times (https://www.apple.com/tw/privacy/), as do ethereum.org zh-tw, MAX and BitoPro. “ ” in a Taiwan page reads as mainland (the BitoPro disclaimer slip). Use 《》 for titles and 〈〉 for article or chapter titles.
- **UI labels in prose:** 「連接錢包」 (ethereum.org, MAX), or [合約] as Binance does. Pick 「」.
- **Punctuation:** full-width ，。、：；？！（）. The ellipsis is …… and the dash ——. Taiwan typesetting traditionally centres punctuation in the em box. Fonts handle this when `lang` is right (see fonts).
- **Spacing:** a half-width space between Han and Latin/digits, as observed (“MAX 交易所”, “幣安 Web3 錢包”).
- **Numbers:** 1,234,567.891 (Intl zh-TW). Currency, if ever shown: NT$ or 新臺幣 / 新台幣 (MAX uses both forms; pick 新台幣 for UI).
- **Dates:** 2026年11月22日 or 2026/11/22. Do not use the 民國 year (113, 114…) for crypto UI. Government news uses it (CNA dateline “1130625”), but Gregorian is standard in product UI.
- **Time:** Intl zh-TW prints 12-hour “晚上9:05:00”. For block times prefer 24-hour (`hourCycle: 'h23'`): 21:05, which avoids 上午/下午/晚上 ambiguity. Reviewer to confirm.
- **Time zone (code bug):** the code labels every zh* locale **北京時間**. For a Taiwan reader this is wrong and offensive: it tells someone in Taipei that their clock is Beijing's, which echoes PRC sovereignty claims. That it is the same UTC+8 offset does not matter. But hard-coding 台灣時間 is also wrong: a Taiwanese user in Tokyo or San Francisco would see a label that does not match their clock. **Use the browser's zone and name it**: `Intl.DateTimeFormat('zh-TW', { timeZone, timeZoneName: 'longGeneric' })` gives 台北標準時間 for Asia/Taipei and 太平洋時間 for America/Los_Angeles (verified, Node 22). For Asia/Taipei you may override the label to **台灣時間** (everyday Taiwan usage). Fallback: GMT+8.
- **Line breaking:** `line-break: strict` so 」，。 never start a line.
- **Fonts and glyphs:** `<html lang="zh-Hant-TW">` (or `zh-TW`). Stack: `"PingFang TC", "Microsoft JhengHei", "Noto Sans TC", "Noto Sans CJK TC", "Source Han Sans TC", sans-serif`. The same code point can need a different glyph in Taiwan's standard forms than in mainland or HK fonts, for example 骨, 直, 角, 令, 次 (TW vs SC). Without the right `lang`, Chrome may render zh-TW text with an SC or JP font and it looks foreign. Never apply one `lang="zh"` to all three locales. Microsoft JhengHei follows Taiwan forms; PingFang TC is Taiwan, PingFang HK is HK.

## 6. Sensitivities (words, examples, colours, symbols, place/political naming, religious/gambling connotations, what in the English/Chinese copy would not carry over, the tagline)

- **Naming Taiwan.** Write 台灣 (or 臺灣 in formal text). Never 中國台灣, 台灣省, 台灣地區 or 中華台北 (sports context only). Never the ISO name “Taiwan, Province of China”. Apple lists 台灣 on its region page (https://www.apple.com/choose-country-region/). Note that `Intl.DisplayNames` in a zh-CN UI renders TW as 台湾. That output is fine for zh-CN but must never feed the zh-TW menu.
- **Naming the mainland.** If ever needed, 中國 or 中國大陸 (Taiwan media also write 陸, e.g. CNA “國人赴陸”: https://www.cna.com.tw/news/afe/202406250398.aspx). Avoid 內地 (HK/PRC usage) and 祖國.
- **Language menu.** **繁體中文（台灣）**. Observed practice: Google 繁體中文 (zh-TW, https://accounts.google.com/signin?hl=en); Microsoft 中文 (繁體) with title “Chinese (Traditional)” (https://learn.microsoft.com/en-us/locale); Binance and OKX 繁體中文. Elume serves both TW and HK, so the region qualifier is needed. 中文（台灣） is an acceptable alternative. Never use flags: the Taiwan flag emoji is politically charged and is reported hidden on mainland-region iOS (general knowledge, unverified).
- **Colours.** In Taiwan, red = up and green = down for prices (same as mainland, opposite to HK and the West; general knowledge). Elume should not encode gain/loss by colour alone: use signs and words (轉出 / 轉入).
- **Gambling and speculation.** Avoid 賭, 梭哈, 暴富, 穩賺, 歐印 (all in). The FSC's tone is “停看聽” and “審慎評估”, so match that sobriety.
- **Tagline.** Not “解釋你簽署的內容，展示它的執行效果。” (converted mainland phrasing). Proposal: “簽署前，看懂它會做什麼。” Landing h1: “看懂你要簽署的內容。” Avoid 讓你安心簽 (a verdict).
- **Carry-over traps.** 大白話 → 白話說明. 以後 → 之後. 信息 → 資訊 (information) or 訊息 (message): they are two different words in Taiwan. 項目 → 專案 (project). 質量 → 品質. 視頻 → 影片. 激活 → 啟用. 登錄 → 登入. 默認 → 預設. 創建 → 建立. 導入 → 匯入.

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

- **Context.** The FSC (金管會) is the virtual-asset regulator. Local platforms advertise their AML registration, e.g. BitoPro's 「提供虛擬資產服務之事業或人員洗錢防制登記」 with “核准文號：金管證券字第1140350594號” (https://www.bitopro.com/ns/home). The FSC warns about “虛擬資產具無漲跌幅限制、資訊較不透明且本質屬於新興且複雜性商品等3大風險，民眾從事虛擬資產交易前務必停看聽” and asks the public to “審慎評估可能產生的風險” (https://www.cna.com.tw/news/afe/202406250398.aspx). I could not find the text of any FSC rule on mandatory ad warnings, so that is **unverified**. Elume is not a VASP and does no trading. It must not look like an investment or trading service, and should never mention returns or prices.
- **Market disclaimer register.** MaiCoin: “(註：以上內容僅供參考，投資虛擬資產具有風險，請投資人評估自身風險承受能力。)” (https://blog.maicoin.com/2026/08/19/what-is-aave/). Binance zh-TC: “本內容不應被視為財務、法律或其他專業建議，也不構成對購買任何特定產品或服務的推薦。” (Academy URL above). Footer: “風險警告：虛擬資產價格可能會波動。您的投資價值可能下跌或上漲，您可能無法取回投資金額。”
- **Not-a-verdict, native options:**
  - Landing: “Elume 只說明這筆請求會做什麼，不會替你判斷該不該簽。”
  - Card footer: “以上是 Elume 查核、模擬或推斷的結果，不代表安全與否的判斷。”
  - AI line: “由 AI 撰寫，可能有誤。請以卡片中 Elume 查核的內容為準。”
  - Simulation caveat: “模擬依據目前的鏈上狀態，狀態改變後結果可能不同。”
  - Legal line if needed: “本頁內容僅供參考，不構成投資建議，也不代表對任何合約或對方的保證。”
- **Avoid:** 安全 / 不安全 / 高風險 / 可信 / 詐騙 (as a label) / 建議簽署 / 請勿簽署 / 放心. Describe consequences: “簽署後，被授權方可以隨時轉走你的 USDT，直到你撤銷授權。”

## 8. The 12 sample strings (table: # | English | native | confidence high/medium/low | note)

| #   | English                                                                                     | native                                                                       | confidence | note                                                                     |
| --- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------ |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | 簽署前，看懂它會做什麼。（h1：看懂你要簽署的內容。）                         | medium     | Do not convert the zh-CN tagline.                                        |
| 2   | Content (What you are signing)                                                              | 內容（你要簽署什麼）                                                         | high       | —                                                                        |
| 3   | With                                                                                        | 對方                                                                         | high       | —                                                                        |
| 4   | Simulated (Re-run)                                                                          | 模擬（重新執行）                                                             | high       | 執行, not 運行.                                                          |
| 5   | Later                                                                                       | 簽署之後                                                                     | medium     | Short form 之後. Not 以後.                                               |
| 6   | Fact                                                                                        | 事實                                                                         | high       | —                                                                        |
| 7   | Simulation                                                                                  | 模擬                                                                         | high       | —                                                                        |
| 8   | Claim                                                                                       | 聲明                                                                         | medium     | 聲明 often means an official statement (免責聲明). Alternative 對方說法. |
| 9   | Inference                                                                                   | 推斷                                                                         | high       | 推論 also natural.                                                       |
| 10  | unlimited                                                                                   | 無上限                                                                       | high       | ethereum.org zh-tw and Binance zh-TC.                                    |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | 你授權 Permit2 動用你的 USDT，額度無上限；簽署後會一直有效，直到你撤銷授權。 | high       | 核准 instead of 授權 if the reviewer follows Binance.                    |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | 依目前鏈上狀態模擬，這筆交易會失敗：「{reason}」。                           | high       | 依 / 目前 replace mainland 按 / 當前.                                    |

## 9. Open questions for the native reviewer

1. 智能合約 or 智慧合約? Evidence is split: MaiCoin, Binance Academy and ethereum.org use 智能合約; the Binance zh-TC blog and OpenCC s2twp use 智慧合約.
2. 授權 or 核准 for approve? MaiCoin and ethereum.org use 授權; Binance zh-TC uses 核准.
3. Gas fee: 網路手續費, Gas 費, 燃料費 or 礦工費. Which reads most natural to Taiwan DeFi users?
4. 點數 / 加值 / 訂閱方案 for points, top-up and plan. Do they fit?
5. 12-hour (晚上9:05) or 24-hour (21:05) for block times?
6. 白話說明 for “In plain words”, or 簡單說?
7. Is 節點回報 the right gloss for “node says (RPC, not proven)”?
