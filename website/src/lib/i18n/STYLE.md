# How sub3 speaks in each language

This guide is binding for everyone who writes sub3.dev in a language other than English: the messages in
`messages/<locale>/`, the translated guide `src/lib/docs/human.<locale>.md`, and page titles and descriptions. How
the files work is in [README.md](README.md). When a context note (`context/<area>.json`) gives a length limit, the
limit wins; for wording, this guide wins.

The standard: a native reader should find nothing that sounds translated, nothing awkward, nothing offensive and
nothing inaccurate. Write each language as if a product writer at a respected local fintech or developer-tools
company wrote it from scratch, with the English in front of them only so they get the facts right.

---

## Decisions for all languages

### 1. Translate the meaning, keep the facts

- Rebuild sentences the way the language builds them. English word order, clause order and sentence breaks are
  not part of the source. Join or split sentences when that reads more naturally, but each message stays one
  message: never move a fact into another key.
- The facts are exact: amounts, limits (3–32 characters, 32 items, 256 KB, 10 minutes, 7 days), who pays whom,
  what is permanent, and what cannot be undone. Never soften, round or leave one out.
- sub3's English is plain, short and factual. It uses many colons ("No transaction and no cost: you only sign a
  message."). Keep it plain, but use the connective your language would use (a full stop, "so", "because", a dash)
  rather than copying every colon.
- Add no marketing. Never add words like "easy", "seamless", "powerful", "instantly", "one-click" (轻松, 一键, 無縫,
  かんたん, 간편하게, nahtlos, facilement…) if the English does not say them.
- No exclamation marks. No emoji. No reassurance the English does not give: never add "safe", "secure",
  "guaranteed", "trusted" (安全支付, 安心, 안전한, sicher, sécurisé…). Scam pages are full of those words, and wary
  payers know it.
- No claims about law, regulation, licensing, taxes or investment, in any market.

### 2. What is never translated

Kept exactly as written, in every language:

- `sub3`, always lowercase, even at the start of a sentence or a title. Never transliterated (no サブスリー, 서브쓰리,
  сабтри), never capitalized (`Sub3` only in the contract name `Sub3Checkout`), never given a translated descriptor
  that is not in the English (no "sub3 平台" if the English says "sub3"). Where grammar needs a case or a suffix,
  use a generic noun in front (Russian "сервис sub3" only if unavoidable) or the Turkish apostrophe (`sub3'ün`).
- `sub3 connect`, the name of the wallet bridge: lowercase, untranslated.
- Token, network, wallet and company names: `USDC`, `Arc`, `Arc Mainnet`, `Arc Testnet`, `Base`, `MetaMask`,
  `Coinbase Wallet`, `Vela`, `Circle`, `Cloudflare`, `Node`, framework names.
- Everything technical a developer types or reads in code: handles (`@acme`), product keys (`acme/app`), item keys,
  addresses, transaction hashes, URLs, file names, HTTP methods and paths (`GET /v1/access`), header names, field
  names (`sub`, `orderId`), environment variables (`SUB3_ENVIRONMENT`), `llms.txt`, `x402`, `JWT`, `EdDSA`, `API`,
  `SDK`, `CLI`, `HTTPS`, `JSON`, `QR` (the letters; the word "code" follows the glossary).
- Placeholders (`{amount}`), tags and their attributes, `%SANDBOX_SITE%`-style tokens.
- Symbols: `→`, `↗`, `✓`, `×` (as in `3×`), the `·` separator in titles (`Docs · sub3`: translate "Docs", keep
  ` · sub3`).

### 3. English words that locals prefer in English

Brand, token and protocol names stay English everywhere (above). Crypto jargon (gas, mainnet, testnet, sandbox,
faucet, smart account) follows what native crypto users in each market actually say. Each language's glossary
decides it once; do not mix (never "Testnet" in one message and its translation in another).

### 4. Placeholders, plurals and sentence parts

- Keep every placeholder and tag, add none. Move them wherever the sentence needs them.
- Where a language changes a word by its neighbour (Korean particles, Turkish suffixes, Russian cases), never
  attach a variable ending to a placeholder whose last sound you cannot know. Put a noun after it or use an
  invariant ending; each section says how.
- Give exactly the plural categories your language has (Chinese, Japanese, Korean, Vietnamese, Indonesian: only
  `other`; Turkish: `one`, `other` but the noun stays singular after numbers; Russian: `one`, `few`, `many`,
  `other`; French/Spanish/Portuguese/Italian: `one`, `many`, `other` where the catalog asks, `other` always).

### 5. Numbers, money and dates

The code formats them: `money()`, `number()` and `date()` produce the local form. Translators never type digits
of an amount, a currency sign, a thousands separator or a date that comes from a placeholder, and never add
"USDC", "dollars" or a currency word around a money placeholder unless the English has one.

Only when an amount is part of the message text itself (for example the fee "1% + $0.05" or "$20" in a
sentence), write it exactly as the code would in that language:

| Language | The fee        | $20 once | Minimum price |
| -------- | -------------- | -------- | ------------- |
| zh-*     | 1% + US$0.05   | US$20    | US$0.10       |
| ja       | 1% + $0.05     | $20      | $0.10         |
| ko       | 1% + US$0.05   | US$20    | US$0.10       |
| vi       | 1% + 0,05 US$  | 20 US$   | 0,10 US$      |
| id       | 1% + US$0,05   | US$20    | US$0,10       |
| tr       | %1 + $0,05     | $20      | $0,10         |
| es-MX    | 1% + USD 0.05  | USD 20   | USD 0.10      |
| pt-BR    | 1% + US$ 0,05  | US$ 20   | US$ 0,10      |
| fr       | 1 % + 0,05 $US | 20 $US   | 0,10 $US      |
| de       | 1 % + 0,05 $   | 20 $     | 0,10 $        |
| ru       | 1 % + 0,05 $   | 20 $     | 0,10 $        |
| it       | 1% + 0,05 USD  | 20 USD   | 0,10 USD      |

Spaces inside these amounts in fr, de, ru, es-MX, pt-BR, vi are non-breaking (U+00A0); the French and Russian
percent space is U+00A0 too. es-MX: never a bare `$` for dollars: in Mexico `$` means pesos.

### 6. The payment and sign-in pages

`/checkout`, `/login`, `/connect` and the wallet chooser are read by ordinary people, often on a phone, often
inside a wallet app, often suspicious. In every language these must stay unambiguous:

- **How much, to whom, from where.** The amount, the merchant (`@acme`), the network.
- **Signing is not paying.** Signing in is a free signature, not a transaction. Use the glossary's distinct words
  for _sign_ (a message), _approve_ (the token allowance), _confirm_ (the payment in the wallet) and _confirmed_
  (by the network); _sign_, _approve_ and _confirm_ never share a word.
- **"Nothing was charged"** is said plainly with the language's standard payment phrase (each glossary gives it).
- **What cannot be undone.** An upgrade forfeits the old tier's remaining time with no refund: say "lost" and "no
  refund" as bluntly as the English.
- **Test money is not real money.** Sandbox and testnet text must never be readable as real payments.
- **Exact amount.** "Approve the exact amount" must say "exactly this amount" (wary users fear unlimited
  approvals).
- Buttons are short. The checkout layout is frozen: if a context note gives a limit, shorten the wording, never
  abbreviate into something unnatural.

### 7. Respect

- Languages are named as in `NATIVE_NAME` (locales.ts) and never shown with flags: a language is not a country.
- Name no country or territory unless the English does. If one must be named, use the name its own people use in
  that language, and never a form that takes a side: no "中国台湾", "中國香港", "Republic of China", "Formosa";
  write "Türkiye" (not "Turkey") in English and "Türkiye" in Turkish.
- Gender: rephrase so no gendered person noun is needed. When one is unavoidable, use the plain form native
  product copy uses; never `*`, `:`, `_`, `@`, `x`, `(a)` or the French middle dot.
- Never condescend ("simply", "just", "don't worry"), and never use a casual register toward someone paying.

### 8. Typography for everyone

- Ellipsis is one character, `…` (U+2026), never three dots.
- Apostrophes are `’` (U+2019) where the language uses them (fr, it, tr suffixes).
- Sentence case for buttons, headings, labels and menu items in all Latin-script languages (German still
  capitalizes nouns). Never Title Case, never ALL CAPS: small headings (`eyebrow`) are made uppercase by CSS,
  which handles Turkish İ and German ß correctly because the page has `lang`.
- Quotes follow each language's section.

### 9. The translated guide (`human.<locale>.md`)

- Same headings, same number and order (the tests check). Translate the heading text.
- Code blocks stay exactly as they are, comments included: they quote real files the reader opens next.
- Inline code, URLs, `%SANDBOX_SITE%` tokens, JSON keys and values, and command lines stay unchanged. Link text is
  translated; link targets are not.
- The quoted sentence for the coding agent is the same sentence as `home.json`'s prompt in that language (product
  key and URL unchanged), so it matches what the reader copies from the home page.
- Bold and tables stay where they are; a table cell may be reworded freely.

### 10. Before you hand in a language

Read every payment and sign-in message aloud as a stranger about to pay. Then check: one term per concept (the
glossary), no placeholder with a variable ending attached, every amount formatted by the code, no added
reassurance or hype, no exclamation mark, punctuation per your section, every button within its limit.

---

## zh-CN · 简体中文（中国大陆）

### Register and address

**您**, used as rarely as possible. Mainland payment and cloud platforms (支付宝, 阿里云, 腾讯云, Stripe) address
payers and developers with 您; on a money page it reads as respect, and dropping the pronoun wherever the subject
is clear keeps it from sounding stiff. Same on every page. Instructions are plain imperatives without 请 in the
guide and dashboard; on payer pages one 请 is allowed where the person must act in their wallet.

### Tone

Mainland product copy is short, concrete and verb-first: 连接钱包, 支付成功, 在钱包中确认. What makes text sound
translated:

- Pronoun on every line: "您的钱包", "您可以"… Chinese drops the subject: 连接钱包后即可支付.
- Padding verbs and nouns: 进行支付 → 支付; 进行验证 → 验证; 做出选择 → 选择; 一个/一种 before every noun.
- English connectors: 通过, 基于, 对于……来说, 当……的时候, 使得, 以便, 允许您. Rephrase.
- 被 passives: 被扣款 → 已扣款 / 扣款.
- "的" chains (三个以上的 in one phrase). Split the phrase.
- Colon after colon. Use ，and 。, keep ： only before a list or a value.

Examples:

- Not: 您可以通过签名一条消息的方式来进行登录，这不会产生任何费用。
- Write: 只需签名一条消息，不发起交易，不产生费用。

### Typography

- Full-width punctuation in Chinese text: ，。、；：？（）. Quotes “ ” (nested ‘ ’). No 「」.
- A half-width space between Chinese and Latin letters or digits (使用 USDC 支付, 12 个月, 1% + US$0.05), and around
  placeholders that render Latin or digits (有效期至 {date}). No space next to full-width punctuation.
- Digits are half-width. Parentheses are full-width in Chinese sentences, half-width inside code.
- Progress states end in one `…` (正在切换网络…). No 。 at the end of buttons, labels or headings.
- Per month: `{price}/月`. Dates and money come from the code (2026年11月22日, US$5.00).

### Glossary

| English                                | zh-CN                 | Notes                                                  |
| -------------------------------------- | --------------------- | ------------------------------------------------------ |
| sign in (verb, button)                 | 登录                  | Never 登陆 (a common typo). 用钱包登录                 |
| sign-in (noun)                         | 登录                  | 钱包登录                                               |
| wallet                                 | 钱包                  | "crypto wallet": 加密钱包                              |
| connect a wallet                       | 连接钱包              |                                                        |
| browser wallet                         | 浏览器钱包            | The extension kind: 浏览器插件钱包 only if needed      |
| phone wallet                           | 手机钱包              |                                                        |
| pair your phone                        | 连接手机              | Scanning: 用手机扫码. Not 配对 (sounds like Bluetooth) |
| wallet app's browser                   | 钱包 App 内的浏览器   |                                                        |
| merchant                               | 商户                  |                                                        |
| handle (@acme)                         | 商户 ID               | Label: ID. Never 账号 (sub3 has no accounts) or 句柄   |
| product                                | 产品                  | The app, `acme/app`                                    |
| item                                   | 商品                  | On sale 在售; no longer on sale 已下架; disabled 停售  |
| membership                             | 会员                  | 会员有效期至 {date}                                    |
| tier                                   | 会员套餐              | level: 等级                                            |
| lifetime (purchase)                    | 永久（一次购买）      | "yours for good": 永久拥有                             |
| credit pack / credits                  | 积分包 / 积分         |                                                        |
| checkout (page)                        | 收银台                | A checkout button in the guide: 付款按钮               |
| pay                                    | 支付                  | Button: 支付 {amount}                                  |
| payment                                | 付款                  | Success: 支付成功                                      |
| payer                                  | 付款人                |                                                        |
| customer                               | 客户                  |                                                        |
| payout address                         | 收款地址              |                                                        |
| fee / sub3 fee                         | 手续费 / sub3 手续费  |                                                        |
| network fee                            | 网络费                |                                                        |
| gas                                    | Gas 费                | "No gas": 无需 Gas 费                                  |
| balance                                | 余额                  |                                                        |
| renewal / renew                        | 续费                  |                                                        |
| upgrade                                | 升级                  |                                                        |
| refund                                 | 退款                  |                                                        |
| order                                  | 订单                  |                                                        |
| receipt (on-chain pack payment)        | 付款凭证              |                                                        |
| transaction                            | 交易                  | On chain: 链上交易                                     |
| network                                | 网络                  |                                                        |
| mainnet / testnet                      | 主网 / 测试网         | Header switch: 主网 · 沙箱                             |
| sandbox                                | 沙箱                  | 沙箱环境 on first mention                              |
| production / go live                   | 正式环境 / 上线       |                                                        |
| switch network                         | 切换网络              |                                                        |
| approve (allowance)                    | 授权                  | 授权本次支付的准确金额                                 |
| confirm in your wallet                 | 在钱包中确认          |                                                        |
| confirmed (by the network)             | 网络确认              |                                                        |
| sign (a message) / signature           | 签名                  |                                                        |
| address                                | 地址                  | Wallet address: 钱包地址                               |
| verified domain                        | 已验证域名            | Domain verification: 域名验证                          |
| dashboard                              | 控制台                |                                                        |
| docs / guide                           | 文档 / 接入指南       |                                                        |
| specification                          | 技术规范              | Nav: 规范                                              |
| statistics                             | 统计                  |                                                        |
| smart account                          | 智能账户              |                                                        |
| cross-chain / pay from another network | 跨链 / 从其他网络支付 |                                                        |
| test USDC / faucet                     | 测试 USDC / 水龙头    |                                                        |
| key (product key, item key)            | 标识                  |                                                        |
| QR code / passkey                      | 二维码 / 通行密钥     |                                                        |
| coding agent / agent                   | AI 编程助手 / 智能体  |                                                        |
| pop-up                                 | 弹窗                  |                                                        |
| Nothing was charged.                   | 未扣款。              |                                                        |
| Cancel / Back to {site}                | 取消 / 返回 {site}    |                                                        |

### Avoid

信息 is right here (not 訊息); 帐户 → 账户; 虚拟货币 and 数字货币 (the second evokes 数字人民币); 币圈, 炒币, 投资,
收益; 亲 and other e-commerce chumminess; 点击这里; 尊敬的用户; 安全支付; 平台 as a label for sub3.

---

## zh-TW · 繁體中文（台灣）

### Register and address

**您**, sparingly. Taiwanese payment apps and banks (LINE Pay, 街口支付, banks' apps) address customers with 您;
on a payment page anything less reads as careless. Same on every page; drop the pronoun wherever possible.

### Tone

Taiwanese copy is polite and clear, a little warmer than mainland copy, never bureaucratic. Use Taiwanese
vocabulary throughout; mainland terms are the strongest translation smell in Taiwan: 網路 not 网络/網絡, 軟體 not
軟件, 使用者 not 用戶, 資訊/訊息 not 信息, 預設 not 默認, 程式碼
not 代碼, 品質 not 質量, 影片 not 視頻, 登入 not 登錄, 串接 (integrate) not 接入/對接, 網域 not 域名.

Same pitfalls as Chinese generally: padding 進行, 通過, 基於, 被, chains of 的, one pronoun per line.

- Not: 您可以透過簽署一則訊息的方式來進行登入。
- Write: 簽署一則訊息即可登入，不會發起交易，也不收任何費用。

### Typography

- Full-width punctuation: ，。、；：？！（）. Quotes 「 」 (nested 『 』). Never “ ”.
- Half-width space between Chinese and Latin letters, digits and Latin-rendering placeholders (使用 USDC 付款,
  12 個月). No space next to full-width punctuation.
- Progress states end in `…`. No 。 on buttons, labels, headings.
- Per month: `{price}/月`.

### Glossary

| English                       | zh-TW                 | Notes                                    |
| ----------------------------- | --------------------- | ---------------------------------------- |
| sign in / sign-in             | 登入                  | 使用錢包登入                             |
| wallet                        | 錢包                  | "crypto wallet": 加密貨幣錢包            |
| connect a wallet              | 連結錢包              | What Taiwanese dapps say                 |
| browser wallet                | 瀏覽器錢包            |                                          |
| phone wallet                  | 手機錢包              |                                          |
| pair your phone               | 連結手機              | Scan: 用手機掃描 QR Code                 |
| wallet app's browser          | 錢包 App 內的瀏覽器   |                                          |
| merchant                      | 商家                  |                                          |
| handle (@acme)                | 商家 ID               | Label: ID                                |
| product                       | 產品                  |                                          |
| item                          | 商品                  | On sale 販售中; no longer on sale 已停售 |
| membership                    | 會員資格              | 會員效期至 {date}                        |
| tier                          | 會員方案              | level: 等級                              |
| lifetime                      | 永久（一次購買）      | "yours for good": 永久擁有               |
| credit pack / credits         | 點數包 / 點數         |                                          |
| checkout (page)               | 結帳頁面              |                                          |
| pay / payment                 | 付款 / 付款           | Button: 付款 {amount}; success: 付款完成 |
| payer / customer              | 付款人 / 顧客         |                                          |
| payout address                | 收款地址              |                                          |
| fee / sub3 fee                | 手續費 / sub3 手續費  |                                          |
| network fee / gas             | 網路手續費 / Gas 費   |                                          |
| balance                       | 餘額                  |                                          |
| renewal / renew               | 續訂                  |                                          |
| upgrade / refund              | 升級 / 退款           |                                          |
| order / receipt               | 訂單 / 收據           |                                          |
| transaction                   | 交易                  |                                          |
| network                       | 網路                  |                                          |
| mainnet / testnet             | 主網 / 測試網         | Header switch: 主網 · 沙盒               |
| sandbox                       | 沙盒                  |                                          |
| production / go live          | 正式環境 / 正式上線   |                                          |
| switch network                | 切換網路              |                                          |
| approve (allowance)           | 授權                  |                                          |
| confirm in your wallet        | 在錢包中確認          |                                          |
| confirmed (by the network)    | 網路確認              |                                          |
| sign (a message) / signature  | 簽署 / 簽名           |                                          |
| address                       | 地址                  |                                          |
| verified domain               | 已驗證網域            |                                          |
| dashboard                     | 管理後台              | Nav: 後台                                |
| docs / guide                  | 文件 / 串接指南       |                                          |
| specification                 | 規格                  |                                          |
| statistics                    | 統計                  |                                          |
| smart account                 | 智慧帳戶              |                                          |
| cross-chain / another network | 跨鏈 / 從其他網路付款 |                                          |
| test USDC / faucet            | 測試用 USDC / 水龍頭  |                                          |
| key                           | 識別碼                |                                          |
| QR code / passkey             | QR Code / 密碼金鑰    |                                          |
| coding agent / agent          | AI 程式助理 / AI 代理 |                                          |
| pop-up                        | 彈出式視窗            |                                          |
| Nothing was charged.          | 未收取任何費用。      |                                          |

### Avoid

All mainland vocabulary above; simplified characters; “ ” quotes; 親愛的用戶; 安全支付; 虛擬貨幣 hype words; 點擊這裡
(write 點選 or 按一下 only when needed, usually just the action).

---

## zh-HK · 繁體中文（香港）

### Register and address

**你**, sparingly. Hong Kong consumer payments (八達通, PayMe, 轉數快) and the Government write 你; 您 reads as
copy imported from Taiwan or the mainland. Written standard Chinese, not written Cantonese (no 嘅、咗、唔、係、啲):
banks, payment apps and official notices in Hong Kong use written Chinese. Same on every page.

### Tone

Hong Kong copy is brisk and businesslike, shorter than Taiwanese copy, comfortable with English product words
(App, QR code in English is common). Use Hong Kong vocabulary: 網絡 (not 網路), 軟件 (not 軟體), 用戶 (not 使用者),
數據 (data), 域名 (not 網域), 整合 (integrate), 計劃 (plan, not 方案), 級別 (level), 支援, 按 (tap/click). A text
written in Taiwanese vocabulary is the most common translation smell here.

- Not: 您可以透過簽署訊息來登入。
- Write: 簽署一則訊息即可登入，不涉及交易，亦不收費。

亦, 即可, 須 are natural in Hong Kong written copy; use them where they shorten.

### Typography

- Full-width punctuation: ，。、；：？（）. Quotes 「 」 (nested 『 』).
- Half-width space between Chinese and Latin letters, digits and Latin-rendering placeholders (以 USDC 付款, 12
  個月). No space next to full-width punctuation.
- Progress states end in `…`. No 。 on buttons, labels, headings.
- Per month: `每月 {price}` in prose, `{price}/月` in compact labels.

### Glossary

| English                       | zh-HK                 | Notes                                    |
| ----------------------------- | --------------------- | ---------------------------------------- |
| sign in / sign-in             | 登入                  | 用錢包登入                               |
| wallet                        | 錢包                  | "crypto wallet": 加密貨幣錢包            |
| connect a wallet              | 連接錢包              | 連結 is for hyperlinks in Hong Kong      |
| browser wallet                | 瀏覽器錢包            |                                          |
| phone wallet                  | 手機錢包              |                                          |
| pair your phone               | 連接手機              | Scan: 用手機掃描二維碼                   |
| wallet app's browser          | 錢包 App 內置瀏覽器   |                                          |
| merchant                      | 商戶                  |                                          |
| handle (@acme)                | 商戶 ID               | Label: ID                                |
| product / item                | 產品 / 商品           | No longer on sale: 已停售                |
| membership                    | 會籍                  | 會籍有效至 {date}                        |
| tier                          | 會員計劃              | level: 級別                              |
| lifetime                      | 永久（一次購買）      | "yours for good": 永久擁有               |
| credit pack / credits         | 點數包 / 點數         |                                          |
| checkout (page)               | 付款頁面              |                                          |
| pay / payment                 | 付款 / 付款           | Button: 付款 {amount}; success: 付款完成 |
| payer / customer              | 付款人 / 客戶         |                                          |
| payout address                | 收款地址              |                                          |
| fee / sub3 fee                | 手續費 / sub3 手續費  |                                          |
| network fee / gas             | 網絡費用 / Gas 費     |                                          |
| balance                       | 餘額                  |                                          |
| renewal / renew               | 續期                  |                                          |
| upgrade / refund              | 升級 / 退款           |                                          |
| order / receipt               | 訂單 / 收據           |                                          |
| transaction                   | 交易                  |                                          |
| network                       | 網絡                  |                                          |
| mainnet / testnet             | 主網 / 測試網         | Header switch: 主網 · 沙盒               |
| sandbox                       | 沙盒                  |                                          |
| production / go live          | 正式環境 / 正式推出   |                                          |
| switch network                | 切換網絡              |                                          |
| approve (allowance)           | 授權                  |                                          |
| confirm in your wallet        | 在錢包中確認          |                                          |
| confirmed (by the network)    | 網絡確認              |                                          |
| sign (a message) / signature  | 簽署 / 簽名           |                                          |
| address                       | 地址                  |                                          |
| verified domain               | 已驗證域名            |                                          |
| dashboard                     | 控制台                |                                          |
| docs / guide                  | 文件 / 整合指南       |                                          |
| specification                 | 規範                  |                                          |
| statistics                    | 統計                  |                                          |
| smart account                 | 智能帳戶              | 帳戶, not 戶口 (that is a bank account)  |
| cross-chain / another network | 跨鏈 / 從其他網絡付款 |                                          |
| test USDC / faucet            | 測試用 USDC / 水龍頭  |                                          |
| key                           | 標識                  |                                          |
| QR code / passkey             | 二維碼 / 通行密鑰     |                                          |
| coding agent / agent          | AI 編程助手 / AI 代理 |                                          |
| pop-up                        | 彈出視窗              |                                          |
| Nothing was charged.          | 未有扣款。            |                                          |

### Avoid

您; Cantonese colloquial characters; Taiwanese vocabulary (網路, 軟體, 方案, 串接, 網域, 密碼金鑰); simplified
characters; “ ” quotes; 閣下 (too formal for a web page); 中國香港 or any political qualifier.

---

## ja · 日本語

### Register and address

**です・ます調, no pronoun.** Never あなた (it sounds distant or even rude in product copy); the subject is
understood. Polite (丁寧語) but not honorific: Japanese payment and developer products (PayPay, Stripe, freee,
GitHub) write です・ます with light 美化語 (お支払い) and avoid heavy 敬語. Same on every page. Buttons, labels and
headings are noun or dictionary-form phrases (体言止め), not です・ます.

### Tone

Calm, exact, slightly formal. What makes Japanese sound translated:

- あなた / あなたの anywhere.
- 〜することができます → 〜できます; 〜を行う → the verb itself; 〜において, 〜に関して → で, について.
- Every short label ending in です; buttons in です・ます (「支払います」).
- Katakana overload where a common kanji word exists (ペイメント → 支払い, オーダー → 注文, レシート is fine for
  receipts only in shops; here 支払い記録).
- English order "X, then Y" left as is; Japanese usually puts the condition first.
- Over-polite forms: させていただきます, 〜になります (for "is"), 〜でございます, くださいませ.
- 「こちら」 repeated, 「それ」 for "it".
- Literal "Get started" → 「始めましょう」 (childish). Use 「はじめる」.

Examples:

- Not: あなたはメッセージに署名することでログインすることができます。
- Write: メッセージに署名するだけでログインできます。取引は発生せず、費用もかかりません。

Payer pages: 「お支払い」, 「〜してください」 is fine and expected; errors end with 「もう一度お試しください。」.
Guide and dashboard: 「支払い」, steps as 「〜します」/「〜してください」 without stacking.

### Typography

- Full-width 、。（）「」『』. Avoid ： and ； in sentences; rephrase. No ！ ？ on payment pages.
- No space between Japanese and Latin letters, digits or placeholders (USDCで支払う, 12か月, {date}まで). Keep
  spaces between Latin words (Arc Testnet).
- Months: 「か月」 (12か月). Counters attach: {count}パック, {count}件.
- Long vowels: ユーザー, サーバー, メンバーシップ, but ブラウザ (common web spelling, as Google writes it).
- Per month: 「月額{price}」.
- Progress states end in `…` (ネットワークを切り替えています…).

### Glossary

| English                       | ja                                          | Notes                                                             |
| ----------------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| sign in / sign-in             | ログイン                                    | ウォレットでログイン. Not サインイン: 署名 (sign) must stay apart |
| wallet                        | ウォレット                                  | "crypto wallet": 暗号資産ウォレット (never 仮想通貨)              |
| connect a wallet              | ウォレットを接続                            | Button: ウォレットを接続                                          |
| browser wallet                | ブラウザウォレット                          |                                                                   |
| phone wallet                  | スマホのウォレット                          |                                                                   |
| pair your phone               | スマホと接続                                | Scan: スマホのカメラで読み取る                                    |
| wallet app's browser          | ウォレットアプリ内のブラウザ                |                                                                   |
| merchant                      | 販売者                                      |                                                                   |
| handle (@acme)                | 販売者ID                                    | Label: ID. Not ハンドル名 (means nickname)                        |
| product / item                | プロダクト / 商品                           | No longer on sale: 販売終了                                       |
| membership                    | メンバーシップ                              | {date}まで有効                                                    |
| tier                          | プラン                                      | level: レベル                                                     |
| lifetime                      | 買い切り                                    | "yours for good": 買い切り・期限なし                              |
| credit pack / credits         | クレジットパック / クレジット               | Never クレジット alone where it could mean a card                 |
| checkout (page)               | 決済ページ                                  | Page title: お支払い                                              |
| pay / payment                 | 支払う / お支払い (payer), 支払い (docs)    | Button: {amount}を支払う; success: お支払いが完了しました         |
| payer / customer              | 支払者 / 顧客                               |                                                                   |
| payout address                | 受取アドレス                                |                                                                   |
| fee / sub3 fee                | 手数料 / sub3手数料                         |                                                                   |
| network fee / gas             | ネットワーク手数料 / ガス代                 | "No gas": ガス代は不要                                            |
| balance                       | 残高                                        |                                                                   |
| renewal / renew               | 更新                                        |                                                                   |
| upgrade / refund              | アップグレード / 返金                       |                                                                   |
| order / receipt               | 注文 / 支払い記録                           |                                                                   |
| transaction                   | トランザクション                            |                                                                   |
| network                       | ネットワーク                                |                                                                   |
| mainnet / testnet             | メインネット / テストネット                 | Header switch: メインネット · サンドボックス                      |
| sandbox                       | サンドボックス                              |                                                                   |
| production / go live          | 本番環境 / 本番公開                         |                                                                   |
| switch network                | ネットワークを切り替え                      |                                                                   |
| approve (allowance)           | 承認                                        | 支払う金額ちょうどを承認                                          |
| confirm in your wallet        | ウォレットで確認                            |                                                                   |
| confirmed (by the network)    | 確定                                        | ネットワークで確定するまでお待ちください                          |
| sign (a message) / signature  | 署名                                        |                                                                   |
| address                       | アドレス                                    |                                                                   |
| verified domain               | 認証済みドメイン                            |                                                                   |
| dashboard                     | ダッシュボード                              |                                                                   |
| docs / guide                  | ドキュメント / 導入ガイド                   |                                                                   |
| specification                 | 仕様                                        |                                                                   |
| statistics                    | 統計                                        |                                                                   |
| smart account                 | スマートアカウント                          |                                                                   |
| cross-chain / another network | クロスチェーン / 別のネットワークから支払う |                                                                   |
| test USDC / faucet            | テスト用USDC / フォーセット                 |                                                                   |
| key                           | キー                                        |                                                                   |
| QR code / passkey             | QRコード / パスキー                         |                                                                   |
| coding agent / agent          | コーディングエージェント / エージェント     |                                                                   |
| pop-up                        | ポップアップ                                |                                                                   |
| Nothing was charged.          | 料金は発生していません。                    |                                                                   |

### Avoid

あなた; 仮想通貨; サインイン; 〜することができます; させていただく; heavy katakana; half-width katakana; ！; full-width
digits or Latin letters (Ｕｓｄｃ, １２).

---

## ko · 한국어

### Register and address

**해요체, no pronoun.** Korea's most trusted payment product, Toss, and KakaoPay write 해요체 for payments, errors
and developer docs alike: polite and warm without the stiffness of 합니다체. Never 당신 or 귀하; the subject is
dropped. Same on every page. Requests to the payer: 〜해 주세요; instructions in the guide: 〜하세요. Buttons: a noun
(로그인, 취소, 확인) or 〜하기 (결제하기, 연결하기).

### Tone

Short sentences, one idea each, concrete verbs. What makes Korean sound translated:

- 당신, 당신의 지갑, 귀하.
- 〜것입니다, 〜하는 것이 가능합니다, 〜을 통해, 〜에 대해, 〜에 있어서.
- Double passives (〜되어지다) and 〜에 의해 agent phrases.
- 합니다체 mixed with 해요체 in one flow.
- English-order modifiers stacked before a noun; split them.

Examples:

- Not: 당신은 메시지에 서명함으로써 로그인하는 것이 가능합니다.
- Write: 메시지에 서명만 하면 로그인돼요. 거래가 생기지 않고 비용도 들지 않아요.
- Success: 결제가 완료됐어요. Error: 다시 시도해 주세요.

### Typography

- Half-width punctuation; standard 띄어쓰기 (해 주세요, 할 수 있어요). Quotes “ ” (‘ ’ nested).
- Particles after Latin words follow the Korean reading: sub3 (서브쓰리), USDC, MetaMask, Arc, Base all end in a
  vowel: sub3는, USDC로, Arc에서, Base로.
- **Never put 이/가, 을/를, 은/는, (으)로, 과/와 directly after a placeholder** (its final sound is unknown). Use
  invariant endings (까지, 에, 에서, 의, 도, 만, 부터) or a noun: `{date}까지`, `{amount} 결제하기`, `{network}
네트워크에서`.
- Counters attach to numbers: 12개월, {count}개.
- Per month: `월 {price}`.
- No period at the end of buttons and labels; full sentences end in a period.

### Glossary

| English                       | ko                                  | Notes                                    |
| ----------------------------- | ----------------------------------- | ---------------------------------------- |
| sign in / sign-in             | 로그인                              | 지갑으로 로그인                          |
| wallet                        | 지갑                                | "crypto wallet": 가상자산 지갑           |
| connect a wallet              | 지갑 연결                           | Button: 지갑 연결하기                    |
| browser wallet                | 브라우저 지갑                       |                                          |
| phone wallet                  | 휴대폰 지갑                         |                                          |
| pair your phone               | 휴대폰 연결                         | Scan: 휴대폰 카메라로 스캔               |
| wallet app's browser          | 지갑 앱의 브라우저                  |                                          |
| merchant                      | 판매자                              |                                          |
| handle (@acme)                | 판매자 ID                           | Label: ID                                |
| product / item                | 제품 / 상품                         | No longer on sale: 판매 종료             |
| membership                    | 멤버십                              | {date}까지 이용 가능                     |
| tier                          | 플랜                                | level: 등급                              |
| lifetime                      | 평생 이용권                         | "yours for good": 한 번 구매로 평생 이용 |
| credit pack / credits         | 크레딧 팩 / 크레딧                  |                                          |
| checkout (page)               | 결제 페이지                         |                                          |
| pay / payment                 | 결제하기 / 결제                     | Button: {amount} 결제하기                |
| payer / customer              | 결제자 / 고객                       |                                          |
| payout address                | 정산 주소                           | Payee line on checkout ("To"): 받는 곳   |
| fee / sub3 fee                | 수수료 / sub3 수수료                |                                          |
| network fee / gas             | 네트워크 수수료 / 가스비            | "No gas": 가스비 없음                    |
| balance                       | 잔액                                |                                          |
| renewal / renew               | 연장                                | 기간 연장                                |
| upgrade / refund              | 업그레이드 / 환불                   |                                          |
| order / receipt               | 주문 / 영수증                       |                                          |
| transaction                   | 트랜잭션                            |                                          |
| network                       | 네트워크                            |                                          |
| mainnet / testnet             | 메인넷 / 테스트넷                   | Header switch: 메인넷 · 샌드박스         |
| sandbox                       | 샌드박스                            |                                          |
| production / go live          | 운영 환경 / 운영 전환               |                                          |
| switch network                | 네트워크 전환                       |                                          |
| approve (allowance)           | 승인                                | 결제할 금액만큼만 승인                   |
| confirm in your wallet        | 지갑에서 확인                       |                                          |
| confirmed (by the network)    | 확정                                | 네트워크에서 확정될 때까지 기다리는 중…  |
| sign (a message) / signature  | 서명                                |                                          |
| address                       | 주소                                |                                          |
| verified domain               | 인증된 도메인                       |                                          |
| dashboard                     | 대시보드                            |                                          |
| docs / guide                  | 문서 / 연동 가이드                  |                                          |
| specification                 | 명세                                |                                          |
| statistics                    | 통계                                |                                          |
| smart account                 | 스마트 계정                         |                                          |
| cross-chain / another network | 크로스체인 / 다른 네트워크에서 결제 |                                          |
| test USDC / faucet            | 테스트 USDC / 파우셋                |                                          |
| key                           | 키                                  |                                          |
| QR code / passkey             | QR 코드 / 패스키                    |                                          |
| coding agent / agent          | 코딩 에이전트 / 에이전트            |                                          |
| pop-up                        | 팝업                                |                                          |
| Nothing was charged.          | 결제된 금액은 없어요.               |                                          |

### Avoid

당신, 귀하; 합니다체 and 하십시오체; 암호화폐 hype words (코인 대박…); particles glued to placeholders; ~되어지다;
"고객님" on every line (once, if at all).

---

## vi · Tiếng Việt

### Register and address

**bạn**, used only when needed. MoMo, ZaloPay and Google's Vietnamese products address users as bạn; it is
polite and neutral for developers and payers alike. Never Quý khách (bank-counter formality), never mình (too
casual), never các bạn in the guide. Same on every page. Instructions are imperatives without a subject: Kết nối
ví để tiếp tục.

### Tone

Clear, direct, everyday words. What makes Vietnamese sound translated:

- bạn in every clause; drop it when the action is obvious.
- Passive calques with được/bởi: "được thanh toán bởi bạn" → "bạn thanh toán".
- English noun stacks kept in English order; Vietnamese puts the head noun first (phí mạng, địa chỉ nhận tiền).
- Overusing "việc" and "sự" to nominalize verbs.
- Vui lòng at the start of every instruction; keep it for errors, once (Vui lòng thử lại).

Examples:

- Not: Việc đăng nhập được thực hiện bởi việc ký một tin nhắn.
- Write: Chỉ cần ký một tin nhắn để đăng nhập. Không tạo giao dịch, không mất phí.

### Typography

- Half-width punctuation, space after, never before. Quotes “ ”.
- Full, correct diacritics, Unicode NFC. Never drop tone marks in any string, including short labels.
- Sentence case; never capitalize every word.
- Numbers and money come from the code (1.234,50 US$; 22 thg 11, 2026). Per month: `{price}/tháng`. Until:
  `đến {date}`.

### Glossary

| English                       | vi                                      | Notes                                                       |
| ----------------------------- | --------------------------------------- | ----------------------------------------------------------- |
| sign in / sign-in             | Đăng nhập / đăng nhập                   | Đăng nhập bằng ví                                           |
| wallet                        | ví                                      | "crypto wallet": ví crypto                                  |
| connect a wallet              | kết nối ví                              |                                                             |
| browser wallet                | ví trên trình duyệt                     |                                                             |
| phone wallet                  | ví trên điện thoại                      |                                                             |
| pair your phone               | kết nối điện thoại                      | Scan: quét mã QR bằng điện thoại                            |
| wallet app's browser          | trình duyệt trong ứng dụng ví           |                                                             |
| merchant                      | người bán                               |                                                             |
| handle (@acme)                | ID người bán                            | Label: ID                                                   |
| product / item                | sản phẩm / gói                          | No longer on sale: ngừng bán                                |
| membership                    | thành viên                              | Thành viên đến {date}                                       |
| tier                          | gói thành viên                          | level: cấp                                                  |
| lifetime                      | trọn đời                                | gói trọn đời; "yours for good": dùng trọn đời               |
| credit pack / credits         | gói credit / credit                     | "credit" does not take an s                                 |
| checkout (page)               | trang thanh toán                        |                                                             |
| pay / payment                 | thanh toán / khoản thanh toán           | Button: Thanh toán {amount}; success: Thanh toán thành công |
| payer / customer              | người thanh toán / khách hàng           |                                                             |
| payout address                | địa chỉ nhận tiền                       |                                                             |
| fee / sub3 fee                | phí / phí sub3                          |                                                             |
| network fee / gas             | phí mạng / phí gas                      |                                                             |
| balance                       | số dư                                   |                                                             |
| renewal / renew               | gia hạn                                 |                                                             |
| upgrade / refund              | nâng cấp / hoàn tiền                    |                                                             |
| order / receipt               | đơn hàng / biên nhận                    |                                                             |
| transaction                   | giao dịch                               |                                                             |
| network                       | mạng                                    |                                                             |
| mainnet / testnet             | mainnet / testnet                       | Header switch: Mainnet · Sandbox                            |
| sandbox                       | sandbox                                 | môi trường sandbox on first mention                         |
| production / go live          | môi trường chính thức / chạy chính thức |                                                             |
| switch network                | chuyển mạng                             |                                                             |
| approve (allowance)           | phê duyệt                               | phê duyệt đúng số tiền cần trả                              |
| confirm in your wallet        | xác nhận trong ví                       |                                                             |
| confirmed (by the network)    | mạng xác nhận                           |                                                             |
| sign (a message) / signature  | ký / chữ ký                             |                                                             |
| address                       | địa chỉ                                 | địa chỉ ví                                                  |
| verified domain               | tên miền đã xác minh                    |                                                             |
| dashboard                     | bảng điều khiển                         |                                                             |
| docs / guide                  | tài liệu / hướng dẫn tích hợp           |                                                             |
| specification                 | đặc tả                                  |                                                             |
| statistics                    | thống kê                                |                                                             |
| smart account                 | tài khoản thông minh                    | add "(smart account)" on first mention in the guide         |
| cross-chain / another network | cross-chain / thanh toán từ mạng khác   |                                                             |
| test USDC / faucet            | USDC thử nghiệm / faucet                |                                                             |
| key                           | khóa                                    | in the guide; usually just the code (`acme/app`)            |
| QR code / passkey             | mã QR / khóa truy cập                   |                                                             |
| coding agent / agent          | AI lập trình / agent                    |                                                             |
| pop-up                        | cửa sổ bật lên                          |                                                             |
| Nothing was charged.          | Bạn chưa bị trừ tiền.                   |                                                             |

### Avoid

Quý khách, mình, các bạn; missing diacritics; được/bởi passives; Sino-Vietnamese formalities where a plain word
exists; "click vào đây".

---

## id · Bahasa Indonesia

### Register and address

**Anda**, always capitalized. Indonesian payment infrastructure (Xendit, Midtrans) and banks address both
developers and payers with Anda; kamu, used by consumer apps, reads as too familiar from an unknown payment page.
Same on every page. Instructions use the base imperative (Hubungkan dompet), not -lah forms.

### Tone

Standard, friendly, not stiff. Indonesian passive (di-) is natural: keep it where a native would use it. What
makes Indonesian sound translated:

- Anda in every clause, and possessive -Anda stacked (dompet Anda, saldo Anda, alamat Anda) on one screen.
- Silakan and Mohon at the start of everything; use them once, for errors.
- Malaysian forms (akaun, kata laluan, bayaran as a noun for "payment" everywhere, pautan).
- English loans where common Indonesian exists in UI (unduh, pengaturan, masuk). Crypto jargon stays as the
  glossary says.
- "Yang mana" for "which", "dimana" as a relative pronoun (write "tempat" or restructure).

Examples:

- Not: Anda dapat melakukan login dengan cara menandatangani sebuah pesan.
- Write: Cukup tanda tangani pesan untuk masuk. Tanpa transaksi, tanpa biaya.

### Typography

- Half-width punctuation; quotes “ ”. Sentence case.
- Money and dates from the code (US$1.234,50; 22 Nov 2026). Per month: `{price}/bulan`. Until: `hingga {date}`.

### Glossary

| English                       | id                                         | Notes                                                |
| ----------------------------- | ------------------------------------------ | ---------------------------------------------------- |
| sign in / sign-in             | Masuk / masuk                              | Masuk dengan dompet                                  |
| wallet                        | dompet                                     | "crypto wallet": dompet kripto                       |
| connect a wallet              | hubungkan dompet                           |                                                      |
| browser wallet                | dompet di browser                          |                                                      |
| phone wallet                  | dompet di ponsel                           | ponsel, not HP                                       |
| pair your phone               | hubungkan ponsel                           | Scan: pindai kode QR dengan ponsel                   |
| wallet app's browser          | browser di aplikasi dompet                 |                                                      |
| merchant                      | merchant                                   | What QRIS and GoPay call it                          |
| handle (@acme)                | ID merchant                                | Label: ID                                            |
| product / item                | produk / item                              | No longer on sale: tidak dijual lagi                 |
| membership                    | langganan                                  | Aktif hingga {date}                                  |
| tier                          | paket langganan                            | level: level                                         |
| lifetime                      | seumur hidup                               | "yours for good": milik Anda selamanya               |
| credit pack / credits         | paket kredit / kredit                      |                                                      |
| checkout (page)               | halaman pembayaran                         |                                                      |
| pay / payment                 | bayar / pembayaran                         | Button: Bayar {amount}; success: Pembayaran berhasil |
| payer / customer              | pembayar / pelanggan                       |                                                      |
| payout address                | alamat penerimaan                          |                                                      |
| fee / sub3 fee                | biaya / biaya sub3                         |                                                      |
| network fee / gas             | biaya jaringan / biaya gas                 |                                                      |
| balance                       | saldo                                      |                                                      |
| renewal / renew               | perpanjangan / perpanjang                  |                                                      |
| upgrade / refund              | upgrade / pengembalian dana                |                                                      |
| order / receipt               | pesanan / bukti pembayaran                 |                                                      |
| transaction                   | transaksi                                  |                                                      |
| network                       | jaringan                                   |                                                      |
| mainnet / testnet             | mainnet / testnet                          | Header switch: Mainnet · Sandbox                     |
| sandbox                       | sandbox                                    |                                                      |
| production / go live          | produksi / go live                         | "beralih ke produksi" in sentences                   |
| switch network                | ganti jaringan                             |                                                      |
| approve (allowance)           | setujui                                    | setujui jumlah yang persis sama                      |
| confirm in your wallet        | konfirmasi di dompet                       |                                                      |
| confirmed (by the network)    | dikonfirmasi jaringan                      |                                                      |
| sign (a message) / signature  | tanda tangani / tanda tangan               |                                                      |
| address                       | alamat                                     |                                                      |
| verified domain               | domain terverifikasi                       |                                                      |
| dashboard                     | dasbor                                     |                                                      |
| docs / guide                  | dokumentasi / panduan integrasi            |                                                      |
| specification                 | spesifikasi                                |                                                      |
| statistics                    | statistik                                  |                                                      |
| smart account                 | smart account                              |                                                      |
| cross-chain / another network | lintas jaringan / bayar dari jaringan lain |                                                      |
| test USDC / faucet            | USDC uji coba / faucet                     |                                                      |
| key                           | kunci                                      |                                                      |
| QR code / passkey             | kode QR / kunci sandi                      |                                                      |
| coding agent / agent          | agen coding / agen                         |                                                      |
| pop-up                        | pop-up                                     |                                                      |
| Nothing was charged.          | Tidak ada biaya yang ditagih.              |                                                      |

### Avoid

kamu, lo/gue; lowercase anda; Malaysian vocabulary; "melakukan" padding (melakukan pembayaran → membayar);
Silakan/Mohon on every line.

---

## tr · Türkçe

### Register and address

**siz**, carried by the verb endings, with the pronoun itself almost never written. Turkish banks, iyzico and the
large exchanges address payers and developers formally; sen from an unknown payment page reads as disrespectful.
Sentences end in the polite imperative (Cüzdanınızı bağlayın, Tekrar deneyin). Buttons use the short verb stem,
as all Turkish UI does (Öde, Bağla, Giriş yap, İptal): that is the button convention, not a switch to sen.

### Tone

Natural Turkish order (verb last), short sentences, plain words. What makes Turkish sound translated:

- "Sizin" written out, and possessive suffixes on every noun of a screen.
- Lütfen everywhere; keep it out of buttons and use it at most in an error.
- "tarafından" passives copied from English ("sub3 tarafından tutulmaz" → "sub3 para tutmaz").
- "-mektedir" chains in UI; use them only in the guide's longer explanations, sparingly.
- Ottoman-sounding or forced pure-Turkish neologisms; use the words Turkish product teams use.

Examples:

- Not: Bir mesajı imzalayarak giriş yapabilirsiniz, bu sizin için hiçbir maliyet oluşturmaz.
- Write: Giriş için yalnızca bir mesaj imzalarsınız. İşlem yapılmaz, ücret alınmaz.

### Typography

- Half-width punctuation; quotes “ ”. Sentence case for buttons and headings ("Giriş yap", "Ödemeyi onayla").
- Percent comes first: %1. Money and dates from the code ($1.234,50; 22 Kas 2026).
- Suffixes on names, abbreviations and numbers take an apostrophe (U+2019) and follow how the word is read:
  sub3'ün, sub3'e, sub3'te (read "üç"); USDC'nin, USDC'ye; Arc'ın, Arc'a, Arc'ta; Base'in, Base'e, Base'de;
  MetaMask'in, MetaMask'e, MetaMask'te.
- **Never attach a suffix to a placeholder.** Put a noun after it: `{network} ağında`, `{date} tarihine kadar`,
  `{amount} tutarında`, `{site} sitesine dön`.
- Uppercase i is İ: never type ALL CAPS yourself.
- Nouns stay singular after numbers: 12 ay, 3 paket.

### Glossary

| English                       | tr                                    | Notes                                                                      |
| ----------------------------- | ------------------------------------- | -------------------------------------------------------------------------- |
| sign in / sign-in             | Giriş yap / giriş                     | Cüzdanla giriş yap                                                         |
| wallet                        | cüzdan                                | "crypto wallet": kripto cüzdan                                             |
| connect a wallet              | cüzdan bağla                          | Sentence: Cüzdanınızı bağlayın                                             |
| browser wallet                | tarayıcı cüzdanı                      |                                                                            |
| phone wallet                  | telefon cüzdanı                       |                                                                            |
| pair your phone               | telefonu eşleştir                     | Scan: QR kodu telefonunuzla okutun                                         |
| wallet app's browser          | cüzdan uygulamasının tarayıcısı       |                                                                            |
| merchant                      | satıcı                                |                                                                            |
| handle (@acme)                | kullanıcı adı                         |                                                                            |
| product / item                | ürün / paket                          | No longer on sale: satıştan kaldırıldı                                     |
| membership                    | üyelik                                | {date} tarihine kadar geçerli                                              |
| tier                          | üyelik planı                          | level: seviye                                                              |
| lifetime                      | ömür boyu                             | "yours for good": bir kez ödeyin, süresiz kullanın                         |
| credit pack / credits         | kredi paketi / kredi                  | Always with a number or the product context, never alone on the pay button |
| checkout (page)               | ödeme sayfası                         |                                                                            |
| pay / payment                 | öde / ödeme                           | Button: {amount} öde; success: Ödeme tamamlandı                            |
| payer / customer              | ödeyen / müşteri                      |                                                                            |
| payout address                | tahsilat adresi                       |                                                                            |
| fee / sub3 fee                | komisyon / sub3 komisyonu             |                                                                            |
| network fee / gas             | ağ ücreti / gas ücreti                |                                                                            |
| balance                       | bakiye                                |                                                                            |
| renewal / renew               | süre uzatma / süreyi uzat             |                                                                            |
| upgrade / refund              | yükseltme / iade                      |                                                                            |
| order / receipt               | sipariş / makbuz                      |                                                                            |
| transaction                   | işlem                                 |                                                                            |
| network                       | ağ                                    |                                                                            |
| mainnet / testnet             | ana ağ / test ağı                     | Header switch: Ana ağ · Sandbox                                            |
| sandbox                       | sandbox                               | test ortamı on first mention                                               |
| production / go live          | canlı ortam / canlıya geçin           |                                                                            |
| switch network                | ağı değiştir                          |                                                                            |
| approve (allowance)           | harcama izni ver                      | Step label: İzin                                                           |
| confirm in your wallet        | cüzdanınızda onaylayın                | Step label: Ödeme                                                          |
| confirmed (by the network)    | ağ onayı                              | Step label: Onay                                                           |
| sign (a message) / signature  | imzala / imza                         |                                                                            |
| address                       | adres                                 |                                                                            |
| verified domain               | doğrulanmış alan adı                  |                                                                            |
| dashboard                     | panel                                 |                                                                            |
| docs / guide                  | dokümantasyon / entegrasyon rehberi   | Nav: Dokümanlar                                                            |
| specification                 | spesifikasyon                         |                                                                            |
| statistics                    | istatistikler                         |                                                                            |
| smart account                 | akıllı hesap                          |                                                                            |
| cross-chain / another network | zincirler arası / başka bir ağdan öde |                                                                            |
| test USDC / faucet            | test USDC'si / faucet                 |                                                                            |
| key                           | anahtar                               |                                                                            |
| QR code / passkey             | QR kod / geçiş anahtarı               |                                                                            |
| coding agent / agent          | kodlama ajanı / ajan                  |                                                                            |
| pop-up                        | açılır pencere                        |                                                                            |
| Nothing was charged.          | Herhangi bir ücret alınmadı.          |                                                                            |

### Avoid

sen; Lütfen in buttons; suffixes on placeholders; "Turkey" in any language (Türkiye); English word order; dotless
ı/I mix-ups in typed text.

---

## es-MX · Español (México)

### Register and address

**tú**. Mercado Pago, Nu México, Clip and Apple in Mexico address customers with tú; usted on a web product reads
as a government office. Same on every page. Buttons are infinitives (Pagar, Iniciar sesión, Conectar billetera);
instructions are tú imperatives (Conecta tu billetera, Inténtalo de nuevo).

### Tone

Direct, warm, Mexican and neutral Latin American usage. What makes Spanish sound translated:

- Spain usage: vosotros, os, ordenador, móvil, vale, coger, "hacer clic en el ratón". In Mexico: computadora,
  celular.
- Argentine or Rioplatense voseo.
- Calques: remover (quitar, eliminar), salvar (guardar), aplicar (for "apply to"), "en orden de", "basado en",
  "es por eso que" at every turn, gerund of posteriority ("se envió el pago, llegando…").
- Possessive overload: "tu billetera, tu saldo, tu dirección" on one line; Spanish often uses the article.
- "Por favor" on buttons or instructions. Mexican colloquialisms on payment pages (checar, ahorita).

Examples:

- Not: Por favor, firma un mensaje para poder iniciar tu sesión. Esto no te costará nada.
- Write: Solo firmas un mensaje: no hay transacción ni costo.

### Typography

- ¿…? and ¡…! with opening marks (no exclamations on payment pages anyway). Quotes “ ”.
- Sentence case; months and days lowercase.
- Never a bare `$` for dollars (it means pesos): the code writes USD 5.00; write amounts in text the same way.
- Per month: `{price} al mes`; compact label `{price}/mes`. Until: `hasta el {date}`.

### Glossary

| English                       | es-MX                               | Notes                                            |
| ----------------------------- | ----------------------------------- | ------------------------------------------------ |
| sign in / sign-in             | Iniciar sesión / inicio de sesión   | Inicia sesión con tu billetera                   |
| wallet                        | billetera                           | "crypto wallet": billetera cripto                |
| connect a wallet              | conectar billetera                  |                                                  |
| browser wallet                | billetera del navegador             |                                                  |
| phone wallet                  | billetera del celular               |                                                  |
| pair your phone               | vincular tu celular                 | Scan: escanea el código QR con tu celular        |
| wallet app's browser          | navegador de la app de tu billetera |                                                  |
| merchant                      | comercio                            |                                                  |
| handle (@acme)                | identificador                       |                                                  |
| product / item                | producto / artículo                 | No longer on sale: ya no está a la venta         |
| membership                    | membresía                           | Activa hasta el {date}                           |
| tier                          | plan                                | level: nivel                                     |
| lifetime                      | de por vida                         | "yours for good": pago único, para siempre       |
| credit pack / credits         | paquete de créditos / créditos      |                                                  |
| checkout (page)               | página de pago                      |                                                  |
| pay / payment                 | pagar / pago                        | Button: Pagar {amount}; success: Pago completado |
| payer / customer              | quien paga / cliente                |                                                  |
| payout address                | dirección de cobro                  |                                                  |
| fee / sub3 fee                | comisión / comisión de sub3         |                                                  |
| network fee / gas             | tarifa de red / gas                 | "No gas": sin gas                                |
| balance                       | saldo                               |                                                  |
| renewal / renew               | renovación / renovar                |                                                  |
| upgrade                       | subir de plan / mejora de plan      |                                                  |
| refund                        | reembolso                           |                                                  |
| order / receipt               | pedido / comprobante                |                                                  |
| transaction                   | transacción                         |                                                  |
| network                       | red                                 |                                                  |
| mainnet / testnet             | mainnet / testnet                   | Header switch: Mainnet · Sandbox                 |
| sandbox                       | sandbox                             | entorno de pruebas on first mention              |
| production / go live          | producción / pasar a producción     |                                                  |
| switch network                | cambiar de red                      |                                                  |
| approve (allowance)           | aprobar                             | aprueba el monto exacto                          |
| confirm in your wallet        | confirmar en tu billetera           |                                                  |
| confirmed (by the network)    | confirmación de la red              |                                                  |
| sign (a message) / signature  | firmar / firma                      |                                                  |
| address                       | dirección                           |                                                  |
| verified domain               | dominio verificado                  |                                                  |
| dashboard                     | panel                               |                                                  |
| docs / guide                  | documentación / guía                | Nav: Docs                                        |
| specification                 | especificación                      |                                                  |
| statistics                    | estadísticas                        |                                                  |
| smart account                 | cuenta inteligente                  |                                                  |
| cross-chain / another network | cross-chain / pagar desde otra red  |                                                  |
| test USDC / faucet            | USDC de prueba / faucet             |                                                  |
| key                           | clave                               |                                                  |
| QR code / passkey             | código QR / llave de acceso         |                                                  |
| coding agent / agent          | agente de programación / agente     |                                                  |
| pop-up                        | ventana emergente                   |                                                  |
| Nothing was charged.          | No se hizo ningún cargo.            |                                                  |

### Avoid

usted, vosotros, voseo; Spain vocabulary; bare `$`; inclusive @/x/e endings; "dar click"; checar, ahorita.

---

## pt-BR · Português (Brasil)

### Register and address

**você**, mostly implied. Nubank, Mercado Pago and Pix apps speak to customers as você; o senhor is for call
centers. Same on every page. Buttons are infinitives (Pagar, Entrar, Conectar carteira); instructions are
imperatives in the você form (Conecte sua carteira, Tente novamente).

### Tone

Clear, friendly, never slangy. What makes Portuguese sound translated:

- European Portuguese: utilizador, ecrã, telemóvel, registo, tu-forms. In Brazil: usuário, tela, celular,
  cadastro.
- "Seu/sua" on every noun; drop it when obvious.
- Gerundismo ("vamos estar enviando"), "através de" for "via", "realizar" for every action (realizar o pagamento
  → pagar).
- "Por favor" in instructions.
- **"Assinatura" means signature here, never subscription.** Brazilians use the same word for both; on a page
  where people sign messages, subscriptions are always "plano".

Examples:

- Not: Por favor, assine uma mensagem para realizar o seu login. Isso não terá nenhum custo para você.
- Write: Você só assina uma mensagem: sem transação e sem custo.

### Typography

- Quotes “ ”. Sentence case; months lowercase.
- Money and dates from the code (US$ 1.234,50; 22 de nov. de 2026). Per month: `{price}/mês`. Until: `até {date}`.

### Glossary

| English                       | pt-BR                             | Notes                                                            |
| ----------------------------- | --------------------------------- | ---------------------------------------------------------------- |
| sign in / sign-in             | Entrar / login                    | Entrar com a carteira                                            |
| wallet                        | carteira                          | "crypto wallet": carteira cripto                                 |
| connect a wallet              | conectar carteira                 |                                                                  |
| browser wallet                | carteira do navegador             |                                                                  |
| phone wallet                  | carteira no celular               |                                                                  |
| pair your phone               | conectar o celular                | Scan: escaneie o QR code com o celular                           |
| wallet app's browser          | navegador do app da carteira      |                                                                  |
| merchant                      | vendedor                          |                                                                  |
| handle (@acme)                | identificador                     |                                                                  |
| product / item                | produto / item                    | No longer on sale: não está mais à venda                         |
| membership                    | plano                             | Plano ativo até {date}                                           |
| tier                          | plano                             | level: nível                                                     |
| lifetime                      | vitalício                         | acesso vitalício; "yours for good": pagamento único, para sempre |
| credit pack / credits         | pacote de créditos / créditos     |                                                                  |
| checkout (page)               | checkout                          | Page title for payers: Pagamento                                 |
| pay / payment                 | pagar / pagamento                 | Button: Pagar {amount}; success: Pagamento concluído             |
| payer / customer              | pagador / cliente                 |                                                                  |
| payout address                | endereço de recebimento           |                                                                  |
| fee / sub3 fee                | taxa / taxa da sub3               | sub3 is feminine here (a plataforma); write "da sub3"            |
| network fee / gas             | taxa de rede / taxa de gas        |                                                                  |
| balance                       | saldo                             |                                                                  |
| renewal / renew               | renovação / renovar               |                                                                  |
| upgrade / refund              | upgrade / reembolso               |                                                                  |
| order / receipt               | pedido / comprovante              |                                                                  |
| transaction                   | transação                         |                                                                  |
| network                       | rede                              |                                                                  |
| mainnet / testnet             | mainnet / testnet                 | Header switch: Mainnet · Sandbox                                 |
| sandbox                       | sandbox                           |                                                                  |
| production / go live          | produção / entrar em produção     |                                                                  |
| switch network                | trocar de rede                    |                                                                  |
| approve (allowance)           | aprovar                           | aprove o valor exato                                             |
| confirm in your wallet        | confirmar na carteira             |                                                                  |
| confirmed (by the network)    | confirmação da rede               |                                                                  |
| sign (a message) / signature  | assinar / assinatura              |                                                                  |
| address                       | endereço                          |                                                                  |
| verified domain               | domínio verificado                |                                                                  |
| dashboard                     | painel                            |                                                                  |
| docs / guide                  | documentação / guia               | Nav: Docs                                                        |
| specification                 | especificação                     |                                                                  |
| statistics                    | estatísticas                      |                                                                  |
| smart account                 | conta inteligente                 |                                                                  |
| cross-chain / another network | cross-chain / pagar de outra rede |                                                                  |
| test USDC / faucet            | USDC de teste / faucet            |                                                                  |
| key                           | chave                             |                                                                  |
| QR code / passkey             | QR code / chave de acesso         |                                                                  |
| coding agent / agent          | agente de programação / agente    |                                                                  |
| pop-up                        | pop-up                            |                                                                  |
| Nothing was charged.          | Nenhum valor foi cobrado.         |                                                                  |

### Avoid

tu, o senhor; European Portuguese vocabulary; "assinatura" for subscriptions; gerundismo; "Bem-vindo(a)" or any
(a)/@/x ending (use "Boas-vindas"); "clique aqui".

---

## fr · Français

### Register and address

**vous.** French payment and developer products (Stripe, Qonto, Apple, OVHcloud) use vous; tu from a payment page
would be overfamiliar. Same on every page. Buttons are infinitives (Payer, Se connecter, Connecter un
portefeuille); instructions are vous imperatives (Confirmez le paiement dans votre portefeuille).

### Tone

Precise, sober, idiomatic. What makes French sound translated:

- English sentence rhythm with a colon in every sentence. French joins with "et", "donc", a full stop, or a dash.
- Veuillez + infinitive (administrative): write the imperative (Réessayez).
- Anglicisms where French product copy has a word (cliquer est fine; "checker", "updater", "supporter" for
  "support" are not: prendre en charge).
- Calques: "basé sur" (fondé sur, à partir de), "en charge de" for everything, "définitivement" for "definitely"
  (it means "permanently"), "éventuellement" for "eventually" (it means "possibly").
- Possessive overload (votre portefeuille, votre solde, votre adresse); use the article when obvious.
- Écriture inclusive (point médian): never.

Examples:

- Not: Veuillez signer un message afin de vous connecter : ceci ne vous coûtera rien.
- Write: Vous signez simplement un message, sans transaction ni frais.

### Typography

- Non-breaking spaces: U+202F (narrow) before ; ! ? and inside « » (« texte »); U+00A0 before : and between a
  number and %, and inside amounts (the code does amounts).
- Quotes « » (nested “ ”). Accented capitals keep their accents (À, É, Ç).
- Sentence case; no capitals on months, days, or "mainnet".
- "frais" is always plural.
- Per month: `{price} par mois`; compact label `{price}/mois`. Until: `jusqu’au {date}`.

### Glossary

| English                       | fr                                                | Notes                                                                |
| ----------------------------- | ------------------------------------------------- | -------------------------------------------------------------------- |
| sign in / sign-in             | se connecter / connexion                          | Se connecter avec un portefeuille                                    |
| wallet                        | portefeuille (m.)                                 | "crypto wallet": portefeuille crypto                                 |
| connect a wallet              | connecter un portefeuille                         |                                                                      |
| browser wallet                | portefeuille de navigateur                        |                                                                      |
| phone wallet                  | portefeuille sur téléphone                        |                                                                      |
| pair your phone               | associer votre téléphone                          | Scan: scannez le QR code avec votre téléphone                        |
| wallet app's browser          | navigateur de l’application de votre portefeuille |                                                                      |
| merchant                      | vendeur                                           |                                                                      |
| handle (@acme)                | identifiant                                       |                                                                      |
| product / item                | produit / article                                 | No longer on sale: n’est plus en vente                               |
| membership                    | abonnement                                        | Actif jusqu’au {date}                                                |
| tier                          | formule                                           | level: niveau                                                        |
| lifetime                      | à vie                                             | accès à vie; "yours for good": paiement unique, à vous pour toujours |
| credit pack / credits         | pack de crédits / crédits                         |                                                                      |
| checkout (page)               | page de paiement                                  |                                                                      |
| pay / payment                 | payer / paiement                                  | Button: Payer {amount}; success: Paiement effectué                   |
| payer / customer              | payeur / client                                   |                                                                      |
| payout address                | adresse de réception                              |                                                                      |
| fee / sub3 fee                | frais / frais sub3                                |                                                                      |
| network fee / gas             | frais de réseau / gas (m.)                        | "No gas": sans frais de gas                                          |
| balance                       | solde                                             |                                                                      |
| renewal / renew               | renouvellement / renouveler                       |                                                                      |
| upgrade                       | passage à une formule supérieure                  | Verb: passer à {item}                                                |
| refund                        | remboursement                                     |                                                                      |
| order / receipt               | commande / reçu                                   |                                                                      |
| transaction                   | transaction                                       |                                                                      |
| network                       | réseau                                            |                                                                      |
| mainnet / testnet             | mainnet (m.) / testnet (m.)                       | Header switch: Mainnet · Sandbox                                     |
| sandbox                       | sandbox (f.)                                      |                                                                      |
| production / go live          | production / passer en production                 |                                                                      |
| switch network                | changer de réseau                                 |                                                                      |
| approve (allowance)           | autoriser                                         | autorisez exactement ce montant                                      |
| confirm in your wallet        | confirmer dans votre portefeuille                 |                                                                      |
| confirmed (by the network)    | confirmation du réseau                            |                                                                      |
| sign (a message) / signature  | signer / signature                                |                                                                      |
| address                       | adresse                                           |                                                                      |
| verified domain               | domaine vérifié                                   |                                                                      |
| dashboard                     | tableau de bord                                   |                                                                      |
| docs / guide                  | documentation / guide d’intégration               | Nav: Docs                                                            |
| specification                 | spécification                                     |                                                                      |
| statistics                    | statistiques                                      |                                                                      |
| smart account                 | smart account (m.)                                |                                                                      |
| cross-chain / another network | cross-chain / payer depuis un autre réseau        |                                                                      |
| test USDC / faucet            | USDC de test / faucet (m.)                        |                                                                      |
| key                           | clé                                               |                                                                      |
| QR code / passkey             | QR code / clé d’accès                             |                                                                      |
| coding agent / agent          | agent de code / agent                             |                                                                      |
| pop-up                        | fenêtre pop-up                                    |                                                                      |
| Nothing was charged.          | Aucun montant n’a été débité.                     |                                                                      |

### Avoid

tu; veuillez; point médian; regular spaces where a non-breaking one is required; "Cliquez ici"; false friends
above.

---

## de · Deutsch

### Register and address

**Sie.** Payers meet sub3 on pages opened by merchants they may not know, at every age and in Germany, Austria and
Switzerland alike; Sie never offends, du from an unknown payment service reads as presumptuous. Stripe and banks
use Sie on payment pages. Same on every page, the guide included (developer docs in Sie are normal and read as
professional). Ihr/Ihre capitalized. Buttons are infinitives (Bezahlen, Anmelden, Wallet verbinden).

### Tone

Precise and compact, verb-driven. What makes German sound translated:

- Nominalstil: "die Durchführung der Zahlung erfolgt" → "Sie bezahlen".
- Passive chains (wird … werden, ist … worden).
- Bitte on buttons or at the start of every sentence; at most once, in an error.
- English compound order or unhyphenated mixed compounds: write Browser-Wallet, Test-USDC, Credit-Paket.
- Anglicism verbs (downloaden, connecten, checken).
- Gender stars, colons, underscores, Binnen-I: never. Rephrase (wer bezahlt, Ihre Kundschaft) or use the plain
  plural (Kunden).

Examples:

- Not: Bitte signieren Sie eine Nachricht, um sich anzumelden. Es werden Ihnen hierfür keine Kosten berechnet.
- Write: Sie signieren nur eine Nachricht: keine Transaktion, keine Kosten.

### Typography

- Quotes „ “ (nested ‚ ‘). Space (U+00A0) between number and %. Dash with spaces: " – " (en dash).
- Sentence case; nouns capitalized as always.
- Ordinal dates come from the code ("22. Nov. 2026"); write "bis {date}", "seit {date}".
- Watch length: compounds get long. Within button limits prefer a shorter verb over a compound.
- Per month: `{price} pro Monat`; compact label `{price}/Monat`.

### Glossary

| English                       | de                                                | Notes                                                     |
| ----------------------------- | ------------------------------------------------- | --------------------------------------------------------- |
| sign in / sign-in             | anmelden / Anmeldung                              | Mit Wallet anmelden                                       |
| wallet                        | die Wallet                                        | Plural: Wallets. Never Brieftasche                        |
| connect a wallet              | Wallet verbinden                                  |                                                           |
| browser wallet                | Browser-Wallet                                    |                                                           |
| phone wallet                  | Wallet auf dem Smartphone                         | Short: Smartphone-Wallet                                  |
| pair your phone               | Smartphone koppeln                                | Scan: QR-Code mit dem Smartphone scannen                  |
| wallet app's browser          | Browser Ihrer Wallet-App                          |                                                           |
| merchant                      | Anbieter                                          |                                                           |
| handle (@acme)                | das Handle                                        |                                                           |
| product / item                | Produkt / Angebot                                 | No longer on sale: nicht mehr erhältlich                  |
| membership                    | Mitgliedschaft                                    | Gültig bis {date}                                         |
| tier                          | Tarif                                             | level: Stufe                                              |
| lifetime                      | Einmalkauf                                        | "yours for good": einmal bezahlen, dauerhaft nutzen       |
| credit pack / credits         | Credit-Paket / Credits                            | Not Guthaben (that is the balance)                        |
| checkout (page)               | Bezahlseite                                       |                                                           |
| pay / payment                 | bezahlen / Zahlung                                | Button: {amount} bezahlen; success: Zahlung abgeschlossen |
| payer / customer              | zahlende Person / Kunde                           | Rephrase where possible                                   |
| payout address                | Auszahlungsadresse                                |                                                           |
| fee / sub3 fee                | Gebühr / sub3-Gebühr                              |                                                           |
| network fee / gas             | Netzwerkgebühr / Gas                              | "No gas": kein Gas                                        |
| balance                       | Guthaben                                          |                                                           |
| renewal / renew               | Verlängerung / verlängern                         |                                                           |
| upgrade / refund              | Upgrade / Rückerstattung                          |                                                           |
| order / receipt               | Bestellung / Beleg                                |                                                           |
| transaction                   | Transaktion                                       |                                                           |
| network                       | Netzwerk                                          |                                                           |
| mainnet / testnet             | das Mainnet / das Testnet                         | Header switch: Mainnet · Sandbox                          |
| sandbox                       | die Sandbox                                       |                                                           |
| production / go live          | Live-Betrieb / live gehen                         |                                                           |
| switch network                | Netzwerk wechseln                                 |                                                           |
| approve (allowance)           | freigeben                                         | Geben Sie genau diesen Betrag frei                        |
| confirm in your wallet        | in Ihrer Wallet bestätigen                        |                                                           |
| confirmed (by the network)    | Bestätigung durch das Netzwerk                    |                                                           |
| sign (a message) / signature  | signieren / Signatur                              | Not unterschreiben                                        |
| address                       | Adresse                                           |                                                           |
| verified domain               | verifizierte Domain                               |                                                           |
| dashboard                     | Dashboard                                         |                                                           |
| docs / guide                  | Dokumentation / Anleitung                         | Nav: Doku                                                 |
| specification                 | Spezifikation                                     |                                                           |
| statistics                    | Statistik                                         |                                                           |
| smart account                 | Smart Account (der)                               |                                                           |
| cross-chain / another network | Cross-Chain / aus einem anderen Netzwerk bezahlen |                                                           |
| test USDC / faucet            | Test-USDC / Faucet (der)                          |                                                           |
| key                           | Schlüssel                                         |                                                           |
| QR code / passkey             | QR-Code / Passkey                                 |                                                           |
| coding agent / agent          | Coding-Agent / Agent                              |                                                           |
| pop-up                        | Pop-up-Fenster                                    |                                                           |
| Nothing was charged.          | Es wurde nichts abgebucht.                        |                                                           |

### Avoid

du; Bitte on buttons; gender symbols; Nominalstil; "Händler" (sounds like a shop till for an app developer);
Brieftasche; unhyphenated English–German compounds.

---

## ru · Русский

### Register and address

**вы, lowercase.** Russian product interfaces (Яндекс, Т-Банк, Telegram) use вы in lowercase; capital Вы belongs
to personal letters and looks servile in UI. Same on every page. Buttons are infinitives (Оплатить, Войти,
Подключить кошелёк); instructions are imperatives (Подтвердите оплату в кошельке).

### Tone

Concrete, brief, no officialese. What makes Russian sound translated:

- Канцелярит: является, осуществить, производить оплату, данный, в целях, в рамках.
- "Пожалуйста" in every instruction; once, in an error, at most.
- English order with the subject first in every sentence; Russian often starts with the circumstance.
- Ваш/ваша on every noun; drop it when obvious.
- Calques: "сделать оплату" (оплатить), "кликнуть" (нажать), "юзер", "апрув".
- Подписать (sign) and подписка (subscription) sound alike: membership is "подписка" only as a noun, never the
  verb "подписаться" on a page that asks to sign.

Examples:

- Not: Пожалуйста, осуществите подписание сообщения для того, чтобы войти. Это является бесплатным.
- Write: Чтобы войти, достаточно подписать сообщение. Без транзакции и без оплаты.

### Typography

- Quotes «ёлочки» (nested „лапки“). Dash with spaces: " — ". Space (U+00A0) before %.
- Write ё wherever it belongs (кошелёк, подтверждённый, платёж).
- Placeholders stay in a case-neutral slot: `в сети {network}`, `до {date}`, `на сумму {amount}`, `{count}` with
  the plural categories one/few/many/other (1 месяц, 2 месяца, 5 месяцев).
- Brand names do not decline (в MetaMask, через sub3, в сети Arc).
- Sentence case. Per month: `{price} в месяц`; compact label `{price}/мес.`

### Glossary

| English                       | ru                                    | Notes                                                  |
| ----------------------------- | ------------------------------------- | ------------------------------------------------------ |
| sign in / sign-in             | войти / вход                          | Войти через кошелёк                                    |
| wallet                        | кошелёк                               | "crypto wallet": криптокошелёк                         |
| connect a wallet              | подключить кошелёк                    |                                                        |
| browser wallet                | браузерный кошелёк                    |                                                        |
| phone wallet                  | кошелёк на телефоне                   |                                                        |
| pair your phone               | подключить телефон                    | Scan: отсканируйте QR-код телефоном                    |
| wallet app's browser          | браузер в приложении кошелька         |                                                        |
| merchant                      | продавец                              |                                                        |
| handle (@acme)                | имя                                   | "имя продавца (@acme)"; product names are "название"   |
| product / item                | продукт / позиция                     | No longer on sale: больше не продаётся                 |
| membership                    | подписка                              | Действует до {date}                                    |
| tier                          | тариф                                 | level: уровень                                         |
| lifetime                      | бессрочный доступ                     | "yours for good": оплата один раз, доступ навсегда     |
| credit pack / credits         | пакет кредитов / кредиты              | Always with a number or the product's context          |
| checkout (page)               | страница оплаты                       |                                                        |
| pay / payment                 | оплатить / платёж, оплата             | Button: Оплатить {amount}; success: Оплата прошла      |
| payer / customer              | плательщик / покупатель               |                                                        |
| payout address                | адрес для получения платежей          |                                                        |
| fee / sub3 fee                | комиссия / комиссия sub3              |                                                        |
| network fee / gas             | комиссия сети / газ                   | "No gas": без газа                                     |
| balance                       | баланс                                |                                                        |
| renewal / renew               | продление / продлить                  |                                                        |
| upgrade                       | переход на тариф выше                 | Verb: перейти на {item}                                |
| refund                        | возврат средств                       |                                                        |
| order / receipt               | заказ / квитанция                     | Not чек (a fiscal receipt in Russia)                   |
| transaction                   | транзакция                            |                                                        |
| network                       | сеть                                  |                                                        |
| mainnet / testnet             | основная сеть / тестовая сеть         | Header switch: Основная · Песочница                    |
| sandbox                       | песочница                             |                                                        |
| production / go live          | боевой режим / перейти в боевой режим | Standard in Russian payment APIs                       |
| switch network                | переключить сеть                      |                                                        |
| approve (allowance)           | разрешить списание                    | ровно на эту сумму                                     |
| confirm in your wallet        | подтвердить в кошельке                |                                                        |
| confirmed (by the network)    | подтверждение сети                    |                                                        |
| sign (a message) / signature  | подписать / подпись                   |                                                        |
| address                       | адрес                                 |                                                        |
| verified domain               | подтверждённый домен                  |                                                        |
| dashboard                     | панель управления                     | Nav: Панель. Not личный кабинет (sub3 has no accounts) |
| docs / guide                  | документация / руководство            |                                                        |
| specification                 | спецификация                          |                                                        |
| statistics                    | статистика                            |                                                        |
| smart account                 | смарт-аккаунт                         |                                                        |
| cross-chain / another network | кросс-чейн / оплатить из другой сети  |                                                        |
| test USDC / faucet            | тестовые USDC / кран                  |                                                        |
| key                           | ключ                                  |                                                        |
| QR code / passkey             | QR-код / ключ доступа                 |                                                        |
| coding agent / agent          | ИИ-агент для программирования / агент |                                                        |
| pop-up                        | всплывающее окно                      |                                                        |
| Nothing was charged.          | Деньги не списаны.                    |                                                        |

### Avoid

Вы capitalized; канцелярит; е instead of ё; чек; личный кабинет; "Пожалуйста" on buttons; English quotes "…".

---

## it · Italiano

### Register and address

**tu.** Satispay, Apple, Google and most Italian fintech apps address users with tu; Lei in an interface sounds
bureaucratic and Voi old-fashioned. Same on every page. Buttons are tu imperatives, as Italian UI writes them
(Paga, Accedi, Annulla, Collega il wallet).

### Tone

Clear, natural, a little warm, never chatty. What makes Italian sound translated:

- Passive with "viene + participle" everywhere ("il pagamento viene effettuato" → "paghi").
- "Andare a + infinito" ("andrai a confermare") and "effettuare" for every action.
- "Per favore" in instructions; at most once, in an error.
- Anglicisms where Italian UI has words (salvare, eliminare), but crypto jargon stays per the glossary.
- Possessive overload (il tuo wallet, il tuo saldo); use the article.
- E' instead of È; perchè instead of perché.

Examples:

- Not: Per favore, firma un messaggio per effettuare l’accesso. Questo non ti costerà niente.
- Write: Basta firmare un messaggio: nessuna transazione, nessun costo.

### Typography

- Quotes “ ” (« » only in long prose, not used here). No space before punctuation. 1% without a space.
- Accents: È, perché, né, sé, più. Apostrophe ’ (l’app, un’altra rete).
- Sentence case; months lowercase.
- Per month: `{price} al mese`; compact label `{price}/mese`. Until: `fino al {date}`.

### Glossary

| English                       | it                                  | Notes                                                             |
| ----------------------------- | ----------------------------------- | ----------------------------------------------------------------- |
| sign in / sign-in             | Accedi / accesso                    | Accedi con il wallet                                              |
| wallet                        | il wallet                           | Not portafoglio (also means an investment portfolio)              |
| connect a wallet              | collegare il wallet                 | Button: Collega il wallet                                         |
| browser wallet                | wallet del browser                  |                                                                   |
| phone wallet                  | wallet sul telefono                 |                                                                   |
| pair your phone               | collegare il telefono               | Scan: inquadra il codice QR con il telefono                       |
| wallet app's browser          | browser dell’app del wallet         |                                                                   |
| merchant                      | venditore                           |                                                                   |
| handle (@acme)                | identificativo                      |                                                                   |
| product / item                | prodotto / articolo                 | No longer on sale: non più in vendita                             |
| membership                    | abbonamento                         | Attivo fino al {date}                                             |
| tier                          | piano                               | level: livello                                                    |
| lifetime                      | a vita                              | accesso a vita; "yours for good": pagamento unico, tuo per sempre |
| credit pack / credits         | pacchetto di crediti / crediti      |                                                                   |
| checkout (page)               | pagina di pagamento                 |                                                                   |
| pay / payment                 | pagare / pagamento                  | Button: Paga {amount}; success: Pagamento completato              |
| payer / customer              | chi paga / cliente                  |                                                                   |
| payout address                | indirizzo di incasso                |                                                                   |
| fee / sub3 fee                | commissione / commissione sub3      |                                                                   |
| network fee / gas             | commissione di rete / gas           | "No gas": niente gas                                              |
| balance                       | saldo                               |                                                                   |
| renewal / renew               | rinnovo / rinnovare                 |                                                                   |
| upgrade                       | upgrade                             | Verb: passa a {item}                                              |
| refund                        | rimborso                            |                                                                   |
| order / receipt               | ordine / ricevuta                   |                                                                   |
| transaction                   | transazione                         |                                                                   |
| network                       | rete                                |                                                                   |
| mainnet / testnet             | la mainnet / la testnet             | Header switch: Mainnet · Sandbox                                  |
| sandbox                       | la sandbox                          |                                                                   |
| production / go live          | produzione / passare in produzione  |                                                                   |
| switch network                | cambiare rete                       |                                                                   |
| approve (allowance)           | autorizzare                         | autorizza esattamente questo importo                              |
| confirm in your wallet        | confermare nel wallet               |                                                                   |
| confirmed (by the network)    | conferma della rete                 |                                                                   |
| sign (a message) / signature  | firmare / firma                     |                                                                   |
| address                       | indirizzo                           |                                                                   |
| verified domain               | dominio verificato                  |                                                                   |
| dashboard                     | dashboard (f.)                      |                                                                   |
| docs / guide                  | documentazione / guida              | Nav: Docs                                                         |
| specification                 | specifica                           |                                                                   |
| statistics                    | statistiche                         |                                                                   |
| smart account                 | lo smart account                    |                                                                   |
| cross-chain / another network | cross-chain / paga da un’altra rete |                                                                   |
| test USDC / faucet            | USDC di test / il faucet            |                                                                   |
| key                           | chiave                              |                                                                   |
| QR code / passkey             | codice QR / passkey                 |                                                                   |
| coding agent / agent          | agente di programmazione / agente   |                                                                   |
| pop-up                        | finestra pop-up                     |                                                                   |
| Nothing was charged.          | Non ti è stato addebitato nulla.    |                                                                   |

### Avoid

Lei, Voi; portafoglio; "viene effettuato"; "andare a + infinito"; E'; "clicca qui"; per favore on buttons.

---

## Amendments after the first independent review (2026-11-22)

Each language was reviewed by an independent native reviewer against this guide. Where a rule above made the text
wrong or unnatural, the reviewer overruled it; these amendments take precedence over the sections above.

**All languages**

- Amounts written right before the token symbol (`{amount} {symbol}`) arrive as plain numbers ("20,00"), not as a
  currency format: write `{amount} {symbol}`, never "{amount} in {symbol}".
- A slot that a fallback phrase can fill ("the other network") takes the bare name with an invariant preposition, not
  a noun that the fallback would repeat ("in the network the other network").
- Never put an article or preposition that changes with the number directly before `{date}` (Italian "fino al {date}"
  → "con scadenza {date}").
- A bare URL or `{url}` followed by text in a script without spaces (Japanese, Chinese) keeps one space after it, or
  autolinks swallow the text.
- Approving a site or connection is a different word from approving a token allowance, in every language.
- The text a developer gives their own coding agent (`home.agentPrompt`) may use the register a developer uses with
  their agent (German du).

**zh-CN** — Handle label: 商户 ID. Lifetime noun: 永久商品; 买断 allowed in marketing. Approving a connection: 批准.
"Frozen" (specification) is 定稿, never 冻结 (reads as frozen funds). Private key: 私钥.
**zh-TW** — Approving a request or site: 核准 (授權 only for allowances). Lifetime in marketing: 永久買斷. SEO may use
串接 / 金流. A space before a `{date}` placeholder, none after (it renders 2026年11月22日).
**zh-HK** — QR code (not 二維碼); key: 識別碼 (not 標識); pair your phone: 配對手機 (連接 only for the live connection);
docs page title: 開發文件. Avoid the Taiwanese 重新整理, 呼叫 (a function), 工作階段.
**ja** — Private key: 秘密鍵. Approving a site or connection: 許可 / 未許可. Network confirmation: 確定. Payer pages: お支払い.
The tone example's 取引 is トランザクション.
**ko** — Subscription: 구독 (allowed in search text beside 멤버십). "Check" (look up) on payment pages: 조회, never 확인.
Removing a draft item: 빼기 (items can never be deleted). `word-break: keep-all` is set page-wide.
**vi** — Active membership: "còn hiệu lực". On chain: "on-chain" for developers, "trên blockchain" for payers. Approving a
connection: "chấp nhận". "Trả {amount} …" allowed in long pay buttons.
**id** — "Nothing was charged" = "Tidak ada dana yang terpotong" (biaya means fee). Approve the amount: "setujui persis
sebesar jumlah ini". Handle label: "ID merchant". Lockdown Mode: "Mode Lockdown" (Apple's name).
**tr** — Handle and key rules say "(a–z)". Scanner: "QR okuyucu" (tarayıcı is the browser). Lockdown Mode: "Kilit Modu"
(Apple). Verified domain: "alan adının bu satıcıya ait olduğunu" (kontrol etmek means to check).
**es-MX** — "Earned": "recibido" (ganado reads as livestock). `many` plurals with "de" ("1,000,000 de créditos").
**pt-BR** — Never write "reais" near a dollar amount. Network names after a preposition: "na {network}"; "na rede
{network}" where a fallback can fill the slot. Zero takes the plural (the code does this).
**fr** — Register (a merchant, a handle) = inscrire / inscription; enregistrer only for save. Upgrade: "changer de
formule" (buttons, sentences), "formule supérieure" (labels). The merchant as an account: "identifiant vendeur". Price
prefix: "$US". The tone example has no "simplement".
**de** — The merchant as an account: "Anbieterkonto"; never "Ihr Anbieter" for the reader's own merchant (reads as their
service provider). Credit balance: "Credit-Guthaben". "upgraden" allowed on buttons. Signing at sign-in: "signieren".
**ru** — The merchant as an account: «профиль продавца». Upgrade in buttons and cells: «повысить тариф» / «повышение
тарифа». Never «возврат» for "returning" (reads as refund).
**it** — Until: "con scadenza {date}". Entitlement: "permessi" (accesso is sign-in). The merchant as an account: "profilo
venditore". "sub3 non detiene mai fondi".
