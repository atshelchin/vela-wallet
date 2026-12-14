# Türkçe (tr) — Elume style guide

Research date: 2026-11-22. Every quote below was fetched on that date from the URL given. Where a
page could not be fetched, or showed English body text under a Turkish shell, that is said.

## 0. Summary for the writer (10 lines max)

1. Address the reader as **siz**, the formal/plural form (imperatives in -in/-ın: "imzalayın", "geri alın"). Every Turkish crypto product checked does this.
2. **Do not put a case suffix on an inserted value** (token symbol, contract name, address, amount). Put the value in bare citation form and attach the suffix to a Turkish head noun: "Permit2 sözleşmesine", "0x8c79…b9A9 adresine", "USDT için".
3. Suffixes on Latin abbreviations follow how the word is _read aloud_. Native publishers themselves get this wrong (Paribu prints both "token’i" and "token’ı", and also "DeFi’nın"), so code must never compute one.
4. Turkish has dotted and dotless i. Uppercase Turkish text only with `lang="tr"` / `toLocaleUpperCase('tr')`, and **never** apply Turkish case mapping to inserted Latin values ("wif" would become "WİF").
5. After a numeral the noun stays singular: "3 çağrı", "32 bayt", "5 token", never "3 çağrılar".
6. Numbers: 1.234,5. Percent sign goes first: %25. Dates: 22 Kasım 2026 22:05. Türkiye uses UTC+3 all year.
7. Key terms: imzalamak · harcama izni · sınırsız · izni geri almak · akıllı sözleşme · cüzdan · Gizli Kurtarma İfadesi · ağ ücreti · işlem · işlem hash'i · blok gezgini.
8. "Approve" is translated as **izin vermek** ("to give permission"), not "onaylamak". MetaMask TR uses "Onayla" for both _approve_ and _confirm_, and that is exactly the ambiguity Elume must avoid.
9. For the no-verdict rule, say "Elume imzalayıp imzalamamanız gerektiğini söylemez; karar sizindir." Never use güvenli / garanti / risksiz.
10. Menu label "Türkçe", no flag. In formal copy the legal term is "kripto varlık" (Law 7518); "kripto para" is the colloquial word.

## 1. Register and form of address

**Decision: siz.** Use the formal second person throughout: possessive -(n)ız/-(n)iz, imperative -(y)ın/-(y)in.
Do not use sen, not even in buttons. The polite imperative with -ınız ("tıklayınız") is acceptable in legal
footers only. In UI copy it reads as bureaucratic.

Reason: every exchange, wallet and explorer that serves Turkish users uses siz. Sen does appear in Turkish
fintech marketing, but no source checked uses it for security or signing copy. A tool that talks about
someone's money in sen would read as casual or as a sales pitch.

Evidence (verbatim):

- BtcTurk Kripto homepage: "Hızlıca Üye Olun" · "Uygulamayı indirin, anında üye olun, hemen alım satıma başlayın." · "BtcTurk | Kripto uygulamasını indirmek için indir butonuna tıklayınız." — https://kripto.btcturk.com/ (rendered in a browser; plain curl gets a bot-check page).
- Paribu homepage: "Her an, her yerden işlem yapın" · "Hesabınıza her yerden erişin" — https://www.paribu.com/
- OKX TR homepage: "OKX TR ile Kripto Yolculuğunuza Başlayın" · "Yardıma mı ihtiyacınız var?" — https://tr.okx.com/
- MetaMask TR help: "Gizli Kurtarma İfadenizi ve şifrenizi güvende tutun" · "cüzdanınızın ve içindeki varlıkların tüm kontrolü sizdedir" — https://support.metamask.com/tr/start/user-guide-secret-recovery-phrase-password-and-private-keys/
- ethereum.org TR: "Web sitesini ziyaret edin ve cüzdanınızı bağlayın" — https://ethereum.org/tr/guides/how-to-revoke-token-access/

Rules for writing in siz:

- Use the plain imperative for buttons: "İmzala" is acceptable (MetaMask TR button: "İmzala"), but in sentences use siz: "İmzalamadan önce okuyun."
- Elume speaks of itself in the third person ("Elume … gösterir") or uses impersonal passive ("simüle edildi"). Avoid a corporate "biz" in the card. "Biz" is fine on the pricing and account pages.
- Avoid "lütfen" in every sentence. Use it once where a real request is made.

## 2. How trusted products in this market write

| Source                                                                                                                                                               | Observed (verbatim)                                                                                                                                                                                                                                                                                         | Copy                                                                                    | Avoid                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MetaMask extension TR UI strings, `app/_locales/tr/messages.json` (https://raw.githubusercontent.com/MetaMask/metamask-extension/main/app/_locales/tr/messages.json) | "Harcama üst limiti" · "İzni geri al" · "Token onaylarını iptal et" · "Sınırsız" · "Ağ ücreti" · "İmza talebi" · "Giriş talebi" · "Tahmini değişiklikler" · "Bu işlemin başarısız olması muhtemel" · "Harcayan" · "Akıllı hesap" · "Blok gezgininde görüntüle" · "Özel anahtar"                             | Term set; "İzni geri al" for revoke                                                     | "Onayla" used for both _approve_ and _confirm_; "$1 üzerinde onaylandı" (a mistranslation of "Approved on [date]")                                                                                                                                   |
| MetaMask TR help (https://support.metamask.com/tr/…)                                                                                                                 | "Tokenlarınızı tutan hesaplar bundan türetilir." · "SRP'nizi ve özel anahtarlarınızı hiç kimseyle paylaşmayın" · "ERC-20 token onayında ise 45.000 gerekir" · "bir token'ın gönderildiği normal bir işlemde"                                                                                                | siz; Gizli Kurtarma İfadesi; "SRP'yi"-style suffixes on abbreviations                   | Many articles are only partly translated: the approvals and revoke articles under /tr/ have English body text (checked: …/how-to-revoke-smart-contract-allowances-token-approvals/, …/what-is-a-token-approval/). Do not cite them as Turkish usage. |
| ethereum.org TR revoke guide (https://ethereum.org/tr/guides/how-to-revoke-token-access/)                                                                            | "kullanıcıdan **sınırsız sayıda token** harcama izni istemesidir" · "Token'larınıza erişim izni verilen tüm sözleşmeleri ve bunların harcama limitlerini görmelisiniz." · "Sözleşme izinlerinde son kullanma tarihi yoktur." · "İptal işleminin başarılı olması için ücreti ödemeniz gerekecektir."         | "harcama izni", "sınırsız", "akıllı sözleşme"                                           | "iptal" also means _cancel a transaction_, so prefer "geri almak" for allowances                                                                                                                                                                     |
| Paribu Sözlük (glossary) (https://www.paribu.com/blog/sozluk/)                                                                                                       | "Gas fee, Türkçesiyle işlem ücreti" · "Blokzincir gezgini (blockchain explorer)" · "İşlem kimliği (TXID)" · "Gezgin yalnızca okuma yapar, transferi iptal edemez ve cüzdana erişemez." · "Seed phrase (kurtarma cümlesi): 12 ya da 24 kelimeden oluşan kurtarma ifadesidir." · "Private key (özel anahtar)" | The "Turkish term (English term)" pattern on first use, and plain declarative sentences | Mixed English and Turkish ("token swap’lemek", "NFT mint’lerini"). Readable for Paribu's audience, but too slangy for Elume.                                                                                                                         |
| Paribu suffix practice (same pages)                                                                                                                                  | "USDT’yi" · "NFT’leri" · "dApp’lerle" · "MetaMask’ı" **and** "MetaMask’i" · "Bitcoin’in" **and** "Bitcoin’ın" · "token’ı" **and** "token’i" · "DeFi’nın"                                                                                                                                                    | Typographic apostrophe ’                                                                | The inconsistency itself: even a large native publisher cannot keep suffixes on Latin words consistent (see §4).                                                                                                                                     |
| BtcTurk Bilgi Platformu (https://bilgiplatformu.btcturk.com/kriptopara/tether-usdt-nedir/)                                                                           | "USDT’yi Ethereum," · "Tether’in" · "blokzinciri tabanlı bir kriptopara birimidir" · disclaimer: "Burada yer alan bilgi, yorum ve tavsiyeler yatırım danışmanlığı kapsamında değildir. Hiçbir şekilde yönlendirici nitelikte olmayan bu içerik, genel anlamda bilgi vermeyi amaçlamakta…"                   | The "yönlendirici nitelikte olmayan" ("not directive") idea for the no-verdict line     | "kriptopara" written as one word is a BtcTurk house style; standard spelling is "kripto para"                                                                                                                                                        |
| BtcTurk Kripto homepage (https://kripto.btcturk.com/)                                                                                                                | Ticker: "3,079,853 TRY" · "(%2.31)"                                                                                                                                                                                                                                                                         | —                                                                                       | English digit separators in the ticker. Elume should use Turkish separators (§5).                                                                                                                                                                    |
| OKX TR (https://tr.okx.com/, https://tr.okx.com/help)                                                                                                                | "Diğer Cüzdanlara veya Hesaplara Kripto Gönderin" · "17 Kas 2026 Güncelleme Zamanı: 17 Kas 2026" · "yapay zekâ araçları"                                                                                                                                                                                    | Date style                                                                              | Title Case On Every Word is OKX house style; Elume should use sentence case                                                                                                                                                                          |
| SPK announcement (https://www.spk.gov.tr/duyurular/basin-duyurulari/2024/kripto-varlik-hizmet-saglayicilara-iliskin-duyuru_02072024)                                 | "kripto varlık hizmet sağlayıcıları" · "Türkiye’de yerleşik kişilere yönelik faaliyette bulunulması"                                                                                                                                                                                                        | Legal vocabulary (§7)                                                                   | —                                                                                                                                                                                                                                                    |

Not usable: Bitci.com served an English page (https://www.bitci.com/). binance.tr returned HTTP 451 from
the research location. binance.com/tr/academy redirected to the English page. Revoke.cash has no Turkish
locale (https://revoke.cash/tr returns 404). Trust Wallet's TR approvals post has English body text
(https://trustwallet.com/tr/blog/company/control-and-revoke-token-approvals-in-trust-wallet). Etherscan has
no Turkish UI: no language selector was found on https://etherscan.io/.

Takeaways:

- The written norm is clear, declarative Turkish in siz, with the English term in brackets on first use.
- Elume can be more precise than the market. "onay" is used loosely for both confirmation and allowance; Elume should not be.

## 3. Glossary

Marks: **EN** = keep the English/Latin form · **TR-lit** = Turkish spelling of the foreign word · **TRANS** = translate.
"Seen" = observed at the source given in §2 (MM = MetaMask TR UI strings, EO = ethereum.org TR, PB = Paribu, BT = BtcTurk).

| Concept                          | Term                                                         | Mark       | Rejected alternatives and why                                        | Evidence                                                                                |
| -------------------------------- | ------------------------------------------------------------ | ---------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| sign (verb)                      | imzalamak                                                    | TRANS      | onaylamak — means _confirm_                                          | MM "İmzala"                                                                             |
| signature                        | imza                                                         | TRANS      | —                                                                    | MM "İmza talebi"                                                                        |
| signer                           | imzalayan (hesap)                                            | TRANS      | imzacı (rare); imza sahibi (legal)                                   | unverified as UI term                                                                   |
| signature request                | imza talebi                                                  | TRANS      | imza isteği (acceptable, less common)                                | MM                                                                                      |
| approve (allowance)              | harcama izni vermek                                          | TRANS      | onaylamak — collides with _confirm_                                  | EO "harcama izni"                                                                       |
| approval / allowance             | harcama izni; the transaction type is "token onayı"          | TRANS      | "onay" alone — ambiguous                                             | EO; MM "Token onaylarını…"                                                              |
| unlimited                        | sınırsız                                                     | TRANS      | limitsiz (colloquial), süresiz (means _no expiry_, a different fact) | MM "Sınırsız"; EO                                                                       |
| up to / at most                  | en fazla {amount}                                            | TRANS      | "{amount}'e kadar" — forces a suffix on the value                    | —                                                                                       |
| at least                         | en az {amount}                                               | TRANS      | —                                                                    | —                                                                                       |
| about (≈)                        | yaklaşık {amount} / ≈ {amount}                               | TRANS      | —                                                                    | PB "≈0.04ETH" (spacing wrong)                                                           |
| revoke                           | izni geri almak; formal: iptal etmek                         | TRANS      | kaldırmak (MM "İzni kaldır": acceptable, weaker)                     | MM "İzni geri al"; EO "iptal"                                                           |
| spender                          | harcayan (taraf / adres)                                     | TRANS      | harcama yapan taraf (long); kullanıcı (wrong)                        | MM "Harcayan"                                                                           |
| recipient                        | alıcı                                                        | TRANS      | —                                                                    | MM "Alıcı"                                                                              |
| sender                           | gönderen                                                     | TRANS      | —                                                                    | —                                                                                       |
| owner                            | sahip                                                        | TRANS      | —                                                                    | —                                                                                       |
| operator                         | operatör (yetkili adres)                                     | TR-lit     | —                                                                    | unverified                                                                              |
| contract / smart contract        | sözleşme / akıllı sözleşme                                   | TRANS      | kontrat (PB/BT use "akıllı kontrat"; acceptable, less formal)        | MM "Sözleşme"; EO; PB                                                                   |
| call (noun)                      | çağrı                                                        | TRANS      | arama (that is a phone call)                                         | unverified in crypto UI                                                                 |
| function                         | fonksiyon                                                    | TR-lit     | işlev (correct, rarer in dev contexts)                               | —                                                                                       |
| call data                        | çağrı verisi (calldata)                                      | TRANS      | —                                                                    | MM "Veri"                                                                               |
| simulate                         | simüle etmek                                                 | TR-lit     | benzetim yapmak (academic)                                           | —                                                                                       |
| simulation                       | simülasyon                                                   | TR-lit     | —                                                                    | MM "simülasyonlar" (help)                                                               |
| re-run                           | yeniden çalıştırma                                           | TRANS      | —                                                                    | —                                                                                       |
| test run                         | deneme çalıştırması                                          | TRANS      | test sürüşü (that is a car test drive)                               | —                                                                                       |
| fact (grade)                     | Olgu                                                         | TRANS      | Gerçek (sounds like "truth"); Kesin (an adjective)                   | see §8                                                                                  |
| claim (grade)                    | Beyan                                                        | TRANS      | İddia (implies doubt or accusation)                                  | —                                                                                       |
| inference (grade)                | Çıkarım                                                      | TRANS      | Tahmin (means _estimate_)                                            | —                                                                                       |
| undetermined / inconclusive      | belirlenemedi / sonuç alınamadı                              | TRANS      | yok — means _none_, a different fact                                 | —                                                                                       |
| not modelled                     | modellenmiyor                                                | TRANS      | desteklenmiyor (means _not supported_)                               | —                                                                                       |
| verified / checked               | doğrulandı / kontrol edildi                                  | TRANS      | onaylandı (means _confirmed_)                                        | —                                                                                       |
| "node says"                      | düğüme göre (kanıtlanmadı)                                   | TRANS      | node'a göre (mixed language)                                         | PB "Düğüm, ağa bağlı olan … bilgisayardır"                                              |
| batch of calls                   | toplu çağrı / {n} çağrılık paket                             | TRANS      | batch (EN)                                                           | unverified                                                                              |
| user operation                   | kullanıcı işlemi (UserOperation)                             | TRANS + EN | —                                                                    | unverified                                                                              |
| smart account                    | akıllı hesap                                                 | TRANS      | —                                                                    | MM "Akıllı hesap"                                                                       |
| account                          | hesap                                                        | TRANS      | —                                                                    | MM "Hesap"                                                                              |
| address                          | adres                                                        | TRANS      | —                                                                    | MM                                                                                      |
| delegate / delegation (EIP-7702) | yetki devretmek / yetki devri (EIP-7702)                     | TRANS      | delegasyon (tolerable)                                               | unverified                                                                              |
| order / fill                     | emir / gerçekleşme                                           | TRANS      | sipariş (that is a shopping order)                                   | BT "Emir Geçmişim"; PB "emir tipleri"; BT URL "emir-ve-transfer-gerceklesme-politikasi" |
| permit (Permit2)                 | Permit2 imzası                                               | EN + TRANS | —                                                                    | —                                                                                       |
| typed data                       | yapılandırılmış mesaj (EIP-712)                              | TRANS      | —                                                                    | unverified                                                                              |
| message (personal_sign)          | mesaj                                                        | TRANS      | ileti (formal)                                                       | MM "Mesaj"                                                                              |
| raw signature                    | ham imza                                                     | TRANS      | —                                                                    | unverified                                                                              |
| gas                              | gaz                                                          | TR-lit     | gas (PB uses it; inconsistent within one text)                       | MM "Gaz limiti"                                                                         |
| network fee                      | ağ ücreti                                                    | TRANS      | işlem ücreti (also means an exchange's trading fee)                  | MM "Ağ ücreti"                                                                          |
| gas price                        | gaz fiyatı                                                   | TRANS      | —                                                                    | MM                                                                                      |
| nonce                            | nonce                                                        | EN         | coinages such as "tek kullanımlık sayı" (only as a gloss)            | MM "Nonce"; PB "Nonce, “number used once” yani yalnızca bir kez kullanılan sayı"        |
| block                            | blok                                                         | TR-lit     | —                                                                    | —                                                                                       |
| mined / confirmed                | bloğa eklendi / onaylandı                                    | TRANS      | madencilik (not accurate for PoS)                                    | MM "Onaylandı"                                                                          |
| transaction                      | işlem                                                        | TRANS      | transaction (EN)                                                     | MM "İşlem"                                                                              |
| transaction hash                 | işlem hash'i (TXID)                                          | TRANS + EN | işlem özeti (academic)                                               | PB "İşlem kimliği (TXID)"                                                               |
| receipt                          | işlem makbuzu                                                | TRANS      | —                                                                    | unverified                                                                              |
| block explorer                   | blok gezgini                                                 | TRANS      | blokzincir tarayıcısı                                                | MM; PB "Blokzincir gezgini"                                                             |
| wallet                           | cüzdan                                                       | TRANS      | —                                                                    | all sources                                                                             |
| seed / recovery phrase           | Gizli Kurtarma İfadesi (MetaMask); generic: kurtarma ifadesi | TRANS      | seed phrase (EN; PB glosses it)                                      | MM; PB                                                                                  |
| private key                      | özel anahtar                                                 | TRANS      | gizli anahtar                                                        | MM; PB                                                                                  |
| network / chain                  | ağ / zincir                                                  | TRANS      | —                                                                    | MM "Ağ"                                                                                 |
| native coin                      | ağın yerel varlığı (ör. ETH)                                 | TRANS      | ana para                                                             | PB "yerel token’ı"                                                                      |
| token                            | token                                                        | EN         | jeton (that is a game or metro token)                                | all sources                                                                             |
| NFT / collection                 | NFT / koleksiyon                                             | EN / TRANS | —                                                                    | PB "NFT’leri"                                                                           |
| swap                             | takas                                                        | TRANS      | swap'lemek (slang)                                                   | MM "Takas"                                                                              |
| send / transfer                  | göndermek / transfer                                         | TRANS      | —                                                                    | MM "Gönder"                                                                             |
| receive                          | almak / alacağınız                                           | TRANS      | — (watch the "buy" sense)                                            | MM "Alacağınız"                                                                         |
| deposit                          | yatırmak (bir protokole)                                     | TRANS      | — (watch the collision with "yatırım", _investment_)                 | OKX TR "Kripto Yatırın"                                                                 |
| borrow                           | borç almak                                                   | TRANS      | —                                                                    | —                                                                                       |
| stake                            | stake etmek                                                  | EN-hybrid  | kilitlemek (inaccurate)                                              | PB "Stake edin"                                                                         |
| sign in with a wallet            | cüzdanla giriş yapmak                                        | TRANS      | —                                                                    | MM "Giriş talebi"                                                                       |
| expires / deadline               | geçerlilik sonu / son geçerlilik tarihi                      | TRANS      | son kullanma tarihi (used for food; EO uses it)                      | EO                                                                                      |
| proxy                            | proxy sözleşmesi                                             | EN         | vekil sözleşme (unclear)                                             | unverified                                                                              |
| implementation                   | uygulama sözleşmesi (implementation)                         | TRANS + EN | —                                                                    | unverified                                                                              |
| verified source code             | doğrulanmış kaynak kodu                                      | TRANS      | —                                                                    | —                                                                                       |
| descriptor (ERC-7730)            | tanımlama dosyası (ERC-7730)                                 | TRANS      | —                                                                    | unverified                                                                              |
| token list                       | token listesi                                                | TRANS      | —                                                                    | —                                                                                       |
| points                           | puan                                                         | TRANS      | kredi, jeton                                                         | —                                                                                       |
| plan (subscription)              | abonelik planı / plan                                        | TRANS      | paket (confusable with point pack)                                   | —                                                                                       |
| top-up / point pack              | puan yükleme / puan paketi                                   | TRANS      | kontör (prepaid-phone flavour)                                       | —                                                                                       |
| AI explanation                   | yapay zekâ açıklaması                                        | TRANS      | AI açıklaması (acceptable in short UI)                               | PB "Yapay zekâ"; OKX TR "yapay zekâ"                                                    |
| "In plain words"                 | Sade bir dille                                               | TRANS      | Kısaca (means "in short"/TL;DR, a different function)                | —                                                                                       |
| "Original (English)" mark        | Orijinal (İngilizce)                                         | TRANS      | —                                                                    | —                                                                                       |
| Simple / Pro view                | Basit / Ayrıntılı                                            | TRANS      | Pro (acceptable if the brand wants it)                               | —                                                                                       |

## 4. Grammar notes for templates with inserted values

### 4.1 Why a suffix on an inserted value is unsafe

A Turkish case suffix depends on the **last vowel heard** (vowel harmony), on whether the word ends in a
vowel (buffer y/n), and on voicing (d/t). For Latin abbreviations, the suffix follows how the word is
**spoken**, and TDK requires an apostrophe for suffixes on proper names, abbreviations and numbers ("TBMM’nin,
TDK’nin, BM’de, ABD’de, TV’ye", "1985’te, 7,65’lik, 657’yle" — https://tdk.gov.tr/icerik/yazim-kurallari/kesme-isareti/).

| Written                   | Read as                           | Accusative                             | Dative                                 | Note                                                              |
| ------------------------- | --------------------------------- | -------------------------------------- | -------------------------------------- | ----------------------------------------------------------------- |
| USDT                      | u-se-de-te                        | USDT'yi                                | USDT'ye                                | Letter-by-letter; ends in the "e" of "te". Seen: BT/PB "USDT’yi". |
| ETH                       | "et" or "e-te-ha"                 | ETH'i or ETH'yı                        | ETH'e or ETH'ya                        | Two readings give two forms. Unresolvable without a convention.   |
| USDC                      | u-se-de-ce                        | USDC'yi                                | USDC'ye                                | —                                                                 |
| WETH                      | "vet" / "dabılyu-eth"             | ?                                      | ?                                      | Unknown.                                                          |
| Permit2                   | "permit iki"                      | Permit2'yi                             | Permit2'ye                             | The last spoken word "iki" decides the suffix.                    |
| Ethereum                  | "eteryum"                         | Ethereum'u                             | Ethereum'a                             | Seen: PB "Ethereum’u".                                            |
| MetaMask                  | "metamask"                        | MetaMask'ı                             | MetaMask'a                             | PB prints both "MetaMask’ı" and "MetaMask’i".                     |
| 0x8c79…b9A9               | ? (sıfır-iks… / "a dokuz")        | —                                      | —                                      | **No reading exists.** Never suffix.                              |
| 3 / 5 / 6 / 10 / 40 / 100 | üç / beş / altı / on / kırk / yüz | 3'ü / 5'i / 6'yı / 10'u / 40'ı / 100'ü | 3'e / 5'e / 6'ya / 10'a / 40'a / 100'e | Depends on the last spoken numeral word.                          |
| 1,5                       | "bir virgül beş" / "bir buçuk"    | 1,5'i / 1,5'u                          | —                                      | Two readings again.                                               |

Conclusion: correct suffixes for arbitrary token symbols (user-controlled strings), contract names and
addresses **cannot be computed**. Native publishers fail at it too (PB: "token’i" and "token’ı", "DeFi’nın";
BT: "BtcTurk | Kripto ‘ya"). A wrong suffix is visible at once and makes the page look machine-made.

### 4.2 Strategy: keep the value in citation position and put the suffix on a Turkish head noun

| Need               | Unsafe (suffix on value)      | Safe pattern                                                               | Example                                     |
| ------------------ | ----------------------------- | -------------------------------------------------------------------------- | ------------------------------------------- |
| spender (dative)   | {spender}'e izin              | **{spender} sözleşmesine** (known contract) / **{spender} adresine** (any) | Permit2 sözleşmesine · 0x8c79…b9A9 adresine |
| asset (accusative) | {symbol}'yi harcama           | **{symbol} için** / **{symbol} bakiyenizden** / **{symbol} tokenlarınızı** | hesabınızdaki USDT için                     |
| amount as object   | {amount} {symbol}'yi gönderir | Leave it indefinite (no accusative is needed with an amount)               | 1.000 USDT gönderiyorsunuz                  |
| up to              | {amount}'e kadar              | **en fazla {amount} {symbol}**                                             | en fazla 1.000 USDT                         |
| more than          | {amount}'den fazla            | **{amount} {symbol} değerini aşan**                                        | 1.000 USDT değerini aşan                    |
| genitive owner     | {owner}'in bakiyesi           | **{owner} adresinin bakiyesi**                                             | 0x8c79…b9A9 adresinin bakiyesi              |
| date               | {date}'de                     | **{date} tarihinde** / **{date} tarihine kadar**                           | 22 Kasım 2026 tarihine kadar                |
| network            | {chain}'de                    | **{chain} ağında**                                                         | Base ağında                                 |
| step number        | {n}'inci adım                 | **{n}. adım** (period ordinal, no suffix) / **Adım {n}**                   | 3. adım                                     |
| count              | {n} çağrıdan {k}'sı           | **{n} çağrının {k} tanesi** / "Başarısız: {k}/{n}"                         | 3 çağrının 2 tanesi                         |

"X sözleşmesi" and "X adresi" are noun compounds (_belirtisiz isim tamlaması_). X stays bare and the head
noun takes the possessive and the case suffix. This is natural Turkish, not a workaround. Because every spender
is an address, "{spender} adresine" is always available as a fallback.

### 4.3 Residual cases where a value must carry a suffix

- Free AI-written prose (the "Sade bir dille" sentence) may produce "Permit2'ye". The checker should flag
  suffixes on slot values and ask for the head-noun pattern. If one survives, accept only these forms:
  digits per the spoken-numeral table, letter-by-letter abbreviations that have a known reading (USDT'ye), and
  never addresses.
- Elume's own name: "Elume" is read e-lu-me by Turkish readers, giving Elume'nin / Elume'ye / Elume'de.
  _Unverified with the owner._ Prefer "Elume … gösterir" (subject, no suffix) or "Elume'de" only where unavoidable.
- If code ever must suffix a number (for example "{n}'i"), use a table keyed on the **last non-zero spoken
  word** (bir→i, iki→yi, üç→ü, dört→ü, beş→i, altı→yı, yedi→yi, sekiz→i, dokuz→u, on→u, yirmi→yi, otuz→u,
  kırk→ı, elli→yi, altmış→ı, yetmiş→i, seksen→i, doksan→ı, yüz→ü, bin→i, milyon→u, milyar→ı, sıfır→ı).
  Never apply it to decimals or symbols.

### 4.4 Plural after numerals

Turkish keeps the noun singular after a number or quantity word: "3 çağrı", "5 token", "32 bayt", "birkaç
adres", "tüm çağrılar" (no number, so plural is fine). Never write "3 çağrılar". ICU `plural` for tr has
only one/other with the same noun form (checked: `new Intl.PluralRules('tr')` returns only one/other), so
`{n, plural, other {# çağrı}}` is enough. Note "her 3 çağrı" (all 3 calls): use "3 çağrının tamamı".

### 4.5 Word order and verbs

- Turkish is SOV. Put the slot values early and the verb last: "Permit2 sözleşmesine … izin veriyorsunuz."
- Pre-signing description: use the present continuous ("veriyorsunuz", "gönderiyorsunuz"), as MetaMask TR does:
  "Bir başkasına sizin hesabınızdan bu tutarı harcama izni veriyorsunuz."
- Mined transaction: use the past tense ("verdiniz", "gönderildi").
- Uncertainty is carried by the verb, not by adverbs: "-ebilir" (can/may) for what the spender is able to do;
  "-ecek" (will) only for what is computed.
- Long noun chains are hard to read: "Permit2 sözleşmesinin USDT harcama izni" is acceptable, but do not stack more than three.

### 4.6 Dotted / dotless i and case mapping

- Turkish has i/İ and ı/I. `"izin".toUpperCase()` gives "IZIN" (wrong); `"izin".toLocaleUpperCase('tr')` gives "İZİN" (checked in Node).
- CSS `text-transform: uppercase` produces "İ" only when the element (or an ancestor) has `lang="tr"`.
- **Danger:** with `lang="tr"` on a container, inserted Latin values are also transformed: "Uniswap" becomes
  "UNİSWAP" and a symbol "wif" becomes "WİF". Wrap every slot value in `<span lang="en">` (or `lang="zxx"`/`translate="no"`), or do not uppercase mixed text at all.
- Lowercasing: `"İ".toLowerCase()` returns two code points ("i" + U+0307) outside tr. For search and comparison of Turkish UI words use `toLocaleLowerCase('tr')`; for token symbols and addresses use locale-independent comparison.
- Sentence-initial capital: never capitalise an inserted value ("iToken", "wstETH"). Build sentences that start with a Turkish word: "Token: wstETH …" or "Bu imza, …".

## 5. Typography and formatting

- **Numbers:** `Intl.NumberFormat('tr')` gives "1.234,5", "1.234.567,891", "0,001". A dot groups thousands and a comma
  is the decimal mark. Four-digit numbers are grouped too ("2.048"). Never mix with English separators
  (BtcTurk's ticker "3,079,853 TRY" is the counter-example).
- **Percent:** the sign goes before the number: "%25", "+%2,24" (Paribu). Intl gives "%25". In running text with
  a suffix: "%37'ye" (Paribu). Avoid that suffix by writing "oran: %37".
- **Currency/amounts:** symbol after the amount with a space: "1.000 USDT", "0,5 ETH". Keep the token symbol
  exactly as on-chain (case-sensitive). Do not translate it.
- **Dates:** "22 Kasım 2026 22:05" (Intl `dateStyle:'long', timeStyle:'short'`). Short form: "22 Kas 2026" (OKX TR
  "17 Kas 2026"). Numeric form: "22.11.2026" (Paribu "11.11.2026 12:32"). Month names are capitalised. There is no comma between date and time.
- **Time zone:** Türkiye is UTC+3 all year with no DST (TRT). Turkish media label it "TSİ" (Türkiye saati).
  Show the reader's local zone. If it is Istanbul, "22:05 (TSİ)" or "22:05 (UTC+3)" both work. Intl short gives "GMT+3".
- **Quotes:** “çift tırnak” for quoted text; ‘tek tırnak’ inside. The contract's revert reason goes in “…”
  verbatim. Do not use «»: they are rare in modern Turkish UI.
- **Apostrophe:** use the typographic ’ (Paribu, BtcTurk) or the straight ' (MetaMask, ethereum.org) consistently.
  Recommendation: ’ in prose, but source files may keep ' and have a build step convert it. No space before or after.
- **Common-noun loans:** "token" is a common noun, and TDK requires no apostrophe for suffixes on common nouns.
  The market is split: MetaMask TR UI "Tokenlar", while ethereum.org TR and Paribu write "token'lar". Recommendation:
  **tokenlar / tokenlarınız**, with no apostrophe and back-vowel harmony, matching the spoken "tokın". Avoid the
  singular-accusative form ("tokenı"/"token'ı"/"tokeni" all occur) by using the plural or "token için".
- **Punctuation:** a colon introduces the quoted reason. Ellipsis inside a shortened address is "…" (U+2026), with no spaces.
- **Ranges:** "12–24 kelime" (en dash, no spaces).
- **Line breaking:** Turkish words are long because of agglutination ("doğrulanamadığından"). Test row labels at 320 px.
  `hyphens: auto` with `lang="tr"`: Turkish hyphenation support in browsers is _unverified_, so do not rely on it.
  Never hyphenate addresses or hashes (`hyphens: none; overflow-wrap: anywhere` on monospace values).
- **Capitalisation:** sentence case for headings and buttons. Do not follow OKX TR Title Case.
- **Abbreviation "vb.", "ör."**: fine in help text, not in card rows.

## 6. Sensitivities

- **Gambling connotation.** Illegal betting is a public issue in Türkiye and is often linked to crypto in the press.
  Avoid "şans", "kazan" ("win"), "ödül", "ikramiye" and "bahis" anywhere near points. Points are bought: "puan satın
  alın", "puan paketi", "puan yükleyin". Never "puan kazanın".
- **Investment flavour.** "Yatırım yapmaya hemen başlayın" (BtcTurk) is normal exchange marketing; Elume must never
  sound like it. Beware of "yatırmak" (deposit) next to "yatırım" (investment). Say "protokole yatırmak" only in a deposit description.
- **Interest / religion.** Some users avoid interest-bearing products (faiz). Elume describes them neutrally
  ("borç alma", "getiri") and never comments.
- **Country name:** "Türkiye" (official, used by SPK and all exchanges). Never "Turkey", not even in English
  alt text on the TR page.
- **Place and political naming:** avoid map and region examples altogether (Cyprus naming is sensitive).
- **Flags/colours:** no flag in the language menu (menu label "Türkçe"). Green and red read as up/down as in
  the West. Do not use red to mean "danger" around amounts, because that is a verdict (Elume's rule).
- **Celebrity, football, fan tokens:** fan tokens are huge in Türkiye (Paribu, Bitci, BtcTurk list club tokens).
  Do not use club names in examples, because rivalries are intense.
- **Tagline:** a literal "Explain what you sign. Show what it does." works (see §8 #1). Avoid imitating a slogan. The
  Chinese 大白话 ("plain talk") register does not carry over, and "Sade bir dille" is the neutral equivalent.
- **Things in the English/Chinese copy that do not carry over:** the Chinese space between Han characters and Latin text
  (irrelevant); English "you approve" (becomes "izin veriyorsunuz", not "onaylıyorsunuz"); English possessive "your USDT"
  (becomes "hesabınızdaki USDT", which avoids a suffix on the symbol).

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

**Law and legal vocabulary.** Law No. 7518 (Resmî Gazete 2 July 2024, issue 32590) amended Capital Markets
Law 6362. It defines "kripto varlık" as "Dağıtık defter teknolojisi veya benzer bir teknoloji kullanılarak elektronik olarak
oluşturulup saklanabilen, dijital ağlar üzerinden dağıtımı yapılan ve değer veya hak ifade edebilen gayri maddi varlıkları"
(quoted via https://alomaliye.com/2024/07/02/7518-sayili-spkda-degisiklik-kripto-varliklar/). It also puts "kripto varlık
hizmet sağlayıcıları" under SPK licensing. Paribu's legal name follows it: "Paribu Kripto Varlık Alım Satım Platformu A.Ş."

- In legal and footer text, use "kripto varlık". In product copy, prefer the concrete noun (token, ETH).
- **Targeting test (99/A):** for platforms abroad, "Türkçe internet sitesi oluşturulması" and "tanıtım ve pazarlama
  faaliyetlerinde bulunulması" are indicators that activity targets Türkiye residents (same source; SPK announcement above).
  This applies to _crypto-asset service providers_ (trading, custody, and so on). Elume trades, holds and transfers nothing, so it
  is likely outside scope. **Unverified legal conclusion: get Turkish counsel to confirm before launch**, because a Turkish site is
  explicitly listed as an indicator.
- **Advertising (35/C(9)):** licensed providers follow SPK rules on "yayın, ilan, reklam ve duyurular". Elume should run no
  Turkish crypto ads that mention returns, and should not partner with unlicensed platforms in Turkish copy.
- **Paying with crypto:** Paribu writes "Türkiye’de kripto para ödemelerinin yasal olmadığını da belirtmek gerekir"
  (https://www.paribu.com/blog/sozluk/metamask-nedir/), which refers to the 2021 central-bank regulation. If plans or point packs can be bought with
  crypto, check whether that is offered to TR users. _Open question (§9)._

**Words to avoid** (each is a verdict or a promise): güvenli · güvenilir · garanti / garantili · risksiz · sorunsuz ·
dolandırıcılık (as a label on a request) · tehlikeli · "imzalayın" / "imzalamayın" (as advice) · "endişelenmeyin".
MetaMask TR's "Bakiye değişiklikleri garantilidir" shows how easily "garanti" slips in; Elume must not use it.

**Investment-advice disclaimer:** the market convention is BtcTurk's "Burada yer alan bilgi, yorum ve tavsiyeler yatırım
danışmanlığı kapsamında değildir." The common short form is "yatırım tavsiyesi değildir". Elume gives no investment
content, so put this only in the terms/footer, not on the card. On the card it would suggest that the card is investment content.

**No-verdict lines (natural Turkish):**

- Landing: "İmzalayıp imzalamamanız gerektiğini hiçbir zaman söylemez." (It never says whether to sign.)
- Card footer: "Bu bir değerlendirme ya da tavsiye değildir. Elume, isteğin ne yaptığını ve neyin bilinmediğini gösterir; karar sizindir."
- Short form: "Karar sizin. Elume yalnızca ne olduğunu gösterir."
- AI line: a literal "… Elume'nin kontrol ettiği bilgiler kartta." needs a suffix on Elume, so avoid it:
  "Bu açıklamayı yapay zekâ yazdı; hatalı olabilir. Kontrol edilen bilgiler kartta yer alır."
- Unknown: "Belirlenemedi" (never "yok"). "Bu çağrının etkisi simüle edilemedi; bu, etkisi olmadığı anlamına gelmez."

## 8. The 12 sample strings

| #   | English                                                                                       | Native (tr)                                                                                                                     | Confidence | Note                                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | "Explain what you sign. Show what it does." / h1 "Understand what you sign."                  | "İmzaladığınızı açıklar, ne yaptığını gösterir." / h1 "Ne imzaladığınızı anlayın."                                              | medium     | The tagline drops the subject (Elume) naturally. An alternative h1 is "İmzalamadan önce anlayın."                                               |
| 2   | "Content" (long: "What you are signing")                                                      | "İçerik" (long: "Ne imzalıyorsunuz")                                                                                            | high       | —                                                                                                                                               |
| 3   | "With"                                                                                        | "Karşı taraf"                                                                                                                   | medium     | Covers spender, recipient and operator. "Kiminle" ("with whom") is too conversational for a label.                                              |
| 4   | "Simulated" (mined: "Re-run")                                                                 | "Simülasyon" (mined: "Yeniden çalıştırma")                                                                                      | medium     | "Simüle edildi" (participle) also works as a label. Reviewer to choose.                                                                         |
| 5   | "Later"                                                                                       | "Sonrası" (long: "İmzadan sonra açık kalanlar")                                                                                 | low        | Literal "Sonra" reads as an unfinished word. A native writer should test alternatives such as "Kalıcı etkiler" or "Sonrasında".                 |
| 6   | "Fact"                                                                                        | "Olgu"                                                                                                                          | medium     | "Tespit" ("determination") is the main alternative; avoid "Gerçek" ("truth").                                                                   |
| 7   | "Simulation"                                                                                  | "Simülasyon"                                                                                                                    | high       | Same word as row 4, which matches the zh pattern.                                                                                               |
| 8   | "Claim"                                                                                       | "Beyan"                                                                                                                         | medium     | It means "declaration, statement on its own word". Avoid "İddia" (suggests a dispute).                                                          |
| 9   | "Inference"                                                                                   | "Çıkarım"                                                                                                                       | high       | —                                                                                                                                               |
| 10  | "unlimited"                                                                                   | "sınırsız"                                                                                                                      | high       | MetaMask TR and ethereum.org use it.                                                                                                            |
| 11  | "You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it." | "Permit2 sözleşmesine, hesabınızdaki USDT için sınırsız harcama izni veriyorsunuz; bu izin siz geri alana kadar geçerli kalır." | medium     | See below.                                                                                                                                      |
| 12  | "Simulated on the current chain state, this transaction fails: {reason}."                     | "Zincirin şu anki durumuyla simüle edildiğinde bu işlem başarısız oluyor: “{reason}”."                                          | medium     | {reason} stays verbatim in quotes after a colon, so no suffix is needed. "Güncel zincir durumuna göre yapılan simülasyonda…" is an alternative. |

#11 with real slot values:

- Contract spender: "**Permit2 sözleşmesine**, hesabınızdaki **USDT** için sınırsız harcama izni veriyorsunuz; bu izin siz geri alana kadar geçerli kalır."
- Unnamed spender: "**0x8c79…b9A9 adresine**, hesabınızdaki **USDT** için sınırsız harcama izni veriyorsunuz; …"
- Capped: "… hesabınızdaki **USDT** için **en fazla 1.000 USDT** harcama izni veriyorsunuz; …"
- Inflection forced? **No.** The case suffixes (-e, -den/-daki) sit on "sözleşme", "adres" and "hesap". USDT is followed by the postposition "için",
  which takes a bare noun. A literal rendering ("Permit2'ye USDT'nizi sınırsız harcama izni") would force two suffixes
  computed from pronunciation.

#12 with a real value: "Zincirin şu anki durumuyla simüle edildiğinde bu işlem başarısız oluyor: “Min return not reached”."
The English revert text stays as a quote (allowed: a marked third-party quote). No suffix touches it.

## 9. Open questions for the native reviewer

1. Row label #5 "Later": do "Sonrası", "Sonrasında" and "Kalıcı etkiler" work? Which reads as a row label, not a heading?
2. Grade words "Olgu / Simülasyon / Beyan / Çıkarım": are they natural as small badges? Is "Tespit" better than "Olgu"?
3. "tokenlar" (TDK-consistent, MetaMask UI) or "token'lar" (Paribu, ethereum.org)? The guide recommends no apostrophe.
4. "harcayan" (MetaMask) for spender, or "harcama yetkisi verilen adres"? Is "Karşı taraf" right for the row label?
5. "çağrı" for a contract call: established among Turkish developers, or is "fonksiyon çağrısı" required for clarity?
6. Spoken reading of "ETH" and of the brand "Elume" (needed only if a suffix ever becomes unavoidable).
7. Does `hyphens: auto` hyphenate Turkish correctly in current Chrome and Safari (unverified)?
8. Legal: does 6362 art. 99/A treat a Turkish-language explainer site with paid points as CASP targeting? Can TR users be offered crypto payment for plans?
9. "Sade bir dille" for "In plain words", or "Basitçe" / "Kısaca"?
10. Is "TSİ" acceptable in a product UI, or should it be "UTC+3"?
