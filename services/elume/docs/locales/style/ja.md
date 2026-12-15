# 日本語 (ja) — Elume style guide

## 0. Summary for the writer (10 lines max)

1. Register: です・ます for every sentence (UI prose, AI sentence, errors). Labels, card rows, headings, table cells: 体言止め / nominal (「署名リクエスト」「使用上限」「無制限」). Buttons: verb dictionary form (「取り消す」「貼り付ける」).
2. Never write あなた. Drop the subject; where ownership matters write 「このアカウントの」. Keep お客様 for billing and support pages only.
3. Fixed money terms: approve = 承認する, allowance = 承認額 / 使用上限, unlimited = 無制限 (never 無期限), revoke = 取り消す / 承認の取り消し, transaction = トランザクション (取引 means a trade), fee = ネットワーク手数料 / ガス代.
4. Katakana for crypto nouns the market already uses (コントラクト, トランザクション, ウォレット, ナンス). Keep Latin only for symbols, standards and proper names (USDT, Permit2, EIP-712, ERC-7730).
5. Japanese has no particle allomorphy, so slot values never inflect. The risks are long の chains and the position of counters (「呼び出し 3 件」 in labels, 「3 件の呼び出し」 in sentences: see §4 for spacing).
6. Spacing: turn OFF the zh CJK–Latin auto-spacer for ja. Write no space between kana/kanji and Latin or digits (MetaMask, bitbank, OKJ, ethereum.org all do this). Keep a half-width space between an amount and its symbol (「0.005 ETH」, as bitFlyer does). Mark slot values visually with a chip style, not with space characters.
7. Full-width 。、「」（）：？！; half-width digits; 「」 for quotes, 『』 inside 「」.
8. Dates 「2026年11月22日 22:05」 in the browser's time zone, named: 「（日本時間）」 only when the zone is Asia/Tokyo, otherwise the Intl long name.
9. CSS: lang="ja", line-break: strict, word-break: normal (NOT keep-all), overflow-wrap: anywhere for hashes. Fonts: Hiragino Sans, Yu Gothic, Meiryo, Noto Sans JP.
10. No verdict words: 安全、危険、詐欺、保証、必ず、問題ありません、おすすめ、〜すべき. The standard sentence: 「署名してよいかどうかは判断しません。」

## 1. Register and form of address

**Decision.** Use です・ます (丁寧語) throughout. Use light 尊敬/謙譲 only in fixed service phrases (「ご確認ください」「ご利用いただけます」). Do not use だ・である, and do not stack keigo (「させていただきます」 chains).

**Why.** Every Japanese wallet and exchange sampled writes UI sentences in です・ます. Zero sentences in the MetaMask ja catalogue end in だ/である. Of 4,038 strings, 1,247 end in ます/です/ません/ください, and the rest are nominal labels (counted from
https://github.com/MetaMask/metamask-extension/blob/main/app/_locales/ja/messages.json).
A tool that states facts about money should sound polite and neutral. だ・である reads like a paper or a verdict.

**Labels use 体言止め (nominal style).** MetaMask ja: 「署名要求」 (Signature request), 「使用上限」 (Spending cap), 「予測される増減額」 (Estimated changes), 「トランザクション失敗」 (Transaction failed). Status lines are full sentences: 「取り消しに失敗しました」 (Revoke failed), 「使用上限を取り消しました」. Copy this split: card row labels and cells are nouns, toasts and explanations are sentences.

**あなた: avoid it.** Japanese UIs drop the subject, or use お客様 in commerce:

- MetaMask ja, "You're giving someone else permission to withdraw NFTs from your account." → 「別のユーザーに、アカウントからのNFTの引き出しを許可しようとしています。」 Both "you" and "your" are gone.
- MetaMask ja, "This site wants permission to spend your tokens." → 「このサイトがトークンの使用許可を求めています。」 Here "your" is dropped.
- MetaMask ja uses お客様 where ownership must be explicit: 「相手はこの承認が取り消されるまで、お客様のウォレットからいつでも許可なしにこれらのNFTを送ることができます。」
- Out of 4,038 MetaMask ja strings, only 3 contain あなた, and one of them is a scam-warning headline (「あなたは騙されようとしています」).
- Revoke.cash ja (https://revoke.cash/ja) uses あなた heavily: 「あなたのウォレットのコントロールを取り戻しましょう。」「あなたの資金への不要なアクセスを防ぐために」. It reads as translated. This is the pattern to avoid.
- Exchanges use お客様 / お客さま: bitbank 「多くのお客様にご利用いただいています。」 (https://bitbank.cc/); bitFlyer 「ログインが可能なお客様は」 (https://bitflyer.com/ja-jp/faq/5-5); Binance Japan 「投資判断についてはお客様が単独で責任を負うものとし」 (https://www.binance.com/ja/academy/articles).

**Rule for Elume.** Drop the subject by default. Where the owner of the funds must be explicit (who signs, whose USDT), write 「このアカウントの」 or 「署名するアカウントの」. This is exact, and it avoids both あなた and the shop-counter tone of お客様. Reserve お客様 for billing and support (plans, point packs, refunds).

## 2. How trusted products in this market write

| Source                                                                                                                             | Observed (verbatim)                                                                                                                                                                                | What to copy / avoid                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MetaMask extension ja (GitHub locale file above)                                                                                   | 「使用限度額の承認」「無制限」「許可を取り消す」「署名要求」「ナンス」「ネットワーク手数料」「ブロックエクスプローラーで開く」「スマートコントラクト」「シークレットリカバリーフレーズ」「秘密鍵」 | Copy the term set. Avoid its literalisms: 使用者 for spender (reads as "user"), 機能 for Function (a mistranslation; it uses 関数 elsewhere).            |
| MetaMask ja, "Interacting with"                                                                                                    | 「相手」                                                                                                                                                                                           | Elume's **With** row can be 相手.                                                                                                                        |
| MetaMask ja, simulation setting                                                                                                    | 「トランザクションと署名を確定する前に残高の増減を予測するには、この機能をオンにします。これは最終的な結果を保証するものではありません。」                                                         | Model sentence for "a simulation is not a guarantee".                                                                                                    |
| MetaMask Help Center ja (https://support.metamask.com/ja/more-web3/learn/how-to-revoke-smart-contract-allowances-token-approvals/) | Navigation is Japanese (「仮想通貨の管理」「web3の詳細」「安全性の維持」) but the article body is still English.                                                                                   | A half-localised page is exactly what Elume's owner forbids. Note also 仮想通貨 in MetaMask's navigation.                                                |
| Revoke.cash ja (https://revoke.cash/ja)                                                                                            | Title 「80以上のネットワークでトークンの承認を取り消す」. Also 「承認ダッシュボード」「自動取り消し」「一括取り消し」「シードフレーズが侵害された」                                                | Copy 承認 / 取り消す / 一括. Avoid its あなた.                                                                                                           |
| ethereum.org ja (https://ethereum.org/ja/guides/how-to-revoke-token-access/)                                                       | 「暗号資産に対するスマート・コントラクトのアクセス権を取り消す方法」「無制限のトークンを使用する許可をユーザーに求める」「必要なものだけを承認すること」「ステップ1:」                             | Copy 取り消す and 無制限. Avoid the 中黒 in スマート・コントラクト (older style; bitbank and MetaMask write スマートコントラクト).                       |
| ethereum.org ja gas (https://ethereum.org/ja/gas/)                                                                                 | 「これらの手数料は「ガス代」として知られています。」「ガス代は固定されておらず、ネットワークの混雑状況に応じて変動します。」                                                                       | ガス代 is the everyday word. MetaMask's UI word is ネットワーク手数料.                                                                                   |
| bitbank glossary (https://bitbank.cc/knowledge/glossary/smart-contract)                                                            | 「スマートコントラクトとは、自動実行される契約を作ることができるプロトコルを指します。」                                                                                                           | Katakana スマートコントラクト with no 中黒. Do not copy 「必ず実行される」-style certainty.                                                              |
| bitbank news (https://bitbank.cc/knowledge/breaking/article/k5q8qaiy2e)                                                            | 「ウォレットのトークン承認をまとめて取り消せる「バッチリボーク」機能」「複数の承認を1回の取引で解除できる」                                                                                        | トークン承認 + 取り消す. News prose uses 取引 for a transaction; Elume keeps トランザクション for precision. Counter 回.                                 |
| bitFlyer FAQ (https://bitflyer.com/ja-jp/faq/5-5)                                                                                  | 「送付先アドレスへ仮想通貨を送付する際、手数料はかかりますか。」「当社の ERC-20 アドレスへ送付した場合、残高への反映や返却はできません」「イーサリアム 0.005 ETH」                                 | bitFlyer puts spaces around Latin (「RNDR は」「SMS を受信」), but not consistently (「bitFlyerにパスワード再設定」). Copy only the amount–symbol space. |
| Coincheck (https://coincheck.com/ja/)                                                                                              | `<title>` 「ビットコイン購入なら仮想通貨取引所」; body 「はじめての暗号資産は」「貸暗号資産」                                                                                                      | SEO keeps 仮想通貨 while the body says 暗号資産. Mixed spacing: 「Coincheck アプリ」 and 「Coincheckアプリ」.                                            |
| OKJ (https://www.okcoin.jp/)                                                                                                       | 「暗号資産取引所」「暗号資産入庫」「暗号資産出庫」                                                                                                                                                 | 暗号資産 only. No CJK–Latin spaces on the page (0 of 13 junctions).                                                                                      |
| Binance Japan (https://www.binance.com/ja/academy/articles)                                                                        | 「金融、法的またはその他の専門的助言として解釈されるべきではなく、特定の商品やサービスの購入を推奨する意図もありません。」                                                                         | Model for the "not advice" register (§7).                                                                                                                |
| Etherscan (https://etherscan.io/, also tried `?lang=ja`)                                                                           | English only; no Japanese UI found.                                                                                                                                                                | Users meet English explorer terms (Txn Hash, Block, Nonce). Elume's katakana terms should map one-to-one onto them.                                      |

**Spacing count (CJK–Latin junctions on the fetched pages, space / no space).** MetaMask ja catalogue 15 / 1,081; OKJ 0 / 13; bitbank top 2 / 58; bitbank glossary 0 / 38; ethereum.org 0 / 34; Revoke ja 1 / 25; Coincheck top 12 / 47. bitFlyer is the main exception. The majority writes no space.

**暗号資産 vs 仮想通貨.** The FSA states: 「※資金決済法の改正（令和２年５月１日施行）により、法令上、「仮想通貨」は「暗号資産」へ呼称変更されました。」 (https://www.fsa.go.jp/policy/virtual_currency02/index.html).
How products use the two words:

- Licensed exchanges use 暗号資産 in body text (OKJ, Coincheck body, bitbank).
- 仮想通貨 survives in SEO titles (Coincheck) and in the dual form 「暗号資産（仮想通貨）」 (bitFlyer navigation; bitbank title 「暗号資産(仮想通貨)取引所」).
- Older FAQ prose still says 仮想通貨 (bitFlyer).
- So does MetaMask's navigation (「仮想通貨の管理」).

Elume rule: Elume rarely needs the generic word (it says トークン, ETH, NFT). When it does, write 暗号資産. Use 「暗号資産（仮想通貨）」 at most once, in page meta for search. Never write 仮想通貨 alone in UI prose.

## 3. Glossary

Marks: **EN** = keep Latin; **TR-lit** = katakana; **TRANS** = Japanese word. "MM" = MetaMask ja locale file.

| Concept                          | Term                                            | Mark           | Rejected alternatives and why                                                                                  | Evidence                                                                                |
| -------------------------------- | ----------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| sign (verb)                      | 署名する                                        | TRANS          | サインする: casual, and it collides with サインイン                                                            | MM 「署名」「署名済み」                                                                 |
| signature                        | 署名                                            | TRANS          | シグネチャ: jargon                                                                                             | MM 「リスクの高い署名」                                                                 |
| signer                           | 署名者                                          | TRANS          | 署名人: legal-document tone                                                                                    | standard usage (MM has no exact key)                                                    |
| signature request                | 署名リクエスト                                  | TRANS+TR       | 署名要求 (MM): correct but sounds demanding; acceptable alternative                                            | MM 「署名要求」「署名をリクエスト」                                                     |
| approve                          | 承認する                                        | TRANS          | 許可する: generic, keep it for "permission"; 認可: bureaucratic                                                | MM 「使用限度額の承認」; Revoke 「トークンの承認」; bitbank 「トークン承認」            |
| approval / allowance             | 承認 (the standing right) / 承認額 (the amount) | TRANS          | トークン使用可能額 (MM): long; アローワンス: jargon                                                            | MM 「使用上限」「トークン使用可能額」                                                   |
| unlimited                        | 無制限                                          | TRANS          | 無期限 = "no expiry", a different and false claim; 上限なし is fine in prose                                   | MM 「無制限」; ethereum.org 「無制限のトークン」                                        |
| up to / at most                  | 最大〜 / 〜まで / 〜以下                        | TRANS          | 以下 includes the number; 未満 excludes it, so choose deliberately                                             | MM 「最大で$1個のトークン」                                                             |
| at least                         | 〜以上 / 最低〜 / 少なくとも〜                  | TRANS          | 以上 includes the number (≥), which is correct                                                                 | MM 「$1以上にする必要があります」「最低受取額」                                         |
| about (≈)                        | 約〜                                            | TRANS          | ほど / くらい: too casual for amounts                                                                          | standard usage (no MM key found)                                                        |
| revoke                           | 取り消す / 承認の取り消し                       | TRANS          | リボーク: jargon (bitbank quotes it in 「」); 撤回: legal; 解除: acceptable alternative (bitbank 「一括解除」) | MM 「許可を取り消す」; Revoke ja; ethereum.org                                          |
| spender                          | 承認先 (label) / 使用を承認された相手 (prose)   | TRANS          | 使用者 (MM): reads as "user"; 支出者: unnatural                                                                | proposal; pattern like 送付先 / 振込先                                                  |
| recipient                        | 受取人 / 送付先 (address)                       | TRANS          | 受信者: email word                                                                                             | MM 「受取人」; bitFlyer 「送付先アドレス」                                              |
| sender                           | 送付元                                          | TRANS          | 送信者: email word                                                                                             | MM 「送り元」                                                                           |
| owner                            | 所有者                                          | TRANS          | オーナー: casual                                                                                               | MM 「所有者が残高を変更可能」                                                           |
| operator (NFT)                   | オペレーター（操作を任された相手）              | TR-lit         | 運営者: means the site operator                                                                                | unverified in JP wallets                                                                |
| contract / smart contract        | コントラクト / スマートコントラクト             | TR-lit         | 契約: legal sense; スマート・コントラクト: older 中黒 style                                                    | MM; bitbank                                                                             |
| call (noun)                      | 呼び出し                                        | TRANS          | コール: finance "call option"                                                                                  | proposal                                                                                |
| function                         | 関数                                            | TRANS          | 機能 (one MM key): mistranslation                                                                              | MM 「関数」                                                                             |
| call data                        | 入力データ / コールデータ                       | TRANS / TR-lit | calldata as raw Latin in prose                                                                                 | MM 「解読された入力データ」                                                             |
| simulate                         | シミュレーションする                            | TR-lit         | 試算する: financial-estimate tone; 模擬: stiff                                                                 | MM ja has no シミュレーション string; it says 予測 (estimate)                           |
| simulation                       | シミュレーション                                | TR-lit         | 予測: implies a forecast                                                                                       | ethereum.org usage; MM 「予測される増減額」                                             |
| re-run                           | 再実行                                          | TRANS          | リラン: jargon                                                                                                 | proposal                                                                                |
| test run                         | 試行 / テスト実行                               | TRANS          |                                                                                                                | proposal                                                                                |
| fact                             | 事実                                            | TRANS          | 確定: means "finalised" (a confirmed tx)                                                                       | proposal                                                                                |
| claim                            | 申告                                            | TRANS          | 主張: adversarial (a legal claim); 表示: ambiguous with "display"                                              | proposal, low confidence                                                                |
| inference                        | 推定                                            | TRANS          | 推論: logic-class tone; 推測: sounds like guesswork                                                            | proposal                                                                                |
| undetermined / inconclusive      | 判定できません / 不明                           | TRANS          | なし: false (unknown ≠ none)                                                                                   | MM 「不明」「ステータス不明」                                                           |
| not modelled                     | 未対応（Elumeでは再現していません）             | TRANS          | 対象外: sounds as if it was excluded on purpose                                                                | proposal                                                                                |
| verified / checked               | 確認済み / 検証済み                             | TRANS          | 認証済み: means authentication                                                                                 | MM 「検証済み」                                                                         |
| "node says" (RPC, unproven)      | ノードの応答（未検証）                          | TRANS          | 公式情報: false                                                                                                | proposal                                                                                |
| batch of calls                   | 一括実行される呼び出し / 呼び出しの一括実行     | TRANS          | バッチ: jargon (accepted in parentheses)                                                                       | MM 「一括売却」; Revoke 「一括取り消し」                                                |
| user operation                   | ユーザーオペレーション（ERC-4337）              | TR-lit         | ユーザー操作: sounds like a click                                                                              | proposal                                                                                |
| smart account                    | スマートアカウント                              | TR-lit         |                                                                                                                | MM 「スマートアカウント」                                                               |
| account                          | アカウント                                      | TR-lit         | 口座: means a bank or exchange account                                                                         | MM                                                                                      |
| address                          | アドレス                                        | TR-lit         | 住所                                                                                                           | MM                                                                                      |
| delegate / delegation (EIP-7702) | 委任する / 委任（EIP-7702）                     | TRANS          | デリゲート: jargon; MM avoids the word (「スマートアカウントに切り替える」)                                    | MM 「スマートアカウントに切り替えようとしています。」                                   |
| order / fill                     | 注文 / 約定                                     | TRANS          | オーダー; フィル                                                                                               | MM 「注文サイズ」; exchange standard                                                    |
| permit (Permit2 signature)       | Permit署名 / パーミット署名                     | EN / TR-lit    | 許可証: wrong sense                                                                                            | proposal                                                                                |
| typed data                       | 構造化データ（EIP-712）                         | TRANS          | タイプドデータ                                                                                                 | proposal                                                                                |
| message (personal_sign)          | メッセージ                                      | TR-lit         |                                                                                                                | MM 「メッセージ」                                                                       |
| raw signature                    | 生データへの署名                                | TRANS          | ロー署名                                                                                                       | proposal                                                                                |
| gas                              | ガス                                            | TR-lit         |                                                                                                                | MM; ethereum.org                                                                        |
| fee (network fee)                | ネットワーク手数料 / ガス代                     | TRANS / TR-lit | 手数料 alone: ambiguous with Elume's own charges                                                               | MM 「ネットワーク手数料」; ethereum.org 「ガス代」                                      |
| gas price                        | ガス価格                                        | TR-lit+TRANS   | ガスプライス                                                                                                   | MM 「ガス価格」                                                                         |
| nonce                            | ナンス                                          | TR-lit         | ノンス: also seen, but MM uses ナンス (unverified which dominates elsewhere)                                   | MM 「ナンス」                                                                           |
| block                            | ブロック                                        | TR-lit         |                                                                                                                | MM                                                                                      |
| mined / confirmed                | 確定済み / ブロックに取り込まれました           | TRANS          | 承認済み: collides with approve; マイニング済み: PoW-era                                                       | MM 「確定済み」                                                                         |
| transaction                      | トランザクション                                | TR-lit         | 取引: means a trade (exchanges); OK in news but ambiguous in Elume                                             | MM; bitbank news uses 取引                                                              |
| transaction hash                 | トランザクションハッシュ                        | TR-lit         | TXID: accepted in parentheses                                                                                  | MM 「トランザクションハッシュ」「TXID、ハッシュID、トランザクションIDとも呼ばれます。」 |
| receipt                          | 実行結果（レシート）                            | TRANS          | 領収書: a payment receipt                                                                                      | proposal                                                                                |
| block explorer                   | ブロックエクスプローラー                        | TR-lit         |                                                                                                                | MM 「ブロックエクスプローラーで開く」                                                   |
| wallet                           | ウォレット                                      | TR-lit         | 財布                                                                                                           | MM; Revoke                                                                              |
| seed / recovery phrase           | シードフレーズ（リカバリーフレーズ）            | TR-lit         | MM brand term シークレットリカバリーフレーズ, only when naming MetaMask                                        | Revoke 「シードフレーズ」; MM                                                           |
| private key                      | 秘密鍵                                          | TRANS          | プライベートキー: accepted, less common                                                                        | MM 「秘密鍵」; Revoke                                                                   |
| network / chain                  | ネットワーク / チェーン                         | TR-lit         |                                                                                                                | MM; ethereum.org                                                                        |
| native coin                      | ネイティブトークン（ETHなど）                   | TR-lit         | 基軸通貨: means a reserve currency                                                                             | unverified preference                                                                   |
| token                            | トークン                                        | TR-lit         |                                                                                                                | everywhere                                                                              |
| NFT / collection                 | NFT / コレクション                              | EN / TR-lit    |                                                                                                                | MM 「コレクション名」                                                                   |
| swap                             | スワップ                                        | TR-lit         | 交換: acceptable in prose                                                                                      | MM                                                                                      |
| send / transfer                  | 送付 / 送金                                     | TRANS          | 転送: means forwarding                                                                                         | bitFlyer 「送付」; MM 「送金」                                                          |
| receive                          | 受け取る / 受取                                 | TRANS          |                                                                                                                | MM 「受取」                                                                             |
| deposit (DeFi)                   | 預け入れ                                        | TRANS          | 入金: exchange fiat sense                                                                                      | MM 「入金する」 (perps)                                                                 |
| borrow                           | 借り入れ                                        | TRANS          |                                                                                                                | proposal                                                                                |
| stake                            | ステーキング / ステークする                     | TR-lit         |                                                                                                                | MM 「ステーク」; Coincheck 「Coincheck ステーキング」                                   |
| sign in (with a wallet)          | サインイン（ウォレットで）                      | TR-lit         | ログイン: acceptable but MM uses サインイン for SIWE                                                           | MM 「サインイン要求」                                                                   |
| expires / deadline               | 有効期限 / 期限                                 | TRANS          |                                                                                                                | MM 「有効期限」「期限切れ」                                                             |
| proxy                            | プロキシ                                        | TR-lit         |                                                                                                                | MM 「プロキシコントラクト」                                                             |
| implementation                   | 実装コントラクト                                | TRANS          | インプリメンテーション                                                                                         | proposal                                                                                |
| verified source code             | 検証済みソースコード                            | TRANS          |                                                                                                                | proposal                                                                                |
| descriptor (ERC-7730)            | 表示定義ファイル（ERC-7730）                    | TRANS          | ディスクリプタ: opaque                                                                                         | proposal, low                                                                           |
| token list                       | トークンリスト                                  | TR-lit         |                                                                                                                | MM 「トークンリスト」                                                                   |
| points                           | ポイント                                        | TR-lit         |                                                                                                                | MM 「ポイント」                                                                         |
| plan (subscription)              | プラン                                          | TR-lit         | 定期購入: retail tone                                                                                          | proposal                                                                                |
| top-up / point pack              | ポイントの追加購入 / ポイントパック             | TRANS / TR-lit | チャージ: natural for top-up (prepaid cards), acceptable                                                       | proposal                                                                                |
| AI explanation                   | AIによる説明                                    | EN+TRANS       |                                                                                                                | proposal                                                                                |
| "In plain words"                 | ひとことで言うと                                | TRANS          | 平たく言えば: idiomatic but casual; 大白話: Chinese                                                            | proposal                                                                                |
| "Original (English)" mark        | 原文（英語）                                    | TRANS          | Only for marked quotes (revert reasons, names); never as fallback prose                                        | owner rule                                                                              |
| Simple / Pro view                | シンプル / 詳細                                 | TRANS          | プロ: implies paid; MM uses 基本 / 高度な設定                                                                  | MM 「基本」「高度な設定」                                                               |

## 4. Grammar notes for templates with inserted values

**No allomorphy.** Japanese particles never change form after the inserted value. 「Permit2に」「USDTを」「0x8c79…b9A9が」 are all correct whatever the value. No template needs a computed particle.

**Particle choice still carries meaning.** Approval sentences need the right case frame:

- 「{spender}が{token}を動かせるよう承認します」 makes the spender the actor.
- 「{spender}に{token}の使用を承認します」 makes the spender the beneficiary.
- Do not write 「{spender}を承認します」. It reads as approving the spender's identity.

**Limit の chains to two.** Bad: 「Permit2のUSDTの承認の取り消し」. Good: 「Permit2に与えたUSDTの承認を取り消す」.

**Counters and word order.**

- Labels and table cells: noun + number + counter, as in 「呼び出し 3件」. No space is written: 「呼び出し3件」.
- Sentences: number + counter + の + noun, as in 「3件の呼び出しをまとめて実行します。」 MM does the same: 「$1件のトランザクションを含む」「$1件のアカウントを表示」.

Which counter to use:

| Thing                                    | Counter              | Evidence / note                                                                                                                                |
| ---------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| calls, transactions, approvals, accounts | 件                   | MM 「$1件のトランザクション」「$1件のアカウント」                                                                                              |
| distinct tokens, wallets                 | 個 / 種類            | MM 「$1個のトークン」「$1個のウォレット」. 種類 when counting kinds of token.                                                                  |
| repetitions                              | 回                   | bitbank 「1回の取引で解除できる」                                                                                                              |
| checklist items                          | 点                   | bitFlyer 「以下 3点のご確認」                                                                                                                  |
| NFTs                                     | 点 (art items) or 個 | unverified. No wallet evidence was found. 枚 suits card-like collectibles but sounds odd for general NFTs. Default to 個 and ask the reviewer. |
| steps                                    | ステップ1 / 手順1    | ethereum.org ja 「ステップ1:」                                                                                                                 |

**Amounts are not counted.** Write 「100 USDT」, never 「USDTを100個」. Keep the order amount → symbol: 「100 USDTを送付します」. For bounds, write 「最大 {amount}」 or 「{amount}まで」, and 「{amount}以上」 or 「最低 {amount}」.

**Plural.** Intl.PluralRules('ja') has only the category `other` (checked in Node 22, ICU 78). One template serves every n, including 0 and 1. For n = 0, prefer a dedicated string (「呼び出しはありません」) over 「0件の呼び出し」.

**Slot values with real data (#11).**

- `Permit2` → 「Permit2がこのアカウントのUSDTを無制限に動かせるよう承認します。」
- `0x8c79…b9A9` → 「0x8c79…b9A9がこのアカウントのUSDTを無制限に動かせるよう承認します。」 This is grammatical, but a bare hex before が is hard to scan. Render the value as a chip, or add a noun: 「アドレス 0x8c79…b9A9 が」. Inside a noun phrase like this, a space next to the hex is acceptable: the address is set off like code.
- Token names with spaces or Japanese names (「テザー」) need no change.

**Revert reason (#12).** `{reason}` stays verbatim English inside 「」, introduced by 理由：. Do not translate it, and do not let a particle attach to the English. Put it last: 「…失敗します（理由：「Min return not reached」）。」

**Verbs for money must not drift.** 承認します (approve), 取り消します (revoke), 送付します (send). Never 許可します for an ERC-20 approve in the AI sentence: the glossary word must match the card.

## 5. Typography and formatting

**Punctuation.** Use full-width 。、？！：（） in Japanese text. Use 「」 for quotes and 『』 for a quote inside a quote. Never use “ ” in Japanese prose (zh uses “ ”; do not copy it). Japanese ends a quoted sentence with 」。; omit 。 when the quote ends the label. Use half-width ( ) only inside Latin runs (「EIP-712 (typed data)」 should be avoided altogether).

**Spacing between Japanese and Latin/digits.** The majority of products write no space (counts in §2). bitFlyer and parts of Coincheck insert spaces, inconsistently.

Decision:

- (1) Disable Elume's zh auto-spacer for ja.
- (2) Write no space in source strings: 「Permit2に」「USDTを」「EIP-712の」.
- (3) Keep one half-width space between a number and a unit symbol: 「0.005 ETH」「100 USDT」. bitFlyer and MM 「$1 $2以上」 both do this.
- (4) Set slot values (addresses, symbols, hashes) apart visually with a chip or <code> style (small padding), not with literal spaces. CSS `text-autospace` would also do this, but browser support was not verified.

**Numbers.** Use half-width digits and comma grouping 1,234,567.891 (Intl ja-JP gives exactly this). Never use 万 / 億 for token amounts, because they lose precision. Intl compact gives 「1.2億」, which is acceptable only for fiat totals, and Elume shows none. Keep decimals exact. Never round an approval amount.

**Dates and times.**

- Long form: 「2026年11月22日 22:05」 (Intl ja-JP dateStyle long + timeStyle short gives exactly this).
- Compact form: 「2026/11/22 22:05」.
- Clock: 24-hour. Japanese UIs rarely use 午前/午後 for timestamps.
- Time zone: format in the browser's zone and name it. If the zone is Asia/Tokyo, write 「2026年11月22日 22:05（日本時間）」. Otherwise use the Intl long name, e.g. 「2026/11/22 14:05（中央ヨーロッパ標準時）」.
- Do not assume JST: Japanese-speaking users abroad exist.
- Relative time from Intl: 「3 分前」, which Intl outputs with a space (U+0020) between digit and kanji. Either strip it or write the string yourself: 「3分前」.

**Units.** Write 「Gwei」 in Latin. Seconds and minutes: 「30秒」「5分」 (MM 「$1秒」).

**Line breaking.**

- Set lang="ja" on the root (or on the ja subtree).
- Set `line-break: strict` for 禁則処理: no 。、」 at line start, no 「 at line end.
- Keep `word-break: normal`. Do NOT use keep-all: Japanese has no spaces, so keep-all creates unbreakable runs that overflow.
- Set `overflow-wrap: anywhere` on hashes, addresses and call data.
- Coincheck and bitbank both compute `word-break: normal` and `line-break: auto` (checked in the browser).

**Fonts.**

- Coincheck stack: `Helvetica, "Hiragino Sans", "Hiragino Kaku Gothic Pro", "Yu Gothic Medium", YuGothic, Meiryo, sans-serif`.
- bitbank stack: `"Open Sans", "Noto Sans JP", sans-serif`.
- Recommended stack: `"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Yu Gothic", YuGothic, Meiryo, "Noto Sans JP", sans-serif`, with a Latin face first if the design needs one.
- Use "Yu Gothic Medium" rather than Regular on Windows (Regular renders thin).
- Han glyphs: if `lang` is not ja, Chrome and Android (Noto Sans CJK) may pick SC or TC shapes for 直, 骨, 化, 角 and similar. Japanese readers notice this immediately. lang="ja" is mandatory. Coincheck ships `lang=""`, which is a bad example.

**Emphasis.** Use bold, not italics: Japanese fonts have no true italic. No ALL CAPS equivalent. Avoid ※ overuse; one ※ note per block is idiomatic (bitFlyer uses ※).

## 6. Sensitivities

- **Colour.** Japanese exchanges use green for up and red for down: Coincheck +2.4% rgb(0,207,181), −0.17% rgb(238,46,107) (checked in the browser). This is the opposite of Korea and China. Elume must not use red/green as a verdict signal anyway. Use neutral colours for grades.
- **Gambling and hype.** Avoid 一攫千金、億り人、爆上げ、ギャンブル、儲かる. Japanese regulators treat crypto marketing strictly (§7).
- **あなた / 君.** Avoid both (see §1). Avoid the imperative 〜しろ. Use 〜してください only for real instructions ("paste the request"). Never use it to steer a signing decision.
- **Over-politeness.** Avoid させていただきます chains and 〜でございます. They read as a call centre, not a tool.
- **Place names and politics.** Elume shows no maps. If a region list ever appears, avoid disputed-name issues (日本海 / 竹島). The zh copy's 「北京时间」 must become the user's zone (see §5).
- **What does not carry over from en/zh.**
  - zh 大白话 has no Japanese equivalent; use ひとことで言うと.
  - zh 你 has no Japanese equivalent; drop the subject.
  - zh “ ” becomes 「」.
  - The zh space rule does not apply.
  - The English "You approve…" sentence becomes subject-less.
  - The English two-sentence tagline rhythm ("Explain… Show…") sounds like slogans if translated literally. Japanese taglines usually take one 体言止め phrase.
- **Numbers.** 4 (し) and 9 (く) are mildly unlucky. This does not matter for real data. Do not pick them for decorative example amounts on the landing page.
- **Scam vocabulary.** Do not label anything 詐欺 (fraud) or 悪質 (malicious). MM does (「悪質なトランザクション」, which is the security vendor's verdict), but Elume does not.

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

**Context.**

- Elume is not a 暗号資産交換業者 (registered crypto-asset exchange) and gives no investment advice. Its copy must not look like either.
- 投資助言・代理業 (investment advice) requires registration under 金融商品取引法. 景品表示法 forbids claims that mislead about quality (優良誤認).
- The exchange self-regulatory rules of JVCEA bind members, not Elume, but they show what a Japanese reader perceives as risky. JVCEA 「暗号資産交換業に係る勧誘及び広告等に関する規則」 第8条 says: 「不確実な事項について断定的判断を提供し、又は確実であると誤解させるおそれがあることを告げ、又は表示して取引の勧誘を行ってはならない。」 (https://jvcea.or.jp/cms/wp-content/themes/jvcea/images/pdf/B06_jvcea20200925.pdf, 2020-09-25 version; check for a newer one).
- The FSA crypto page notes new intermediary rules from 令和8年6月1日 (https://www.fsa.go.jp/policy/virtual_currency02/index.html). Whether further 2026 changes (e.g. crypto under 金商法) affect tools like Elume was not verified.

**Words to avoid, with replacements.**

| Avoid                                | Why                                              | Write instead                                                              |
| ------------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------- |
| 安全です / 安心 / 問題ありません     | verdict; 優良誤認 risk                           | 「この署名で起きること：」 then the facts                                  |
| 危険です / 詐欺 / 悪質               | verdict; possible defamation of a contract owner | 「無制限の承認です。取り消すまで有効です。」 (state the effect)            |
| 保証します / 必ず / 確実に / 100%    | 断定的判断                                       | 「シミュレーションでは〜になりました。実際の結果と異なる場合があります。」 |
| おすすめ / 〜すべき / 〜した方がよい | advice                                           | omit, or 「判断の材料として、次の点を示します。」                          |
| 投資 / 利益 / 儲け                   | investment framing                               | not needed in Elume                                                        |
| 公式 / 正規 (for a token name)       | Elume cannot verify this                         | 「トークン自身の申告による名称」                                           |

**Natural ways to say "Elume does not tell you whether to sign".**

- Landing: 「署名してよいかどうかは判断しません。何が起きるのか、その後に何ができるようになるのか、何がわからないのかを示します。」
- Short footer: 「Elumeは判断をしません。事実と根拠を示します。」
- Near the AI line: 「AIが書いた説明です。誤りを含むことがあります。Elumeが確認した内容はカードに示しています。」
- For simulation, copying MM's model sentence: 「シミュレーションの結果であり、実際の結果を保証するものではありません。」
- For undetermined: 「判定できませんでした。」 Never use 「該当なし」, because unknown is not none.
- For the decision itself, if a sentence is needed: 「署名するかどうかはご自身で判断してください。」 This echoes the familiar 「投資判断はご自身で」 formula (Binance Japan: 「投資判断についてはお客様が単独で責任を負う」). Use it at most once: repeated, it reads as a liability shield.

## 8. The 12 sample strings

Strings are written without CJK–Latin spaces (§5). Slot values are shown in code style where a chip would render.

| #   | English                                                                                     | Japanese                                                                                                                   | Confidence  | Note                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | Footer: 「署名する内容を読み解き、実際に何が起きるかを示します。」 h1: 「署名する前に、中身を知る。」                      | medium      | One nominal-ending phrase for the h1 is the Japanese tagline habit. A reviewer may prefer 「何に署名するのか、わかるように。」                                                     |
| 2   | Content (What you are signing)                                                              | 内容（署名する内容）                                                                                                       | high        |                                                                                                                                                                                    |
| 3   | With                                                                                        | 相手                                                                                                                       | high        | MM uses 相手 for "Interacting with"                                                                                                                                                |
| 4   | Simulated (mined: Re-run)                                                                   | シミュレーション（確定済みの場合：再実行）                                                                                 | medium      | 「試算」 was rejected (financial-estimate tone). A label may need 結果: 「シミュレーション結果」.                                                                                  |
| 5   | Later                                                                                       | その後 (long form: 「署名後も残ること」)                                                                                   | medium      | 「今後」 is also possible. 「以後」 is stiff.                                                                                                                                      |
| 6   | Fact                                                                                        | 事実                                                                                                                       | high        |                                                                                                                                                                                    |
| 7   | Simulation                                                                                  | シミュレーション                                                                                                           | high        | Same word as row 4, as in zh                                                                                                                                                       |
| 8   | Claim                                                                                       | 申告                                                                                                                       | low         | Alternatives 「第三者情報」「自己申告」. 主張 is too adversarial.                                                                                                                  |
| 9   | Inference                                                                                   | 推定                                                                                                                       | medium      | 推論 sounds academic; 推測 sounds like guessing                                                                                                                                    |
| 10  | unlimited                                                                                   | 無制限                                                                                                                     | high        | Never 無期限                                                                                                                                                                       |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | 「`Permit2`がこのアカウントの`USDT`を無制限に動かせるよう承認します。取り消すまで有効なままです。」                        | medium      | No inflection for any value. With `0x8c79…b9A9`, write 「アドレス 0x8c79…b9A9 が」. 「このアカウントの」 replaces "your". Dropping it is also natural if the card shows the owner. |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | 「現在のチェーンの状態でシミュレーションすると、このトランザクションは失敗します（理由：「`Min return not reached`」）。」 | medium-high | The reason stays verbatim English in 「」. 失敗します is a plain fact; do not soften it to 失敗する可能性があります.                                                               |

## 9. Open questions for the native reviewer

1. Claim = 申告? Or 第三者情報 / 自己申告 / 表明? It must cover a token's own name, a registry entry and a source channel.
2. "Later" row: その後, 今後 or 署名後? It must also fit an already-mined transaction.
3. NFT counter: 個, 点 or 枚? Is there a wallet or marketplace convention (OpenSea ja, Coincheck NFT)? Unverified.
4. ナンス or ノンス? MM uses ナンス. Which do Japanese explorers or wallet docs use?
5. Spender label 承認先: natural, or does a Japanese wallet already have a better word than MM's 使用者?
6. Does 「このアカウントの」 sound stiff in the AI sentence? Is dropping ownership entirely better?
7. Is a space next to a hex address acceptable inside an otherwise space-free sentence?
8. Tagline: one phrase or two sentences? Should it use 署名 or サイン in marketing copy?
9. Does Elume, as a free-plus-points service, need any 特定商取引法 page in Japanese? (Legal, out of scope for copy, but affects the plan and point-pack pages.)
