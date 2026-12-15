# Русский (ru) — Elume style guide

Research date: 2026-11-22. Quotes were fetched on that date from the URLs given. Pages that showed
English body text under a Russian shell are named as such and not used as Russian evidence.

## 0. Summary for the writer (10 lines max)

1. Address the reader as **вы**, lowercase mid-sentence. "Вы" is capitalised only at the start of a sentence (or in a personal letter). All products checked do this.
2. Write for **all Russian readers**, not for Russia: Ukraine, Kazakhstan, Belarus, the Baltics, Israel, the Caucasus, Central Asia and the diaspora. Never assume ₽, Moscow time, Russian regulators, Russian banks or Russian legal terms ("цифровая валюта").
3. Latin tokens (Permit2, USDT, 0x8c79…b9A9) are **indeclinable**. Put a Russian head noun in front to carry the case: «контракту Permit2», «адресу 0x8c79…b9A9», «токены USDT».
4. Plurals have one/few/many (+ other for fractions): 1 вызов · 2 вызова · 5 вызовов · 1,5 вызова. For counts, prefer the label pattern «Вызовов: 5», which never needs agreement.
5. Do not let an inserted value be the subject of a past-tense verb or participle (its gender is unknown). Make a Russian noun the subject: «Контракт Permit2 получит…», «Сообщение подписано».
6. Numbers: 1 234,5 (NBSP U+00A0 as group separator; Intl ru does this). Dates: 22 ноября 2026 г., 22:05 in the reader's own zone, with the offset. Quotes: «ёлочки», with „лапки“ inside.
7. **Write ё consistently** (кошелёк, отзовёте, всё). Mixed use (common in the market) is the worst option.
8. Key terms: подписать · разрешение на списание · без ограничений · отозвать разрешение · смарт-контракт · кошелёк · сид-фраза (фраза для восстановления) · комиссия сети / газ · транзакция · хеш транзакции · обозреватель блоков.
9. No-verdict line: «Elume не говорит, подписывать или нет. Решение за вами.» Never use безопасно / гарантия / надёжно / мошенничество as labels.
10. Language menu: «Русский», no flag.

## 1. Register and form of address

**Decision: вы, lowercase.** Use the polite plural throughout: imperatives in -те («Проверьте», «Отзовите»), possessive «ваш».
Capitalised «Вы» mid-sentence is a convention of personal letters and of formal correspondence with one
addressee. In UI text it reads as bureaucratic or as a machine translation. Never use «ты»: no wallet or
exchange checked uses it, and in money matters it reads as a game or as a scam.

Evidence (verbatim):

- Revoke.cash RU: «Если вы даете смарт-контракту разрешение тратить ваши токены, он может потратить их в любой момент.» Capital «Вам» appears only at the start of a sentence: «Вам все равно следует обязательно отозвать доступы…» — https://revoke.cash/ru/learn/approvals/what-are-token-approvals, https://revoke.cash/ru
- MetaMask RU help: «вы полностью контролируете свой кошелек и активы в нем» · «Никогда не сообщайте свою SRP или закрытые ключи никому, даже команде MetaMask» — https://support.metamask.com/ru/start/user-guide-secret-recovery-phrase-password-and-private-keys/
- Trust Wallet RU: «Каждый раз, когда вы подключаете кошелёк к dApp, вы выдаёте разрешения на токены (approvals)» — https://trustwallet.com/ru/blog/company/kak-kontrolirovat-i-otzyvat-razresheniya-tokenov-v-trust-wallet
- Bybit RU help: «Да, вы можете вывести доступные средства с аккаунта финансирования…» — https://www.bybit.com/ru-RU/help-center/article/FAQ-Crypto-Withdrawal
- ethereum.org RU: «Вам придется заплатить комиссию за транзакцию, чтобы отмена прошла успешно.» — https://ethereum.org/ru/guides/how-to-revoke-token-access/

Rules for writing in вы:

- Use infinitive buttons, as Russian UIs do: «Подписать», «Отозвать», «Проверить» (MetaMask RU: «Подписать», «Подтвердить»).
- Elume refers to itself in the third person («Elume показывает…») or uses impersonal constructions («Симуляция показала…»). Use no corporate «мы» on the card. «Мы» is fine on pricing and account pages.
- «Пожалуйста» belongs only to real requests. Do not use it as filler.

## 2. How trusted products in this market write

| Source                                                                                                                                                                                                       | Observed (verbatim)                                                                                                                                                                                                                                                                                                                                                                                                      | Copy                                                                                                 | Avoid                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MetaMask extension RU UI strings, `app/_locales/ru/messages.json` (https://raw.githubusercontent.com/MetaMask/metamask-extension/main/app/_locales/ru/messages.json)                                         | «Запрос подписи» · «Запрос на вход» · «Отозвать разрешение» · «Лимит расходов» · «Неограничено» · «Комиссия сети» · «Цена газа (Гвей)» · «Прогнозируемые изменения» · «Закрытый ключ» · «Секретная фраза для восстановления» · «Получатель» · «Смарт-счет» · «URL обозревателя блоков»                                                                                                                                   | «Отозвать разрешение», «Запрос подписи», «Комиссия сети»                                             | Errors to avoid: spender rendered as «отправителю» («Вы даете отправителю разрешение…»); nonce as «Одноразовый код»; «Эта транзакция, скорее всего, не удастся» (clumsy); «Смотреть 1$ на Etherscan» (broken placeholder); «Stake» untranslated; «обозреватель блоков» and «проводник блоков» both used |
| MetaMask RU help (https://support.metamask.com/ru/…)                                                                                                                                                         | «Секретная фраза для восстановления (СФВ)» · «также известная как seed-фраза» · «закрытые ключи никогда нельзя никому передавать» · «По сути, это комиссия за транзакцию.» · «плату за приоритет»                                                                                                                                                                                                                        | Term set for recovery phrase and keys                                                                | No ё (кошелек, счет). Approvals, revoke and signature articles have English body text (checked: …/how-to-revoke-smart-contract-allowances-token-approvals/, …/what-is-a-token-approval/, …/what-is-a-signature-in-metamask/).                                                                           |
| Trust Wallet RU approvals (URL above)                                                                                                                                                                        | «эти разрешения остаются активными бессрочно» · «Это повод присмотреться внимательнее, а не гарантия.» · «Отозвать разрешение можно в несколько касаний» · disclaimer «Материал носит информационный характер и не является инвестиционной, финансовой или налоговой консультацией.»                                                                                                                                     | Consistent ё; «разрешение»; the "not a guarantee" phrasing is the best model for the no-verdict tone | «Approvals»/«Revoke» left in English as feature names                                                                                                                                                                                                                                                   |
| Trust Wallet RU gas / seed phrase (https://trustwallet.com/ru/blog/academy/chto-takoe-komissiya-za-gaz-v-kriptovalyutakh, https://trustwallet.com/ru/blog/academy/chto-takoe-sid-fraza-i-pochemu-ona-vazhna) | «Каждый раз, когда в блокчейне происходит транзакция, взимается небольшая плата — комиссия за газ.» · «Сид-фраза — это последовательность из 12–24 случайно сгенерированных слов» · «Её также называют фразой восстановления или мнемонической фразой» · «Поддержка, сотрудники и партнёры Trust Wallet никогда не попросят у вас сид-фразу.» · «из фиксированного списка в 2 048 слов» · «Опубликовано 19 авг. 2026 г.» | «сид-фраза», «приватные ключи», «комиссия за газ», en dash ranges, ё                                 | —                                                                                                                                                                                                                                                                                                       |
| Revoke.cash RU (https://revoke.cash/ru, …/learn/approvals/how-to-revoke-token-approvals)                                                                                                                     | «Просматривайте и отзывайте одобрения токенов» · «Апрувы токенов (token approvals) используются для того, чтобы дать смарт-контракту разрешение тратить ваши токены от вашего имени.» · «адрес расходующего и количество токенов» · «Неограниченные разрешения (Unlimited approvals)» · «блокчейн-обозреватель»                                                                                                          | «разрешение тратить … от вашего имени»; «неограниченные разрешения»                                  | Community slang: «апрув», «апрувнуть», «скамер», «тратящего». Mixed ё («объём», «крадёт», but «кошелек»).                                                                                                                                                                                               |
| ethereum.org RU (https://ethereum.org/ru/guides/how-to-revoke-token-access/)                                                                                                                                 | «Часто такие платформы просят у пользователя разрешение на расходование **неограниченного количества токенов**» · «одобрять только то, что вам нужно, или регулярно отзывать доступ» · «все контракты, которым разрешен доступ к вашим токенам, и их лимит трат»                                                                                                                                                         | Plain, neutral register                                                                              | «лимит трат» (awkward)                                                                                                                                                                                                                                                                                  |
| Binance Academy RU glossary (https://www.binance.com/ru/academy/glossary/smart-contract)                                                                                                                     | «Смарт-контракты — это самоисполняющиеся контракты в некоторых блокчейн-сетях» · «Обновлено Sep 17, 2026»                                                                                                                                                                                                                                                                                                                | «смарт-контракт»                                                                                     | An English date inside Russian UI. No ё («еще», «за счет»).                                                                                                                                                                                                                                             |
| Binance RU footer (https://www.binance.com/ru/academy/articles/…)                                                                                                                                            | «Стоимость ваших инвестиций может снизиться или вырасти… Вы несете полную ответственность за свои инвестиционные решения»                                                                                                                                                                                                                                                                                                | —                                                                                                    | An exchange risk boilerplate that does not fit Elume                                                                                                                                                                                                                                                    |
| Bybit RU help (URL above)                                                                                                                                                                                    | «аккаунт финансирования» · «ожидает подтверждения в блокчейне» · «Введённая сумма вывода» next to «обновленных токенов»                                                                                                                                                                                                                                                                                                  | «аккаунт»                                                                                            | Mixed ё                                                                                                                                                                                                                                                                                                 |
| OKX Web3 RU (https://web3.okx.com/ru/learn/detect-scams-to-keep-web3-secure)                                                                                                                                 | Shell is Russian («Опубликовано 29 окт. 2024 г.»), body is English                                                                                                                                                                                                                                                                                                                                                       | Date format                                                                                          | Not usable as a terminology source                                                                                                                                                                                                                                                                      |

Not usable or not available: Etherscan has no Russian UI (no language selector on https://etherscan.io/ as of
2026-11-22). A Tonkeeper Russian help page was not fetched; the search summary of its help centre (a seed of
24 words that the team cannot recover) is _unverified_ and not quoted. Garantex is deliberately not cited
(sanctioned exchange; not a model).

Takeaways:

- Wallet-grade Russian is neutral and explanatory. It uses «разрешение» for allowance and «отозвать» for revoke.
- Elume should be **more consistent than the market**: one term per concept, consistent ё, and no slang («апрув»).

## 3. Glossary

Marks: **EN** = keep Latin form · **TR-lit** = transliterate into Cyrillic · **TRANS** = translate.
MM = MetaMask RU UI, TW = Trust Wallet RU, RC = Revoke.cash RU, EO = ethereum.org RU.

| Concept                          | Term                                                        | Mark           | Rejected alternatives and why                                                           | Evidence                                                                                |
| -------------------------------- | ----------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| sign (verb)                      | подписать / подписывать                                     | TRANS          | —                                                                                       | MM «Подписать»                                                                          |
| signature                        | подпись                                                     | TRANS          | —                                                                                       | MM «Запрос подписи»                                                                     |
| signer                           | подписант                                                   | TRANS          | подписывающий (heavy participle)                                                        | standard legal/business word; UI use unverified                                         |
| signature request                | запрос подписи                                              | TRANS          | запрос на подпись (acceptable)                                                          | MM                                                                                      |
| approve (allowance)              | разрешить (кому) тратить / списывать                        | TRANS          | одобрить (MM uses it, but it implies approving of something); апрувнуть (slang)         | RC, TW, EO                                                                              |
| approval / allowance             | разрешение (на списание токенов); cap = лимит               | TRANS          | одобрение (MM, RC home); доступ (RC: too vague)                                         | TW «разрешения токенов»; MM «Лимит расходов»                                            |
| unlimited                        | без ограничений; adjective: неограниченное (разрешение)     | TRANS          | безлимитный (telecom slang); бессрочный (means _no expiry_, a different fact)           | EO «неограниченного количества»; MM «Неограничено»                                      |
| up to / at most                  | до {amount} · не более {amount}                             | TRANS          | —                                                                                       | —                                                                                       |
| at least                         | не менее {amount}                                           | TRANS          | минимум (acceptable in labels)                                                          | —                                                                                       |
| about (≈)                        | около {amount} · ≈ {amount}                                 | TRANS          | примерно (fine in prose)                                                                | —                                                                                       |
| revoke                           | отозвать разрешение                                         | TRANS          | отменить (that means _cancel a transaction_); удалить (MM «Удалить разрешение», weaker) | MM, TW, EO                                                                              |
| spender                          | уполномоченный адрес; in prose «кому вы разрешаете тратить» | TRANS          | расходующее лицо (MM: legalese); отправитель (MM: wrong); тратящий (RC: slang)          | MM, RC                                                                                  |
| recipient                        | получатель                                                  | TRANS          | —                                                                                       | MM                                                                                      |
| sender                           | отправитель                                                 | TRANS          | —                                                                                       | —                                                                                       |
| owner                            | владелец                                                    | TRANS          | —                                                                                       | —                                                                                       |
| operator                         | оператор                                                    | TRANS          | —                                                                                       | —                                                                                       |
| contract / smart contract        | контракт / смарт-контракт                                   | TRANS/TR-lit   | умный контракт (calque, rare)                                                           | all sources                                                                             |
| call (noun)                      | вызов                                                       | TRANS          | звонок (a phone call)                                                                   | RC «вызовом функции»                                                                    |
| function                         | функция                                                     | TRANS          | —                                                                                       | RC                                                                                      |
| call data                        | данные вызова (calldata)                                    | TRANS + EN     | —                                                                                       | MM «Данные»                                                                             |
| simulate                         | симулировать / смоделировать                                | TRANS          | —                                                                                       | —                                                                                       |
| simulation                       | симуляция                                                   | TRANS          | моделирование (acceptable; longer)                                                      | MM RU setting: «оценить изменения баланса транзакций и подписей»                        |
| re-run                           | повторный прогон                                            | TRANS          | перезапуск (implies sending again)                                                      | —                                                                                       |
| test run                         | тестовый прогон                                             | TRANS          | —                                                                                       | —                                                                                       |
| fact (grade)                     | Факт                                                        | TRANS          | —                                                                                       | §8                                                                                      |
| claim (grade)                    | Заявление                                                   | TRANS          | Утверждение (alternative); Претензия (means _complaint_)                                | §8                                                                                      |
| inference (grade)                | Предположение                                               | TRANS          | **Вывод** (also means _withdrawal_ in crypto: «вывод средств»); Умозаключение (stiff)   | Bybit «вывод средств»                                                                   |
| undetermined / inconclusive      | не удалось определить / неясно                              | TRANS          | нет (means _none_, a different fact)                                                    | —                                                                                       |
| not modelled                     | не моделируется                                             | TRANS          | не поддерживается (means _not supported_)                                               | —                                                                                       |
| verified / checked               | проверено                                                   | TRANS          | подтверждено (means _confirmed on chain_)                                               | —                                                                                       |
| "node says"                      | по данным узла (не доказано)                                | TRANS          | нода (slang)                                                                            | —                                                                                       |
| batch of calls                   | пакет вызовов                                               | TRANS          | батч (slang)                                                                            | RC «Пакетный отзыв»                                                                     |
| user operation                   | пользовательская операция (UserOperation)                   | TRANS + EN     | —                                                                                       | unverified                                                                              |
| smart account                    | смарт-аккаунт                                               | TR-lit         | смарт-счёт (MM; a bank-account flavour)                                                 | MM «Смарт-счет»                                                                         |
| account                          | аккаунт                                                     | TR-lit         | счёт (MM; reads as a bank account)                                                      | Bybit «аккаунт»                                                                         |
| address                          | адрес                                                       | TRANS          | —                                                                                       | —                                                                                       |
| delegate / delegation (EIP-7702) | делегировать / делегирование (авторизация EIP-7702)         | TR-lit         | —                                                                                       | unverified                                                                              |
| order / fill                     | ордер / исполнение                                          | TR-lit / TRANS | заявка (the stock-exchange term; acceptable)                                            | Bybit «ордера на покупку или продажу»                                                   |
| permit (Permit2)                 | подпись Permit2                                             | EN + TRANS     | пермит                                                                                  | —                                                                                       |
| typed data                       | структурированное сообщение (EIP-712)                       | TRANS          | типизированные данные (dev-speak)                                                       | unverified                                                                              |
| message (personal_sign)          | сообщение                                                   | TRANS          | —                                                                                       | MM «Сообщение»                                                                          |
| raw signature                    | подпись произвольных данных (eth_sign)                      | TRANS          | сырая подпись (slang)                                                                   | unverified                                                                              |
| gas                              | газ                                                         | TRANS          | —                                                                                       | MM, TW, EO                                                                              |
| network fee                      | комиссия сети                                               | TRANS          | плата за газ (MM help; fine in prose)                                                   | MM «Комиссия сети»; TW «сетевая комиссия»                                               |
| gas price                        | цена газа                                                   | TRANS          | —                                                                                       | MM                                                                                      |
| nonce                            | nonce                                                       | EN             | одноразовый код (MM; misleading)                                                        | —                                                                                       |
| block                            | блок                                                        | TRANS          | —                                                                                       | —                                                                                       |
| mined / confirmed                | подтверждена / включена в блок                              | TRANS          | смайнена (slang; inaccurate for PoS)                                                    | Bybit «ожидает подтверждения в блокчейне»                                               |
| transaction                      | транзакция                                                  | TR-lit         | операция (too generic)                                                                  | all sources                                                                             |
| transaction hash                 | хеш транзакции                                              | TR-lit         | хэш (common, non-standard spelling); TxID (fine in parentheses)                         | MM «ID транзакции»                                                                      |
| receipt                          | квитанция (receipt)                                         | TRANS + EN     | чек                                                                                     | unverified                                                                              |
| block explorer                   | обозреватель блоков                                         | TRANS          | проводник блоков (MM, inconsistent); эксплорер (slang)                                  | MM «обозревателя блоков»; RC «блокчейн-обозреватель»                                    |
| wallet                           | кошелёк                                                     | TRANS          | —                                                                                       | TW «кошелёк»                                                                            |
| seed / recovery phrase           | сид-фраза (фраза для восстановления)                        | TR-lit + TRANS | мнемоника (dev-speak)                                                                   | TW; MM «секретная фраза для восстановления»                                             |
| private key                      | приватный ключ                                              | TR-lit         | закрытый ключ (MM; correct, more academic). Pick one.                                   | TW «приватные ключи»; MM «закрытый ключ»                                                |
| network / chain                  | сеть                                                        | TRANS          | чейн (slang)                                                                            | MM «Сеть»                                                                               |
| native coin                      | нативная монета сети (например, ETH)                        | TR-lit + TRANS | —                                                                                       | TW «нативного токена»                                                                   |
| token                            | токен                                                       | TR-lit         | —                                                                                       | —                                                                                       |
| NFT / collection                 | NFT / коллекция                                             | EN / TRANS     | НФТ                                                                                     | RC                                                                                      |
| swap                             | обмен                                                       | TRANS          | своп (MM block explorer action; slang)                                                  | MM «Обменять»                                                                           |
| send / transfer                  | отправить / перевод                                         | TRANS          | —                                                                                       | MM «Отправить»                                                                          |
| receive                          | получить                                                    | TRANS          | —                                                                                       | MM                                                                                      |
| deposit                          | внести (в протокол) / депозит                               | TRANS          | —                                                                                       | OKX Web3 RU «вносите в стейкинг»                                                        |
| borrow                           | взять заём                                                  | TRANS          | —                                                                                       | —                                                                                       |
| stake                            | застейкать → use «внести в стейкинг»                        | TRANS          | застейкать (slang)                                                                      | OKX Web3 RU shell «Предоставляйте ликвидность или вносите в стейкинг» (web3.okx.com/ru) |
| sign in (with a wallet)          | войти через кошелёк                                         | TRANS          | залогиниться                                                                            | MM «Вход через»                                                                         |
| expires / deadline               | истекает / срок действия                                    | TRANS          | дедлайн                                                                                 | —                                                                                       |
| proxy                            | прокси-контракт                                             | TR-lit         | —                                                                                       | —                                                                                       |
| implementation                   | контракт реализации (implementation)                        | TRANS + EN     | имплементация                                                                           | unverified                                                                              |
| verified source code             | верифицированный исходный код                               | TR-lit         | проверенный (ambiguous with Elume's own "checked")                                      | —                                                                                       |
| descriptor (ERC-7730)            | файл описания (ERC-7730)                                    | TRANS          | дескриптор (acceptable for developers)                                                  | unverified                                                                              |
| token list                       | список токенов                                              | TRANS          | —                                                                                       | —                                                                                       |
| points                           | баллы                                                       | TRANS          | поинты (slang)                                                                          | —                                                                                       |
| plan (subscription)              | тариф / подписка                                            | TRANS          | план (a calque)                                                                         | —                                                                                       |
| top-up / point pack              | пополнение / пакет баллов                                   | TRANS          | —                                                                                       | —                                                                                       |
| AI explanation                   | объяснение ИИ                                               | TRANS          | AI-объяснение                                                                           | —                                                                                       |
| "In plain words"                 | Простыми словами                                            | TRANS          | —                                                                                       | idiomatic                                                                               |
| "Original (English)" mark        | Оригинал (англ.)                                            | TRANS          | —                                                                                       | —                                                                                       |
| Simple / Pro view                | Просто / Подробно                                           | TRANS          | Pro (acceptable as a brand word)                                                        | —                                                                                       |

## 4. Grammar notes for templates with inserted values

### 4.1 Plurals (one / few / many / other)

`Intl.PluralRules('ru')` (checked in Node): 1 → one, 2–4 → few, 0, 5–20 and 11–14 → many, 21 → one, 22 → few, 25 → many, 101 → one, **1.5 → other**.
Fractions take the genitive singular, so "other" usually equals "few".

| Noun       | one (1, 21, 101) | few (2–4, 22) | many (0, 5–20, 25) | other (1,5)    |
| ---------- | ---------------- | ------------- | ------------------ | -------------- |
| вызов      | 1 вызов          | 3 вызова      | 5 вызовов          | 1,5 вызова     |
| байт       | 1 байт           | 32 байта      | 64 байт            | 0,5 байта      |
| адрес      | 1 адрес          | 2 адреса      | 5 адресов          | —              |
| транзакция | 1 транзакция     | 2 транзакции  | 5 транзакций       | 1,5 транзакции |
| шаг        | 1 шаг            | 3 шага        | 7 шагов            | —              |
| балл       | 1 балл           | 3 балла       | 100 баллов         | 0,5 балла      |
| день       | 1 день           | 3 дня         | 30 дней            | 1,5 дня        |

- **байт**: the genitive plural «байтов» is standard, and «байт» is accepted in counting, like «бит». Choose **«байт» after
  numbers** (64 байт), as technical writing does, and «байтов» without a number («несколько байтов»). Reviewer to confirm.
- Token amounts: never decline the symbol. «1 USDT», «5 USDT», «0,5 ETH» are fine because Latin symbols are indeclinable.
- **«все {n} вызова»**: the agreement is correct for few (все 3 вызова) and many (все 5 вызовов). It is awkward for one
  («все 21 вызов»), which educated speakers disagree on. Do not template it. Write «все вызовы ({n})» or the label form «Выполнены все вызовы: {n}».
- **Label pattern solves most cases:** «Вызовов: 5», «Адресов: 1», «Шагов: 3». The genitive plural after a colon is
  standard Russian UI ("Сообщений: 1") and needs no plural rule. Use it in card rows. Use ICU plurals only in sentences.
- ICU form: `{n, plural, one {# вызов} few {# вызова} many {# вызовов} other {# вызова}}`.

### 4.2 Case around inserted names: Latin tokens are indeclinable

Latin-script product names, symbols and hex addresses do not take Russian endings. The **preceding Russian
noun carries the case**:

| Government                                 | Unsafe             | Safe                                                                                 |
| ------------------------------------------ | ------------------ | ------------------------------------------------------------------------------------ |
| разрешить **кому** (dative)                | разрешить Permit2у | разрешить **контракту Permit2** / **адресу 0x8c79…b9A9**                             |
| тратить **что** (accusative)               | тратить ваш USDT   | тратить **ваши токены USDT**                                                         |
| **у кого** (genitive)                      | отозвать у Permit2 | отозвать разрешение **у контракта Permit2**                                          |
| **в** сети (prepositional)                 | в Base             | **в сети Base**                                                                      |
| **до** + genitive                          | до тысяча USDT     | **до 1000 USDT** (fine: the numeral is read in genitive; the symbol is indeclinable) |
| **не менее / не более / около** + genitive | —                  | **не менее 1000 USDT**, **около 0,5 ETH** (same reasoning)                           |

Because every spender is an address, «адресу {spender}» always works. Use «контракту {name}» only when the
code knows it is a contract.

### 4.3 Gender agreement with an inserted noun

The past tense and participles agree in gender: «Permit2 получил/получила/получило?» The gender of an indeclinable foreign name
follows the generic noun it stands for, which code cannot know. Rules:

- Make a Russian noun the grammatical subject: «**Контракт** Permit2 получит право…», «**Адрес** 0x8c79…b9A9 сможет…».
- Status words take Elume-controlled nouns: «Сообщение подписано», «Транзакция подписана», «Подпись: есть».
- Avoid «{word} подписан(а/о)». If needed, use the label pattern: «Статус: подписано» (neuter, impersonal).
- Pronouns referring back to a slot: «он/она/оно» → repeat the noun («этот контракт»).

### 4.4 Aspect

| Situation                                         | Aspect                            | Example                                      |
| ------------------------------------------------- | --------------------------------- | -------------------------------------------- |
| What signing does (pre-sign, general description) | imperfective present              | «Вы разрешаете контракту Permit2 тратить…»   |
| Result if you sign (single future event)          | perfective future                 | «Подписав, вы разрешите…»                    |
| Mined transaction                                 | perfective past                   | «Вы разрешили…», «Разрешение было выдано…»   |
| Until an event                                    | perfective future after «пока не» | «…пока вы его не отзовёте» (not «отзываете») |
| What a revoke transaction does                    | imperfective present              | «Эта транзакция отзывает разрешение»         |
| Ability afterwards                                | «сможет» + perfective infinitive  | «Контракт сможет списать до 1000 USDT»       |

### 4.5 Word order

Russian word order is flexible. Put new information last, so the verdict-free fact lands at the end of the
sentence: «Разрешение действует без ограничения по сумме.» For a slot value at the end, a colon plus a quote is the
safest form: «Транзакция завершится ошибкой: «Min return not reached».»

## 5. Typography and formatting

- **Numbers:** `Intl.NumberFormat('ru')` → «1 234,5», «1 234 567,891», «0,001». The group separator is **U+00A0 NBSP**
  (checked in Node: `31 a0 32 33 34 2c 35`). Four-digit numbers are grouped too by Intl («2 048»; TW writes «2 048 слов»).
  That is acceptable; Russian typography traditionally leaves 4-digit numbers ungrouped. Choose Intl and be consistent.
- **Percent:** Intl gives «25 %» (with NBSP). Russian standards prescribe the space, but many products write «25%». Keep Intl.
- **Amounts:** number + NBSP + symbol: «1000 USDT», «0,5 ETH». Fiat: Intl `ru` gives «12,50 $». Show fiat only in the
  reader's chosen currency. **Never default to ₽.**
- **Dates:** «22 ноября 2026 г., 22:05» (Intl long gives «22 ноября 2026 г. в 22:05», which is also correct). Short: «22 нояб. 2026 г.»
  (TW, OKX RU «29 окт. 2024 г.»). Months are lowercase. Never print English dates («Sep 17, 2026», as Binance does).
- **Time zone:** show the reader's local time with an offset («22:05 (UTC+3)»). Never «МСК» or «по московскому
  времени» unless the reader chose that zone. Russian speakers span UTC+2 to UTC+12 and beyond.
- **Quotes:** «ёлочки» outside, „лапки“ inside: «Ошибка: „Min return not reached“». A quoted English revert reason
  may stay in «» as a marked quote.
- **Dashes:** em dash with spaces for a pause: «Сид-фраза — это…». En dash without spaces for ranges: «12–24 слова». Hyphen in compounds: «смарт-контракт», «сид-фраза».
- **ё:** write it **consistently** (Trust Wallet model: кошелёк, всё, её, отзовёте, партнёры). It is mandatory where
  meaning changes: «все» (all, plural) vs «всё» (everything). The market is mixed: MetaMask, Binance and ethereum.org never use it;
  Revoke.cash and Bybit mix it. Search engines treat е/ё as equal, so ё has no SEO cost.
- **Line breaking:** Russian words are long («неограниченное», «верифицированный»). Use `hyphens: auto` with `lang="ru"`
  (Russian hyphenation is believed to be supported in current Chrome, Firefox and Safari; not tested here, so _verify, especially on Android WebView_). Use NBSP after one-letter
  prepositions and conjunctions in headings («в сети», «к адресу»). Never hyphenate addresses or hashes.
- **Capitalisation:** sentence case everywhere. No Title Case. The language name «русский» is lowercase in prose and «Русский» capitalised in the menu.
- **Abbreviations:** «г.» after a year in full dates; «англ.» in the Original mark; avoid «т. е.» and «т. к.» in card rows.

## 6. Sensitivities

- **Audience is not only Russia.** A large share of readers are in Ukraine, Kazakhstan, Belarus, Uzbekistan, Kyrgyzstan,
  Georgia, Armenia, Azerbaijan, Moldova, the Baltics, Israel, Germany, the US and elsewhere (Binance's RU academy offers
  Русский next to Українська, Қазақша, Azərbaycan, ქართული, Kyrgyz). Write neutral, international Russian.
- **No Russia-specific defaults:** no ₽, no Moscow time, no Сбербанк / Госуслуги / Тинькофф examples, no Russian phone formats,
  no ЦБ РФ or Russian law terms («цифровая валюта» is a Russian legal term; use «криптовалюта», «токены»).
- **War and politics:** no war imagery, military metaphors («атака», «фронт», «оборона» as slogans; «атака» is fine as a
  security term in help text), no Z/V letters styled as symbols, no map examples.
- **Place names:** avoid them in examples entirely. If unavoidable: «Украина» with «в Украине» vs «на Украине» is a
  politically loaded choice, so restructure («пользователи из Украины»). Crimea: never name it or show it on maps, and never
  assign it to a country in a time-zone picker. Display UTC offsets or IANA city names only. «Беларусь» (official), not «Белоруссия».
  «Молдова», «Кыргызстан». Kyiv: avoid naming.
- **Flag:** none. Menu label «Русский» (not «Русский (Россия)», not ru-RU).
- **Sanctions:** do not cite Garantex or other sanctioned services, even as warnings in examples. Use generic examples.
- **Scam vocabulary:** «скам», «скамер», «дрейнер» are common in crypto Russian (Revoke.cash), but they are verdicts and slang.
  Elume describes what a request does; it never labels it.
- **Gambling:** avoid «выигрыш», «удача», «бонус» near points. Points are bought: «Купить баллы», «Пополнить баллы».
- **What does not carry over from English/Chinese:** the English possessive «your USDT» becomes «ваши токены USDT»;
  the zh space rule (Han/Latin) is irrelevant; 大白话 becomes «Простыми словами» (idiomatic, not slangy).
- **Tagline:** see §8 #1. Avoid an imperative slogan with «ты».

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

- **Jurisdiction-neutral:** do not reference Russian, Ukrainian, Kazakh or Belarusian regulators or laws in product copy. The
  Russian legal concept «индивидуальная инвестиционная рекомендация» is Russia-specific. Do not use the Russian boilerplate «не является
  индивидуальной инвестиционной рекомендацией» on the card.
- **Disclaimer convention** (for terms/footer only): Trust Wallet's «Материал носит информационный характер и не является
  инвестиционной, финансовой или налоговой консультацией.» The short form «не является инвестиционной рекомендацией» is
  widely understood across all markets. On the card it would suggest that the card is investment content, so keep it in the footer.
- **Words to avoid** (each is a verdict or a promise): безопасно · безопасный · надёжно · гарантия / гарантированно ·
  без риска · мошенничество / скам (as a label) · опасно · «подписывайте» / «не подписывайте» (as advice) · «не волнуйтесь».
  MetaMask RU «Изменения баланса гарантированы» shows how easily the word slips in. Elume must not use it.
- **Crypto payments for plans:** some Russian-speaking jurisdictions restrict paying for services with crypto. Russia, for example, bans
  digital currency as payment under Federal Law 259-FZ. _Unverified for Elume's payment flow; see §9._

**No-verdict lines (natural Russian):**

- Landing: «Elume никогда не говорит, подписывать или нет.»
- Card footer: «Это не оценка и не совет. Elume показывает, что делает запрос, что он позволит другим и чего не удалось установить. Решение за вами.»
- Short: «Решение за вами.»
- Modelled on Trust Wallet: «Это повод присмотреться внимательнее, а не вердикт.»
- AI line: «Объяснение написал ИИ — оно может быть неточным. На карточке — то, что проверил Elume.»
- Unknown: «Не удалось определить» (never «нет»). «Эффект этого вызова не удалось смоделировать; это не значит, что эффекта нет.»

## 8. The 12 sample strings

| #   | English                                                                                       | Native (ru)                                                                                                                | Confidence | Note                                                                                                        |
| --- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | "Explain what you sign. Show what it does." / h1 "Understand what you sign."                  | «Объясняет, что вы подписываете. Показывает, что это сделает.» / h1 «Понимайте, что подписываете.»                         | medium     | The verb-initial descriptive form avoids «ты» slogans. An alternative h1 is «Поймите, что вы подписываете.» |
| 2   | "Content" (long: "What you are signing")                                                      | «Содержание» (long: «Что вы подписываете»)                                                                                 | medium     | «Суть» is a shorter alternative.                                                                            |
| 3   | "With"                                                                                        | «Другая сторона»                                                                                                           | medium     | «С кем» is shorter but conversational. Covers spender, recipient and operator.                              |
| 4   | "Simulated" (mined: "Re-run")                                                                 | «Симуляция» (mined: «Повторный прогон»)                                                                                    | medium     | —                                                                                                           |
| 5   | "Later"                                                                                       | «После подписи» (mined: «После транзакции»)                                                                                | low        | «Потом» is too colloquial. «Последствия» sounds like a verdict. Native writer to test.                      |
| 6   | "Fact"                                                                                        | «Факт»                                                                                                                     | high       | —                                                                                                           |
| 7   | "Simulation"                                                                                  | «Симуляция»                                                                                                                | high       | —                                                                                                           |
| 8   | "Claim"                                                                                       | «Заявление»                                                                                                                | medium     | Alternative «Утверждение». Avoid «Претензия».                                                               |
| 9   | "Inference"                                                                                   | «Предположение»                                                                                                            | medium     | **Not «Вывод»**: it means _withdrawal_ in crypto UIs.                                                       |
| 10  | "unlimited"                                                                                   | «без ограничений»                                                                                                          | high       | As an adjective with разрешение: «неограниченное».                                                          |
| 11  | "You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it." | «Вы разрешаете контракту Permit2 без ограничений тратить ваши токены USDT; разрешение действует, пока вы его не отзовёте.» | medium     | See below.                                                                                                  |
| 12  | "Simulated on the current chain state, this transaction fails: {reason}."                     | «Симуляция на текущем состоянии сети: транзакция завершается ошибкой «{reason}».»                                          | medium     | Alternative: «По симуляции на текущем состоянии сети эта транзакция не проходит: «{reason}».»               |

#11 with real slot values:

- Contract: «Вы разрешаете **контракту Permit2** без ограничений тратить ваши **токены USDT**; разрешение действует, пока вы его не отзовёте.»
- Address: «Вы разрешаете **адресу 0x8c79…b9A9** без ограничений тратить ваши **токены USDT**; …»
- Capped: «Вы разрешаете **контракту Permit2** тратить **до 1000 USDT** с вашего адреса; …»
- Inflection forced? **No.** The dative sits on «контракту»/«адресу», and the accusative plural on «токены». Permit2, USDT and the
  address stay indeclinable. «тратить» (not «перемещать») matches market usage (RC, EO). Aspect: the present «разрешаете» describes
  what signing does; the perfective future «отзовёте» follows «пока … не».

#12 with a real value: «Симуляция на текущем состоянии сети: транзакция завершается ошибкой „Min return not reached“.»
Here the inner quote uses „лапки“ because the sentence quote marks are «». In the card, where the reason is the only quoted item, use «Min return not reached».
The English revert text stays verbatim as a marked quote. The noun «ошибкой» carries the instrumental case, so the value needs no case.

## 9. Open questions for the native reviewer

1. Row label #5 "Later": «После подписи», «В дальнейшем» or «Что останется»? Is it short enough for a card row?
2. «Заявление» vs «Утверждение» for Claim; «Предположение» vs «Толкование» for Inference.
3. «приватный ключ» (Trust Wallet, common) vs «закрытый ключ» (MetaMask, academic). Pick one.
4. «уполномоченный адрес» for spender: is it natural, or is a verb phrase («кому разрешено тратить») always better in the UI?
5. «аккаунт» vs «счёт» for an Ethereum account / smart account.
6. «64 байт» vs «64 байтов» in a technical card.
7. «ордер» vs «заявка» for limit orders (exchange users vs stock-market readers).
8. Is full ё acceptable to the owner (it is consistent with Trust Wallet, but most of the market omits it)?
9. Tagline: are descriptive third-person verbs natural, or should it be an infinitive form («Понять, что подписываешь» uses ты, so it is rejected)?
10. Legal: can plans or point packs be paid in crypto for readers in Russia, Belarus or Kazakhstan? (Russia's 259-FZ ban on paying with digital currency is a known constraint; check the others.)
11. Android WebView hyphenation for Russian (unverified).
