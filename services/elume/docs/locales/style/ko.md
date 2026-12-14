# 한국어 (ko) — Elume style guide

## 0. Summary for the writer (10 lines max)

1. Register: 해요체 for UI sentences and the AI sentence. Nominal endings (명사형) for labels, card cells and headings (「서명 요청」「무제한」「철회 전까지 유효」). 합쇼체 only for terms, policy and formal notices.
2. Never write 당신. Drop the subject; use 내 for ownership (「내 USDT」, as MetaMask does with 「내 계정」). Avoid 귀하, 고객님, 회원님 in product UI.
3. The particle problem: 은/는, 이/가, 을/를, 와/과, (으)로, 이에요/예요 depend on the last sound of the inserted value. Latin and digits are read aloud, so this cannot be predicted reliably. Rule: restructure so that a fixed Korean noun carries the particle (「Permit2 컨트랙트가」「USDT 토큰을」「{network} 네트워크로」), or use particles that never alternate (에, 에게, 에서, 의, 도, 만, 까지).
4. Fixed money terms: approve = 승인, allowance = 승인 한도, unlimited = 무제한 (never 무기한), revoke = 승인 철회, transaction = 트랜잭션 (거래 means a trade), fee = 네트워크 수수료 / 가스비.
5. 가상자산 is the legal term (가상자산이용자보호법) and what Bithumb, Coinone and Korbit (now 디지털엑스) use. Upbit says 디지털 자산; MetaMask ko says 암호화폐. Elume should mostly say 토큰 / 자산, and 가상자산 when generic. Use 코인 only in 「네이티브 코인」.
6. Spacing follows 띄어쓰기. A particle attaches directly to Latin (「USDT를」). Turn OFF the zh CJK–Latin auto-spacer for ko: it would produce 「USDT 를」, which is wrong.
7. Numbers: comma grouping for every token amount. Never use 만/억 for amounts (Bithumb uses 조/억 only for market caps).
8. Dates: 「2026. 11. 22. 22:05」, 24-hour. Exchanges write 「2026.11.22」. Write 「한국 시간」 only when the zone is Asia/Seoul. Do not rely on Intl dayPeriod (오후 vs PM differs by engine).
9. CSS: lang="ko", `word-break: keep-all` for prose, `overflow-wrap: anywhere` for hashes. Fonts: Pretendard / Apple SD Gothic Neo / Malgun Gothic / Noto Sans KR.
10. No verdict words: 안전, 위험, 사기, 보장, 반드시, 추천, 투자, 수익. The standard sentence: 「서명해도 되는지는 판단하지 않아요.」

## 1. Register and form of address

**Observed.** Korean crypto products mix 해요체 and 합쇼체 by text type:

- **Upbit customer centre** (https://support.upbit.com/hc/ko): FAQ titles are 해요체: 「원화 출금에 실패했어요.」「보안이 걱정돼요. 출금·주문 잠금은 어떻게 설정하나요?」. Answers are 합쇼체: 「개인 지갑은 … 지갑주소를 말합니다.」「… 확인하실 수 있습니다.」 (https://support.upbit.com/hc/ko/articles/5127267997977). Notices are nominal: 「[안내]전기통신금융사기 주의 안내」.
- **Bithumb home** (https://www.bithumb.com/react/): 「지금 인기 있는 서비스예요」「오늘의 시세를 확인해 보세요」 (해요체). Notices are nominal: 「아이콘(ICX) 출금 관련 안내」.
- **MetaMask ko** (https://github.com/MetaMask/metamask-extension/blob/main/app/_locales/ko/messages.json): of 4,039 strings, 832 end in 니다 and 455 in 요 (423 of those in 세요). Descriptions are 합쇼체 (「이 사이트에서 토큰 사용 권한을 요청합니다」). Instructions are 해요체 (「다시 시도하세요.」).
- **Kaia Wallet** (https://www.kaiawallet.io/ko_KR/): Q&A in 해요체 (「기존 Kaikas 대비 무엇이 달라졌나요?」); instructions 「Kaia Wallet을 지금 시작해보세요」.
- **Toss**, the reference for plain Korean finance copy, is widely reported to standardise on 해요체 (search results quoting its UX-writing guide). Its own interview page (https://toss.im/tossfeed/article/uxwriter-interview) describes a single voice-tone principle but does not state "해요체" in its text, so this is unverified at source.

**Decision.** 해요체 for every sentence a person reads in the product: explanations, the AI sentence, errors, empty states, toasts. 합쇼체 for terms of service, privacy policy, refund policy and formal announcements.

**Why.**

- (1) Elume speaks to one person about their own request. 해요체 is polite and close, and it is what Toss, Bithumb and Upbit's FAQ voice use.
- (2) 합쇼체 sounds institutional. A card that says 「무제한으로 승인됩니다.」 reads like an official certification, a step toward a verdict. 「무제한으로 승인해요.」 reads like an explanation.
- (3) One voice across the card and the AI line keeps the AI sentence from sounding foreign.

**Labels and cells: nominal.** Examples: 「서명 요청」「지출 한도」「예상 변동 사항」「트랜잭션 실패」 (all MetaMask ko). Status lines may be nominal too: 「철회 실패」「지출 한도 철회 완료」.

**당신: never.** MetaMask ko has 0 occurrences in 4,039 strings. Korean UIs drop the subject or use 내:

- "You're giving someone else permission to spend this amount from your account." → 「다른 사람에게 계정에서 이 금액을 사용할 수 있는 권한을 부여합니다.」 Both "you" and "your" are dropped.
- "You're removing someone's permission to spend tokens from your account." → 「다른 사람이 내 계정에서 토큰을 사용할 수 있는 권한을 제거합니다.」 Here "your" becomes 내.
- ethereum.org ko uses 사용자 (third person): 「사용자의 자산에 접근하여」 (https://ethereum.org/ko/guides/how-to-revoke-token-access/).
- Kaia Wallet: 「기존 지갑에 있던 내 자산을 그대로 가져올 수 있는건가요?」
- Counter-example: Bithumb's hero slogan is 「당신의 안전한 금융 파트너, 빗썸」. That is poster language, not UI. Do not copy it.
- MetaMask ko also uses 회원님 and 귀하 (「회원님의 지역에서는」「귀하가 이 계정을 소유했는지」). 귀하 is stiff legal language. 회원님 / 고객님 imply a membership or shop relationship. Avoid all three in product UI. 고객님 is acceptable on billing and support pages.

## 2. How trusted products in this market write

| Source                                                                                                                             | Observed (verbatim)                                                                                                                                                                                   | What to copy / avoid                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| MetaMask extension ko                                                                                                              | 「지출 한도 승인」「무제한」「권한 철회」「서명 요청」「논스」「네트워크 수수료」「블록 탐색기 열기」「스마트 계약」「비밀복구구문」「개인 키」                                                       | Copy 승인 / 무제한 / 철회 / 논스 / 블록 탐색기. Avoid 지출자 (spender, unnatural), 컨펌 (loanword for confirm, 30 strings), 계약 인터렉션. |
| MetaMask ko, NFT approval warning                                                                                                  | 「이 허용을 취소하지 않는 한, 상대방이 언제든지 허락 없이 지갑에서 NFT를 전송할 수 있습니다.」                                                                                                        | 상대방 for the other party: candidate for Elume's **With** row.                                                                            |
| MetaMask ko, simulation setting                                                                                                    | 「다만, 이러한 예상치가 최종 결과와 일치한다는 보장은 없습니다.」                                                                                                                                     | Model "a simulation is not a guarantee" (convert it to 해요체).                                                                            |
| MetaMask ko, placeholders                                                                                                          | 「$1(으)로 전환 중」「$1을(를) 활성화하세요」「$1은(는) 악성 토큰입니다」. Also 「계정 $1개」「$1 이상의 금액을 추가하세요」                                                                          | Shows strategy (b), slashed particles, used 65+ times, next to strategy (c), a noun carrying the particle. Elume uses (c).                 |
| MetaMask Help Center ko (https://support.metamask.com/ko/more-web3/learn/how-to-revoke-smart-contract-allowances-token-approvals/) | Navigation Korean (「암호화폐 관리」「더 많은 웹3 정보」「안전한 이용」); article body still English                                                                                                  | Half-localised: avoid. Note 암호화폐 in MetaMask's navigation.                                                                             |
| ethereum.org ko revoke guide                                                                                                       | 「암호화폐 자산에 대한 스마트 컨트랙트 접근 권한을 취소하는 방법」「무제한의 토큰을 사용할 수 있는 권한을 요청하는 경우가 많지만」「필요한 만큼만 승인하거나」「1단계: 접근 권한 취소 도구 사용하기」 | 스마트 컨트랙트, 승인, 무제한, 1단계. Uses 취소 for revoke.                                                                                |
| ethereum.org ko gas (https://ethereum.org/ko/gas/)                                                                                 | 「이더리움의 네트워크 수수료를 가스라고 부릅니다.」「이러한 수수료를 '가스비'라고 합니다.」                                                                                                           | 가스비 is the everyday word.                                                                                                               |
| Upbit (https://upbit.com/home)                                                                                                     | `<title>` 「업비트(Upbit) \| 가장 신뢰받는 디지털 자산 거래소」; FAQ 「디지털 자산별 1회 출금 한도 안내」; services 「코인빌리기」「코인모으기」                                                      | Upbit says 디지털 자산, and 코인 in service names.                                                                                         |
| Bithumb                                                                                                                            | `<title>` 「No.1 가상자산 플랫폼, 빗썸」; search box 「가상자산 검색」「가상자산명」; press 「디지털자산거래소 부문」                                                                                 | 가상자산 in UI.                                                                                                                            |
| Korbit (https://www.korbit.co.kr/)                                                                                                 | `<title>` 「디지털엑스(Digital X) - 대한민국 최초 가상자산 거래소」                                                                                                                                   | The site now presents as 디지털엑스. 가상자산.                                                                                             |
| Coinone (https://coinone.co.kr/)                                                                                                   | `<title>` 「코인원(Coinone) - 가상자산 거래소의 기준을 제시하다」 (security-check page; customer centre not reachable)                                                                                | 가상자산.                                                                                                                                  |
| Kaia Wallet (ex-Kaikas)                                                                                                            | 「누구나 손쉽게 이용하는 탈중앙화 지갑, Kaia Wallet」「개인키란, 각 지갑마다 가지고 있는 64자리의 숫자와 문자 조합입니다.」「복구 단어란, … 12개의 단어들입니다.」                                    | 지갑 (also 월렛 in brand copy), 개인키, 복구 단어. Inconsistent spacing: 「Kaia Wallet앱을」 next to 「Kaia Wallet 앱을」.                 |
| Kaia docs (https://docs.kaia.io/ko/)                                                                                               | Navigation 「스마트 계약」「컨트랙트 주소」                                                                                                                                                           | Both 계약 and 컨트랙트 on one site.                                                                                                        |
| FSC / korea.kr (https://www.korea.kr/news/policyNewsView.do?newsId=148931616)                                                      | 「가상자산 이용자는 가상자산이용자보호법이 가상자산의 안전성을 보장하는 것이 아님을 유의해야 한다.」                                                                                                  | Regulator vocabulary: 가상자산, 안전성, 보장 (§7).                                                                                         |
| Binance / OKX Korean                                                                                                               | binance.com/ko redirected to English; okx.com/ko-kr served English                                                                                                                                    | Unavailable. Neither serves Korea.                                                                                                         |
| Etherscan                                                                                                                          | English only (tried `?lang=ko`)                                                                                                                                                                       | Users meet English explorer terms; map Korean terms to them. Whether Kaiascan has a Korean UI is unverified.                               |

**가상자산 vs 암호화폐 vs 코인.**

- Law and regulators: 가상자산 (「가상자산이용자보호법이 7월 19일부터 시행됩니다」, https://www.fsc.go.kr/no040101?cnId=2330).
- Exchanges: 가상자산 (Bithumb, Coinone, Korbit / 디지털엑스) or 디지털 자산 (Upbit).
- Global wallets and ethereum.org: 암호화폐.
- 코인 is colloquial, and in Upbit's service names.

Elume rule: say the specific thing (토큰, ETH, NFT, 자산). When a generic noun is needed, write 가상자산. Avoid 암호화폐 (sounds translated next to Korean exchange copy). Avoid 코인 except 「네이티브 코인」.

## 3. Glossary

Marks: **EN** = keep Latin; **TR-lit** = Hangul transliteration; **TRANS** = Korean word. "MM" = MetaMask ko locale file.

| Concept                          | Term                                            | Mark           | Rejected alternatives and why                                                                | Evidence                                                              |
| -------------------------------- | ----------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| sign (verb)                      | 서명하다                                        | TRANS          | 사인하다: casual                                                                             | MM 「서명」「서명함」                                                 |
| signature                        | 서명                                            | TRANS          | 시그니처: jargon                                                                             | MM 「고위험 서명」                                                    |
| signer                           | 서명자                                          | TRANS          | 서명인: legal-document tone                                                                  | standard usage                                                        |
| signature request                | 서명 요청                                       | TRANS          |                                                                                              | MM 「서명 요청」                                                      |
| approve                          | 승인하다                                        | TRANS          | 허가하다: administrative; 허용하다: keep for "allow" in prose                                | MM 「지출 한도 승인」; ethereum.org 「필요한 만큼만 승인」            |
| approval / allowance             | 승인 (the right) / 승인 한도 (the amount)       | TRANS          | 지출 한도 (MM): acceptable, but 지출 means spending one's own money; 토큰 허용량 (MM): long  | MM 「지출 한도」「토큰 허용량」                                       |
| unlimited                        | 무제한                                          | TRANS          | 무기한 = no expiry, a false claim; 한도 없음: fine in prose                                  | MM 「무제한」; ethereum.org 「무제한 접근 권한」                      |
| up to / at most                  | 최대 ~ / ~ 이하 / ~까지                         | TRANS          | 이하 includes the number; 미만 excludes it                                                   | MM 「최대 $1개 토큰 허용됨」                                          |
| at least                         | 최소 ~ / ~ 이상                                 | TRANS          | 이상 includes the number (≥), which is correct                                               | MM 「가스 한도는 $1 이상이어야 합니다.」「최소 수령액」               |
| about (≈)                        | 약 ~                                            | TRANS          | ~쯤 / ~정도: too casual for amounts                                                          | standard usage                                                        |
| revoke                           | 승인 철회 / 철회하다                            | TRANS          | 취소: widely understood (ethereum.org) but also means "cancel a transaction"; 리보크: jargon | MM 「권한 철회」「철회 실패」; ethereum.org 「취소」                  |
| spender                          | 승인 대상 (label) / 사용 권한을 받는 쪽 (prose) | TRANS          | 지출자 (MM): unnatural; 사용자: means "user"                                                 | proposal                                                              |
| recipient                        | 받는 사람 / 받는 주소                           | TRANS          | 수취인: banking-formal, acceptable                                                           | MM 「받는 사람」                                                      |
| sender                           | 보내는 사람 / 보내는 주소                       | TRANS          | 발신인: mail tone                                                                            | MM 「발신:」                                                          |
| owner                            | 소유자                                          | TRANS          | 오너                                                                                         | MM 「소유자가 잔액 변경 가능」                                        |
| operator (NFT)                   | 오퍼레이터(대신 옮길 수 있는 주소)              | TR-lit         | 운영자: means site operator                                                                  | unverified                                                            |
| contract / smart contract        | 컨트랙트 / 스마트 컨트랙트                      | TR-lit         | 계약 / 스마트 계약 (MM, Kaia docs): collides with legal 계약                                 | ethereum.org ko 「스마트 컨트랙트」; Kaia docs 「컨트랙트 주소」      |
| call (noun)                      | 호출                                            | TRANS          | 콜                                                                                           | proposal                                                              |
| function                         | 함수                                            | TRANS          | 기능 (MM label): mistranslation                                                              | MM description 「…실행되는 함수입니다」                               |
| call data                        | 호출 데이터 / 입력 데이터                       | TRANS          |                                                                                              | MM 「디코딩된 입력 데이터」                                           |
| simulate                         | 시뮬레이션하다                                  | TR-lit         | 모의 실행: acceptable but stiff; 예측: implies forecast                                      | MM ko has no 시뮬레이션 string; it says 예상                          |
| simulation                       | 시뮬레이션                                      | TR-lit         |                                                                                              | proposal                                                              |
| re-run                           | 다시 실행 / 재실행                              | TRANS          |                                                                                              | proposal                                                              |
| test run                         | 시험 실행                                       | TRANS          | 테스트런                                                                                     | proposal                                                              |
| fact                             | 사실                                            | TRANS          | 확정: means a finalised tx                                                                   | proposal                                                              |
| claim                            | 주장                                            | TRANS          | 제3자 정보 (alternative); 신고: legal filing; 표기: weak                                     | proposal, low (사실 vs 주장 is the fact-checking pair)                |
| inference                        | 추정                                            | TRANS          | 추론: academic; 추측: guessing                                                               | proposal                                                              |
| undetermined / inconclusive      | 확인할 수 없음 / 판단할 수 없음                 | TRANS          | 없음: false (unknown ≠ none)                                                                 | MM 「알 수 없음」                                                     |
| not modelled                     | 분석 범위 밖이에요                              | TRANS          | 지원 안 함: sounds like a product refusal                                                    | proposal                                                              |
| verified / checked               | 확인됨 / 검증됨                                 | TRANS          | 인증 완료 (MM): implies certification                                                        | MM 「인증 완료」 (rejected)                                           |
| "node says"                      | 노드 응답(검증 안 됨)                           | TRANS          | 공식: false                                                                                  | proposal                                                              |
| batch of calls                   | 일괄 호출 / 한 번에 실행되는 호출               | TRANS          | 배치: jargon                                                                                 | MM 「일괄 매도」                                                      |
| user operation                   | 유저 오퍼레이션(UserOperation)                  | TR-lit         | 사용자 작업: sounds like a click                                                             | proposal                                                              |
| smart account                    | 스마트 계정                                     | TRANS          | 스마트 어카운트                                                                              | MM 「스마트 계정」                                                    |
| account                          | 계정                                            | TRANS          | 계좌: bank account                                                                           | MM 「계정」                                                           |
| address                          | 주소                                            | TRANS          | 어드레스                                                                                     | MM                                                                    |
| delegate / delegation (EIP-7702) | 위임하다 / 위임(EIP-7702)                       | TRANS          | 델리게이트; MM avoids the word (「스마트 계정으로 전환」)                                    | MM 「스마트 계정으로 전환 중입니다.」                                 |
| order / fill                     | 주문 / 체결                                     | TRANS          | 오더; 필                                                                                     | MM 「주문 규모」; Upbit 「반대매매 주문은 어떻게 체결되나요?」        |
| permit (Permit2 signature)       | Permit 서명 / 퍼밋 서명                         | EN / TR-lit    | 허가증                                                                                       | proposal                                                              |
| typed data                       | 구조화 데이터(EIP-712)                          | TRANS          | 타입드 데이터                                                                                | proposal                                                              |
| message                          | 메시지                                          | TR-lit         |                                                                                              | MM 「메시지」                                                         |
| raw signature                    | 원시 데이터 서명                                | TRANS          | 로우 서명                                                                                    | proposal                                                              |
| gas                              | 가스                                            | TR-lit         |                                                                                              | MM; ethereum.org                                                      |
| fee (network fee)                | 네트워크 수수료 / 가스비                        | TRANS / TR-lit | 수수료 alone: ambiguous with Elume's own charges                                             | MM 「네트워크 수수료」「가스비」; ethereum.org 「가스비」             |
| gas price                        | 가스 가격                                       | TR-lit+TRANS   |                                                                                              | MM 「가스 가격」                                                      |
| nonce                            | 논스                                            | TR-lit         |                                                                                              | MM 「논스」                                                           |
| block                            | 블록                                            | TR-lit         |                                                                                              | MM                                                                    |
| mined / confirmed                | 확정됨 / 블록에 포함됨                          | TRANS          | 컨펌 (MM): loanword; 승인됨: collides with approve; 채굴됨: PoW-era                          | MM 「컨펌」 (rejected)                                                |
| transaction                      | 트랜잭션                                        | TR-lit         | 거래: a trade (exchanges); MM itself mixes 「악성 거래」                                     | MM; ethereum.org                                                      |
| transaction hash                 | 트랜잭션 해시                                   | TR-lit         | TXID in parentheses                                                                          | MM 「트랜잭션 해시」「TXID나 해시 ID, 트랜잭션 ID라고도 합니다.」     |
| receipt                          | 실행 결과(receipt)                              | TRANS          | 영수증: a payment receipt                                                                    | proposal                                                              |
| block explorer                   | 블록 탐색기                                     | TRANS          | 익스플로러: acceptable, jargon                                                               | MM 「블록 탐색기」                                                    |
| wallet                           | 지갑                                            | TRANS          | 월렛: brand copy only (Kaia 「대표 월렛」)                                                   | MM; Kaia; Upbit 「개인지갑」                                          |
| seed / recovery phrase           | 복구 구문(시드 구문)                            | TRANS          | MM brand term 비밀복구구문 only when naming MetaMask; 복구 단어 (Kaia) is fine               | MM; Kaia 「복구 단어」; news 「시드 구문」                            |
| private key                      | 개인 키                                         | TRANS          | 비공개 키 (one MM string): rare; 프라이빗 키                                                 | MM 「개인 키」 (21 strings); Kaia 「개인키」                          |
| network / chain                  | 네트워크 / 체인                                 | TR-lit         |                                                                                              | MM; ethereum.org 「이더리움 메인넷」                                  |
| native coin                      | 네이티브 코인(ETH 등)                           | TR-lit         | 기축 통화: reserve currency                                                                  | Kaia docs 「Kaia 네이티브 토큰」                                      |
| token                            | 토큰                                            | TR-lit         |                                                                                              | everywhere                                                            |
| NFT / collection                 | NFT / 컬렉션                                    | EN / TR-lit    |                                                                                              | MM 「컬렉션」                                                         |
| swap                             | 스왑                                            | TR-lit         | 교환: fine in prose (Kaia 「전송, 교환」)                                                    | MM 「스왑」                                                           |
| send / transfer                  | 보내기 / 전송                                   | TRANS          | 송금: fiat transfer                                                                          | MM 「전송」; Kaia 「토큰과 코인을 전송」                              |
| receive                          | 받기                                            | TRANS          | 수령: acceptable for amounts (MM 「최소 수령액」)                                            | MM 「받기」                                                           |
| deposit (DeFi)                   | 예치                                            | TRANS          | 입금: exchange fiat sense                                                                    | MM 「예치」                                                           |
| borrow                           | 대출 / 빌리기                                   | TRANS          |                                                                                              | Upbit 「코인빌리기」                                                  |
| stake                            | 스테이킹                                        | TR-lit         |                                                                                              | Upbit 「스테이킹 서비스 알아보기」                                    |
| sign in (with a wallet)          | 로그인(지갑으로)                                | TR-lit         | 사인인                                                                                       | MM 「로그인 요청」 for SIWE                                           |
| expires / deadline               | 만료 / 기한                                     | TRANS          |                                                                                              | MM 「만료」「$1초 후 만료」                                           |
| proxy                            | 프록시                                          | TR-lit         |                                                                                              | MM 「프록시 계약」                                                    |
| implementation                   | 구현 컨트랙트                                   | TRANS          | 임플리멘테이션                                                                               | proposal                                                              |
| verified source code             | 검증된 소스 코드                                | TRANS          |                                                                                              | proposal                                                              |
| descriptor (ERC-7730)            | 표시 정의 파일(ERC-7730)                        | TRANS          | 디스크립터: opaque                                                                           | proposal, low                                                         |
| token list                       | 토큰 목록                                       | TRANS          | 토큰 리스트                                                                                  | MM 「토큰 목록」                                                      |
| points                           | 포인트                                          | TR-lit         |                                                                                              | MM; Bithumb 「100만 포인트」                                          |
| plan (subscription)              | 플랜 / 요금제                                   | TR-lit / TRANS | 구독: acceptable verb; 요금제 is the telecom word                                            | MM 「플랜 확인」                                                      |
| top-up / point pack              | 포인트 충전 / 포인트 팩                         | TRANS / TR-lit | 탑업                                                                                         | 충전 is the native word for prepaid top-up (unverified in crypto UIs) |
| AI explanation                   | AI 설명                                         | EN+TRANS       |                                                                                              | proposal                                                              |
| "In plain words"                 | 쉽게 말하면                                     | TRANS          | 한 줄 요약: acceptable heading                                                               | proposal                                                              |
| "Original (English)" mark        | 원문(영어)                                      | TRANS          | Only for marked quotes; never as fallback prose                                              | owner rule                                                            |
| Simple / Pro view                | 간단히 / 자세히                                 | TRANS          | 프로: implies paid; MM 「기본」「고급」                                                      | MM 「기본」「고급」                                                   |

## 4. Grammar notes for templates with inserted values

**The problem.** Several Korean particles choose their form by the final sound of the preceding word: consonant (받침) or vowel.

| Particle          | after consonant | after vowel | note                                             |
| ----------------- | --------------- | ----------- | ------------------------------------------------ |
| topic             | 은              | 는          |                                                  |
| subject           | 이              | 가          |                                                  |
| object            | 을              | 를          |                                                  |
| "and / with"      | 과              | 와          |                                                  |
| direction / means | 으로            | 로          | ㄹ-final takes 로 (서울로, 1로)                  |
| copula            | 이에요 / 이다   | 예요 / 다   | 「USDT예요」 vs 「Permit2예요」 vs 「100이에요」 |
| "or"              | 이나            | 나          |                                                  |

Inserted values are read aloud, and the reading decides:

- `USDT` → 유에스디티 (vowel): 를, 가, 는, 로.
- `Permit2` → 퍼밋투 (vowel): 를, 가.
- Digits: 0 영 (consonant), 1 일 (ㄹ), 2 이 (vowel), 3 삼 (consonant), 4 사 (vowel), 5 오 (vowel), 6 육 (consonant), 7 칠 (ㄹ), 8 팔 (ㄹ), 9 구 (vowel), 10 십 (consonant), 100 백 (consonant), 1,000 천 (consonant). So 「3을」, 「2를」, 「1로」 (ㄹ rule), 「3으로」.
- Letters: A 에이, B 비, C 씨, D 디, E 이, F 에프 (vowels); L 엘, R 알 (ㄹ); M 엠, N 엔 (consonant). So `0x8c79…b9A9` ends in 구 (vowel), but `…b9AL` would end in ㄹ. Readers also disagree on whether "…" is read at all.
- Names: `Uniswap` → 유니스왑 (consonant ㅂ), `OP` → 옵 or 오피 (readers differ), `ETH` → 이더 or 이티에이치.
- Amounts: `1.5` → 일 점 오 (vowel), `1,000` → 천 (consonant).

**Strategy (a): compute the particle from the reading.** A library chooses 을/를 from the last Hangul syllable and maps digits and letters. This works for Hangul and digits. It is fragile for Latin words, symbols and abbreviated hex, and it fails silently. Do not use it for slot values that come from chain data.

**Strategy (b): slashed forms 을(를), 이(가), 은(는), (으)로.** MetaMask ko uses these everywhere: 「$1(으)로 전환 중」「$1을(를) 활성화하세요」「$1은(는) 악성 토큰입니다」「$1이(가) 열립니다」. They are always correct, but they look machine-made: exactly the "feels translated" signal Elume's owner wants to avoid. Allow only as a last resort, in error messages.

**Strategy (c): restructure so a fixed noun carries the particle. RECOMMENDED.** Put the value before a Korean noun, or before a particle that never alternates (에, 에게, 에서, 의, 도, 만, 까지, 부터, 보다, 처럼). MetaMask ko does this too: 「계정 $1개」「$1 이상의 금액을 추가하세요」「$1 주소」「$1 네트워크에서」.

Elume examples:

| Template intent  | Avoid                    | Write                                                                           |
| ---------------- | ------------------------ | ------------------------------------------------------------------------------- |
| spender + 가     | 「{spender}가 …」        | 「{spender} 컨트랙트가 …」 or 「{spender} 주소가 …」 (트/소: vowel → 가, fixed) |
| token + 을/를    | 「내 {token}을 …」       | 「내 {token} 토큰을 …」 (토큰: consonant → 을, fixed)                           |
| amount + 을/를   | 「{amount}를 보내요」    | 「{amount}만큼 보내요」 or 「{amount} 금액을 보내요」                           |
| network + (으)로 | 「{network}(으)로 전환」 | 「{network} 네트워크로 전환」                                                   |
| recipient + 에게 | 「{recipient}에게」      | 「{recipient}에게」 is already safe: 에게 never alternates                      |
| copula           | 「대상은 {name}이에요」  | 「대상: {name}」 (label) or 「대상 주소는 {name}」 (nominal end)                |
| reason           | 「{reason}로 실패해요」  | 「실패해요. 실패 사유: "{reason}"」 (value last, no particle)                   |
| count + 을/를    | 「{n}개의 호출을」       | 「호출 {n}건을」: the particle follows the counter 건 (consonant), fixed        |

**Counters.**

- 개: tokens, accounts, NFTs (MM 「계정 $1개」「$1개 토큰」).
- 건: transactions and calls (MM 「$1건의 트랜잭션 포함」「트랜잭션 $1건이 취소됩니다」).
- 회 or 번: repetitions (Upbit 「1회 출금 한도」).
- 단계: steps (ethereum.org 「1단계」).

Native Korean order is noun + number + counter (「호출 3건」), especially in labels. 「3건의 호출」 is acceptable in sentences but reads slightly translated. Counters attach to digits without a space (「3건」); MM is inconsistent (「$1 초」 next to 「$1초」).

**Plural.** Intl.PluralRules('ko') has only `other` (checked in Node 22). No plural forms. Do not add 들 to counted nouns (「호출 3건」, never 「호출들 3건」). For n = 0, write a dedicated string: 「호출이 없어요」.

**The brand "Elume" is itself a slot problem.**

- If Koreans read it 일룸 / 엘룸 (consonant ㅁ), the particles are 「Elume은」「Elume이」.
- If they read it 엘루미 (vowel), the particles are 「Elume는」「Elume가」.
- The owner should fix the Korean reading once (open question). Until then, restructure: 「Elume에서 확인한 내용」 (에서 is invariant), or drop the subject.

**Ownership.** 「내 USDT 토큰」 for "your USDT" (MM uses 내 계정). Do not write 「당신의」 or 「귀하의」.

**Slot values with real data.**

- #11 with `Permit2`: 「Permit2 컨트랙트가 내 USDT 토큰을 한도 없이 옮길 수 있도록 승인해요.」
- #11 with `0x8c79…b9A9`: 「0x8c79…b9A9 주소가 내 USDT 토큰을 …」. No inflection is needed because 주소 carries 가.
- #12: the reason stays verbatim English in quotes, at the end, after 사유:.

## 5. Typography and formatting

**Spacing (띄어쓰기).** Korean spaces words, not characters:

- Particles attach to the preceding word, Latin included: 「USDT를」「Permit2에」「EIP-712의」. Elume's zh auto-spacer must be OFF for ko, or it will produce 「USDT 를」.
- Put a space between an amount and a unit symbol: 「100 USDT」「0.005 ETH」.
- Units in Hangul attach to digits: 「3건」「12개」「30초」. 한글 맞춤법 allows this after Arabic numerals.
- Dependent nouns take a space in standard spelling: 「옮길 수 있어요」「철회하기 전까지」. Products are sloppy here (Kaia 「가져올 수 있는건가요」); Elume should follow 표준 띄어쓰기.

**Punctuation.**

- Use half-width . , ? ! : in Korean text.
- Quotes: “ ” or " " for quoted speech and verbatim values. Use ' ' for terms: MM 「'스마트 계약 데이터'」; ethereum.org 「'가스비'라고 합니다」.
- Never use 「」 in Korean UI. Some Korean writing uses 「」 for titles, but not in products.
- Ellipsis: … (a single character).
- Parentheses: half-width, with no space before them when glossing: 「위임(EIP-7702)」「트랜잭션 해시(TXID)」.

**Numbers.**

- Comma grouping: 1,234,567.891 (Intl ko-KR gives exactly this). Use it for every token amount and every approval amount.
- Korean has 만 / 억 / 조 units. Bithumb uses them only for market capitalisation (「1,643조 4,296억」), while its 24h volume is written in full (「≈ 61,911,315,618원」) (https://www.bithumb.com/react/). Never use 만/억 for token amounts: they lose precision and an approval figure must be exact.
- Intl compact gives 「1.2억」; do not use it.
- Never round 무제한 to a number, or a number to 무제한.

**Dates and times.**

- Standard form (국립국어원): 「2026. 11. 22.」, with a space after each period.
- Exchanges write 「2026.11.22」 (Bithumb and Upbit notice lists) and 24-hour times: Upbit 「(11/23 03:00~)」.
- Recommended: 「2026. 11. 22. 22:05」 (24-hour, h23).
- Avoid 오전/오후 from Intl: Node 22 with ICU 78 / CLDR 48 outputs 「2026. 11. 22. PM 10:05」, while older engines output 「오후 10:05」. The 12-hour form is therefore engine-dependent. If 12-hour is wanted, write 오후 explicitly in the pattern.
- Time zone: format in the browser's zone and name it. If the zone is Asia/Seoul, write 「(한국 시간)」. Otherwise use the Intl long name: 「(중부유럽 표준시)」, or 「(UTC+1)」.
- Relative time: 「3분 전」 (Intl output; correct).

**Line breaking.**

- Set lang="ko".
- Use `word-break: keep-all` for Korean prose and labels, so words are not split mid-syllable-cluster. This is a common Korean web practice.
- The sampled exchanges do not set it: Bithumb computed `normal` (391 elements) and `break-all` (9); Upbit computed `normal` throughout. keep-all is still recommended for Elume's longer explanatory sentences.
- Pair it with `overflow-wrap: anywhere` on hashes, addresses, call data and long token names, or keep-all will overflow on unspaced strings.

**Fonts.**

- Upbit: `Roboto, "Noto Sans KR", AppleSDGothicNeo-Regular, "Malgun Gothic", Dotum, sans-serif`.
- Bithumb: `"Bithumb Trading Sans", Arial, "Malgun Gothic", sans-serif`.
- Recommended: `Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`. Pretendard is the de-facto modern Korean UI face (an observation, not measured).
- Hangul glyphs do not suffer the Han-shape problem of ja/zh. lang="ko" still matters for line breaking, hyphenation, screen readers and the rare 漢字.

**Emphasis.** Use bold. Avoid italics: Hangul fonts fake-slant badly. No underline except links.

## 6. Sensitivities

- **Colour.** Korean exchanges use red for up and blue for down. Bithumb +0.47% is rgb(225,82,65) and −0.22% is rgb(72,128,238) (checked in the browser). This is the opposite of Japan and the West. A Korean reader may read red as "gain", not "danger". Elume must not use colour as a verdict. Keep grade colours neutral, and never use red/blue for incoming/outgoing amounts without labels.
- **Speculation slang.** Avoid 대박, 떡상, 떡락, 존버, 김프, 코인 투자, 투기, 한탕. Korean crypto coverage is saturated with these; a neutral tool must not echo them.
- **당신.** It feels confrontational or poetic in UI. Never use it (§1).
- **Honorific overload.** Avoid 하시겠습니까 chains and 고객님께서는. One honorific per sentence at most (「확인하실 수 있어요」 is fine).
- **Scam vocabulary.** MetaMask ko labels things 「악성 토큰」「고위험 서명」 (vendor verdicts). Elume must not. Describe effects instead.
- **Japanese-origin terms.** Prefer 거래 / 트랜잭션 over 取引-style calques. Avoid 「~에 있어서」 and 「~적」 piles, which read as translated.
- **Place naming and politics.** No maps in Elume. If a region list ever appears, 동해 / 독도 naming is sensitive (the reverse of the ja guide). The zh 「北京时间」 must become the user's zone.
- **What does not carry over from en/zh.**
  - zh 大白话 becomes 쉽게 말하면.
  - zh 你 has no equivalent; drop the subject or use 내.
  - The zh CJK–Latin space rule is wrong for Korean.
  - The English "You approve…" has no subject in Korean.
  - The English imperative tagline ("Understand what you sign.") can sound like a command or like advice in 하세요 form; prefer a descriptive form.
- **Numbers.** 4 (사 ~ 死) is mildly avoided in decorative examples (elevators skip 4). It does not matter for real data.

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

**Context.**

- 가상자산이용자보호법 has been in force since 2024-07-19 (https://www.fsc.go.kr/no040101?cnId=2330). Its own government summary warns: 「가상자산이용자보호법이 가상자산의 안전성을 보장하는 것이 아님을 유의해야 한다」, and asks users to 「스스로 가상자산 관련 정보를 수집·확인하는 등 투자 여부를 신중하게 판단할 필요가 있으며」 (https://www.korea.kr/news/policyNewsView.do?newsId=148931616).
- Even the regulator avoids 안전 as a promise. Elume, which is not a 가상자산사업자, must not imply safety, a guarantee or investment advice.
- Advisory activity is regulated under 자본시장법 (유사투자자문업 reporting); misleading claims fall under 표시·광고법. How these would apply to a signing explainer was not verified; staying out of investment vocabulary keeps Elume clear of both.

**Words to avoid, with replacements.**

| Avoid                                          | Why                          | Write instead                                            |
| ---------------------------------------------- | ---------------------------- | -------------------------------------------------------- |
| 안전해요 / 안심하세요 / 문제없어요             | verdict; implies a guarantee | 「이 서명으로 일어나는 일:」 then the facts              |
| 위험해요 / 사기 / 악성                         | verdict; possible defamation | 「무제한 승인이에요. 철회하기 전까지 유효해요.」         |
| 보장 / 반드시 / 확실히 / 100%                  | certainty Elume cannot have  | 「시뮬레이션 결과예요. 실제 결과와 다를 수 있어요.」     |
| 추천 / ~하는 게 좋아요 / ~하세요 (for signing) | advice                       | omit, or 「판단에 참고할 수 있도록 다음을 보여 드려요.」 |
| 투자 / 투자 권유 / 수익 / 손실 방지            | investment framing           | not needed in Elume                                      |
| 공식 / 정품 (for a token name)                 | Elume cannot verify this     | 「토큰이 스스로 밝힌 이름」                              |

**Natural ways to say "Elume does not tell you whether to sign".**

- Landing: 「서명해도 되는지는 판단하지 않아요. 이 요청이 무엇을 하는지, 서명한 뒤 무엇이 가능해지는지, 무엇을 알 수 없는지를 보여 드려요.」
- Short footer: 「판단은 하지 않아요. 사실과 근거를 보여 드려요.」
- Near the AI line: 「AI가 쓴 설명이라 틀릴 수 있어요. 확인된 내용은 카드에 있어요.」 This avoids a particle after "Elume". AI is read 에이아이 (vowel), so 가 is correct.
- Simulation, converting MM's model to 해요체: 「시뮬레이션 결과일 뿐, 실제 결과를 보장하지는 않아요.」
- Undetermined: 「확인할 수 없었어요.」 Never 「해당 없음」, because unknown is not none.
- If a decision sentence is needed: 「서명할지는 직접 판단해 주세요.」 Use it once only; repeated, it reads as a liability disclaimer.

## 8. The 12 sample strings

| #   | English                                                                                     | Korean                                                                                                                      | Confidence  | Note                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | Footer: 「서명할 내용을 풀어서 설명하고, 실제로 어떤 일이 일어나는지 보여 줘요.」 h1: 「무엇에 서명하는지, 서명하기 전에.」 | medium      | A 하세요 imperative h1 (「알고 서명하세요」) sounds like advice. The fragment form is common in Korean headlines.                                                                                                              |
| 2   | Content (What you are signing)                                                              | 내용(서명하는 내용)                                                                                                         | high        |                                                                                                                                                                                                                                |
| 3   | With                                                                                        | 상대방                                                                                                                      | medium-high | MM uses 상대방 in the NFT warning; 「대상」 is the alternative (MM 「상호작용 대상」)                                                                                                                                          |
| 4   | Simulated (mined: Re-run)                                                                   | 시뮬레이션(확정된 트랜잭션: 다시 실행)                                                                                      | medium      | Label for mined tx: 「다시 실행」                                                                                                                                                                                              |
| 5   | Later                                                                                       | 이후(서명 후에도 남는 것)                                                                                                   | medium      | 「나중」 is too casual; 「향후」 is formal-news tone                                                                                                                                                                           |
| 6   | Fact                                                                                        | 사실                                                                                                                        | high        |                                                                                                                                                                                                                                |
| 7   | Simulation                                                                                  | 시뮬레이션                                                                                                                  | high        | Same as row 4, as in zh                                                                                                                                                                                                        |
| 8   | Claim                                                                                       | 주장                                                                                                                        | low         | Alternative 「제3자 정보」. 주장 can sound accusatory for a token's own name.                                                                                                                                                  |
| 9   | Inference                                                                                   | 추정                                                                                                                        | medium      |                                                                                                                                                                                                                                |
| 10  | unlimited                                                                                   | 무제한                                                                                                                      | high        | Never 무기한                                                                                                                                                                                                                   |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | 「Permit2 컨트랙트가 내 USDT 토큰을 한도 없이 옮길 수 있도록 승인해요. 철회하기 전까지 계속 유효해요.」                     | medium      | Strategy (c): 컨트랙트가 and 토큰을 carry the particles, so any value works (`0x8c79…b9A9 주소가`). 「한도 없이」 reads better in a sentence; 무제한 stays the card word. If Permit2 is not a contract in context, use 주소가. |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | 「현재 체인 상태로 시뮬레이션하면 이 트랜잭션은 실패해요. 실패 사유: "Min return not reached"」                             | medium-high | The reason is last, verbatim, and quoted: no particle touches it. 실패해요 is a plain fact; do not soften it to 실패할 수 있어요.                                                                                              |

## 9. Open questions for the native reviewer

1. How should Koreans read "Elume" (일룸 / 엘룸 / 엘루미)? This decides 은/는 and 이/가 after the brand everywhere.
2. Claim = 주장, or 제3자 정보 / 자체 표기? It must cover a token's self-declared name, a registry entry and a source channel.
3. Revoke: 철회 (MetaMask) or 취소 (ethereum.org, and common in Korean guides 「토큰 승인 취소」)? Elume also shows cancelled transactions, which is why this guide picks 철회.
4. Contract: 컨트랙트 (ethereum.org) or 계약 (MetaMask, Kaia docs)? This guide picks 컨트랙트 to avoid the legal sense.
5. Allowance amount: 승인 한도 or MetaMask's 지출 한도?
6. Is 해요체 right for the AI sentence about money, or does a Korean reader expect 합쇼체 for something this serious?
7. keep-all: the large exchanges do not set it. Does it help or hurt Elume's long sentences on mobile?
8. 포인트 충전 for top-up: natural for a crypto-adjacent product? Unverified in crypto UIs.
9. Does a Korean-language paid plan trigger any 전자상거래법 disclosure page? (Legal, out of scope for copy.)
