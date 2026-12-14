# Deutsch (de) — Elume style guide

Research date: 2026-11-22. Every quote below was fetched that day from the URL given. "Unverified"
marks anything I could not confirm. The target is Germany (de-DE). Austria and Switzerland are
covered only where they differ.

## 0. Summary for the writer (10 lines max)

1. **Sie**, always, with _Ihr/Ihnen_ capitalised (§1). Buttons take the infinitive: "Link kopieren".
2. approve = **genehmigen** (for a sentence, _jemandem erlauben, … zu_); allowance = **Genehmigung**; unlimited = **unbegrenzt**; revoke = **widerrufen**.
3. Loanwords and their genders: **der Token** (plural _die Token_), **die Wallet**, **der Smart Contract**, **das NFT**, **die Seed-Phrase**. German terms: **Netzwerkgebühr**, **Block-Explorer**, **Wiederherstellungsphrase**.
4. Compounds: German parts are written closed (_Gasgebühr_, _Genehmigungsbetrag_). Anything with an English multi-word part, an acronym, a number or a name is hyphenated through: _Smart-Contract-Adresse_, _Token-Genehmigung_, _Permit2-Signatur_. Never leave a gap ("Bitpanda Konto").
5. Slots: names never inflect, so do not build a genitive on them. Put a noun in front of a raw address ("der Adresse 0x8c79…b9A9", dative). Write whole-sentence templates, because verb brackets wrap around the slots.
6. Numbers and dates: format them with Intl de-DE ("1.234,5", "12,5 %"), and put U+00A0 between a number and its unit. Quotes are „…“; dates are "22. November 2026, 22:05".
7. Never use _sicher_: it means both safe and sure. The same goes for _garantiert_, _vertrauenswürdig_, _empfohlen_ and _Anlageberatung_. No verdict: "Elume sagt Ihnen nie, ob Sie signieren sollen."
8. Card labels: **Inhalt · Gegenüber · Simulation (Wiederholt) · Danach**. Grade words: **Fakt · Simulation · Angabe · Deutung**. All of these need native review (§9).

## 1. Register and form of address

**Decision: Sie.** German crypto is split. The wallets where signing happens, the regulator and ethereum.org use
_Sie_. Brokers' consumer marketing uses _du_.

| Source                          | Form                                | Quote                                                                                                                       | URL                                                                                               |
| ------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| MetaMask extension (de strings) | Sie (≈1 100 Sie-forms, 1 du-form)   | "Sie genehmigen"; "Sie entziehen jemandem die Genehmigung, Token von Ihrem Konto auszugeben."                               | https://raw.githubusercontent.com/MetaMask/metamask-extension/main/app/_locales/de/messages.json  |
| MetaMask help (de)              | mixed in one article                | "Ihre SRP bildet die Grundlage Ihrer Wallet" … "Deine geheime Wiederherstellungsphrase (SRP), auch als Seed-Phrase bekannt" | https://support.metamask.io/de/start/user-guide-secret-recovery-phrase-password-and-private-keys/ |
| Rabby (de strings)              | Sie (656 vs 3)                      | "Bitte passen Sie den Nonce an"                                                                                             | https://raw.githubusercontent.com/RabbyHub/Rabby/develop/_raw/locales/de/messages.json            |
| ethereum.org (de)               | Sie                                 | "So widerrufen Sie den Zugriff von Smart Contracts auf Ihr Krypto-Guthaben"                                                 | https://ethereum.org/de/guides/how-to-revoke-token-access/                                        |
| BaFin                           | Sie                                 | "Sie vermitteln oder führen beruflich Geschäfte mit Kryptowerten aus?"                                                      | https://www.bafin.de/DE/unternehmen-maerkte/aufsicht/kryptoinstitute/kryptoinstitute_node         |
| Ledger Academy (de)             | mixed on one page                   | "B) Wie du deine Kryptos sicherst" / "…um Ihnen alle Inhalte zur Verfügung zu stellen, die Sie brauchen"                    | https://www.ledger.com/de/academy                                                                 |
| Bitpanda (Austria)              | du for consumers, Sie for business  | "Lade deine Freunde ein und erhalte einen Bonus" / "Investieren Sie die überschüssige Liquidität Ihres Unternehmens"        | https://www.bitpanda.com/de                                                                       |
| Bison (Börse Stuttgart)         | du                                  | "Registriere dich in nur wenigen Minuten in der BISON App"                                                                  | https://bisonapp.com/                                                                             |
| OKX (de)                        | du in marketing, Sie in one article | "Automatisiere deine Trades" … "finden Sie unter Ethereum-Gasgebühren erklärt"                                              | https://www.okx.com/de/learn/what-is-gas-fee                                                      |
| Binance Academy (de)            | du                                  | "Anstatt dich auf einen Vermittler zu verlassen, nutzt du einen Smart Contract"                                             | https://www.binance.com/de/academy/articles/what-are-smart-contracts                              |
| Coinbase (de)                   | —                                   | help.coinbase.com and coinbase.com/de return 403 (Cloudflare) to automated fetches                                          | unverified                                                                                        |

Reasons for Sie:

1. Elume's text sits next to the wallet's own confirmation screen, and is sometimes embedded in a wallet.
   MetaMask and Rabby say _Sie_ there, so _du_ beside them would read as a different, more casual voice at the
   moment that matters most.
2. Elume states facts about permissions over someone's money. Banks, the regulator and documentation
   use _Sie_ for that. In German crypto, _du_ is the broker-marketing voice (Bitpanda, Bison, OKX, Binance), and its
   promotional tone is exactly what Elume must not have. Bitpanda's own switch to _Sie_ for business customers
   shows that the choice is about register, not audience age.
3. _Sie_ is safe in Austria and Switzerland and with older readers. _du_ can offend some readers. _Sie_ offends none.
4. Do not mix the two. MetaMask help and Ledger Academy mix them within single pages, and it reads as careless translation.

The cost of _Sie_: sentence-initial "Sie" cannot be told apart from _sie_ ("they", "she", "it").

- "Sie können danach Ihre USDT bewegen" could mean _you_ or _they_.
- Rule: when the other party is the subject, **name it** ("Permit2 kann danach …", "Diese Adresse darf …"). Never use _sie_ for a third party.
- Avoid _sie_ / _Sie_ / _sie_ chains ("sie gilt, bis Sie sie widerrufen"). Write "diese Genehmigung gilt, bis Sie sie widerrufen".

If the owner chooses _du_ instead, it must be lower case (_du/dein_, as in current usage) and used consistently.
Everything else in this guide still applies.

## 2. How trusted products in this market write

**MetaMask extension (de).** These are the words German users see while signing:
"Signaturanfrage", "Genehmigen", "Ausgabenobergrenze" (spending cap), "Unbegrenzt",
"Genehmigung entfernen", "Netzwerkgebühr", "Im Block-Explorer anzeigen", "Smart-Contract-Adresse",
"Verifizierter Token", "Transaktions-Hash", "Geheime Wiederherstellungsphrase".

_Avoid_ these MetaMask habits:

- "Spender" for _spender_. In German this word means "donor".
- "Contract" on its own, and "Stornieren" for a plain Cancel.
- Inconsistent hyphenation: "Netzwerk-Gebühr" vs "Netzwerkgebühr", "Gas-Limit" vs "Marktgasschätzung".
- The wrong closing quote in „$1”, which uses ” instead of “.

**MetaMask help (de).** The navigation is German ("Krypto verwalten", "Bleiben Sie sicher"), but many article
bodies are still English, for example the spending-cap article
https://support.metamask.io/de/configure/tokens/how-to-customize-token-approvals-with-a-spending-cap/
("How to customize token approvals with a spending cap"). Elume must not do this.

**Rabby (de).** It uses:

- "Genehmigungsbetrag", "Token-Genehmigung widerrufen", "Permit-Token-Genehmigung"
- "Ablaufzeit der Genehmigung", "Transaktionssimulation fehlgeschlagen"
- "Für Safe-Transaktionen ist keine Gasgebühr erforderlich", "unbegrenzt", "Typisierte Daten auf {{chain}} signieren"

_Avoid_: "Smart Contract-Interaktion", which is half-coupled. It should be "Smart-Contract-Interaktion".

**ethereum.org (de).** It writes:

- "eine **unbegrenzte Anzahl von Token** auszugeben"
- "Sobald eine Plattform unbegrenzte Zugriffsrechte auf einen Token in Ihrer Wallet hat"
- "nur das zu genehmigen, was Sie benötigen, oder den Zugriff regelmäßig zu widerrufen"
- "deren Ausgabelimit"
- „Connect wallet“ (Wallet verbinden), with correct „…“ quotes

Copy its plain, procedural tone.

**Ledger Academy (de).** It writes:

- "Die Bedingungen des Smart Contracts, mit dem Sie interagieren, werden auf Ihrer Krypto-Wallet angezeigt"
  (https://www.ledger.com/de/academy/2-wie-man-krypto-besitzt/krypto-bedrohungen-ein-glossar)
- "…dass er Ihnen ein wertvolles NFT stiehlt", "Blindsignaturen zu vermeiden"
  (https://www.ledger.com/de/academy/scams-de/wie-krypto-gestohlen-wird-und-wie-man-es-vermeiden-kann)
- In its glossary (https://www.ledger.com/de/academy/glossary): "…eine Sicherheitsfunktion für Ledger-Geräte,
  die Kryptotransaktionen simuliert und vor dem Leisten einer Signatur potenzielle Bedrohungen identifiziert"

**OKX (de).** It writes:

- "Was ist eine Gasgebühr?"
- "Gas ist die Abrechnungseinheit, die Gebühr der Geldbetrag."
- "Transaktions-Gaslimit", "Block-Gaslimit"

All from https://www.okx.com/de/learn/what-is-gas-fee. This is evidence for the closed compounds _Gasgebühr_ and _Gaslimit_.

**Bitpanda (Austria; for contrast).** Its academy is breezy, informal and full of anglicisms:

- "Die Seed Phrase (Mnemonic) … Sie ist auch als Wiederherstellungsphrase bekannt"
- "die einzige Möglichkeit zur Recovery"
- "liegt die sichere Aufbewahrung bei dir als Holder"
- "Widerrufe regelmäßig Zugriffsrechte bei DApps, die du nicht mehr nutzt."

Sources: https://www.bitpanda.com/de/academy/seed-phrase-zur-sicherung-von-kryptowahrungen and
https://www.bitpanda.com/de/academy/entdecke-web3-so-startest-du-sicher-in-die-dezentrale-welt.

Its marketing also writes "Web3 Wallet" and "Bitpanda Konto" with a gap and no hyphen.
Elume should avoid this register (_Recovery_, _Holder_) and this spelling. "Zugriffsrechte widerrufen" is good German.

**Bison.** It uses "Kryptowerte" in its risk text and writes "kostenloses Krypto-**Wallet**", which is neuter (§4).

**Not available in German.**

- Revoke.cash: https://revoke.cash/de returns 404. It has es, ja, ru and zh, but not de or fr.
- Etherscan: https://etherscan.io/de goes to an error page, and there is no language selector.

So German users read the explorer in English ("Transaction Hash", "Token Approvals").

## 3. Glossary

Marks: **TRANS** = translate. **EN** = keep English, in Latin script, with a German gender and capital.

| Concept                      | Term                                                                   | Mark                         | Rejected alternatives and why                                                                                              | Evidence                                                                  |
| ---------------------------- | ---------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| sign (verb)                  | signieren                                                              | TRANS                        | "unterschreiben" is pen and paper; Rabby mixes in "Unterschrift"                                                           | Ledger "Transaktionen … signieren"; Rabby                                 |
| signature                    | die Signatur                                                           | TRANS                        |                                                                                                                            | MetaMask "Signaturanfrage"                                                |
| signer                       | Unterzeichner; in UI "Ihr Konto"                                       | TRANS                        | "Signierer" is not idiomatic; "Signer" is Ledger's product name                                                            | unverified as UI term                                                     |
| signature request            | die Signaturanfrage                                                    | TRANS                        |                                                                                                                            | MetaMask                                                                  |
| approve                      | genehmigen                                                             | TRANS                        | "freigeben" also means share or release (_Dateifreigabe_); "zustimmen" is consent to terms                                 | MetaMask "Genehmigen"; ethereum.org; Rabby                                |
| approval / allowance         | die Genehmigung                                                        | TRANS                        | "Freigabe" is ambiguous (OneKey uses "Tokenfreigaben"); "Erlaubnis" is fine in sentences; "Ausgabeerlaubnis" is unattested | MetaMask "Genehmigung entfernen"; Rabby "Token-Genehmigung"               |
| allowance amount / cap       | der Genehmigungsbetrag / die Ausgabenobergrenze                        | TRANS                        | "Ausgabelimit" (ethereum.org) is also fine                                                                                 | Rabby; MetaMask                                                           |
| unlimited                    | unbegrenzt                                                             | TRANS                        | "unendlich" is false (the cap is 2²⁵⁶−1); "unlimitiert" is an anglicism                                                    | MetaMask, Rabby, ethereum.org                                             |
| up to / at most              | bis zu / höchstens                                                     | TRANS                        |                                                                                                                            |                                                                           |
| at least                     | mindestens                                                             | TRANS                        |                                                                                                                            | MetaMask "muss mindestens $1 betragen"                                    |
| about (≈)                    | etwa / ≈                                                               | TRANS                        | "ca." is fine in tables                                                                                                    |                                                                           |
| revoke                       | widerrufen; der Widerruf                                               | TRANS                        | "stornieren" means undo a payment; "zurücknehmen" is vague                                                                 | ethereum.org, Rabby, MetaMask                                             |
| spender                      | der/die Berechtigte; "die berechtigte Adresse"                         | TRANS                        | "Spender" means donor                                                                                                      | MetaMask uses "Spender", which this guide rejects                         |
| recipient                    | der Empfänger                                                          | TRANS                        |                                                                                                                            | MetaMask, Rabby                                                           |
| sender                       | der Absender                                                           | TRANS                        |                                                                                                                            |                                                                           |
| owner                        | der Inhaber (des Kontos)                                               | TRANS                        | "Eigentümer" is a property-law word                                                                                        | MetaMask (SIWE) "um zu beweisen, dass Sie der Inhaber dieses Kontos sind" |
| operator                     | der Operator (NFT)                                                     | EN                           | "Betreiber" means the operator of a platform                                                                               | unverified in de products                                                 |
| contract / smart contract    | der Smart Contract (pl. die Smart Contracts; gen. des Smart Contracts) | EN                           | "Vertrag" alone suggests a legal agreement; "Contract" alone (MetaMask) is half-English                                    | Binance "der Smart Contract"; ethereum.org; Ledger                        |
| call (noun)                  | der Aufruf                                                             | TRANS                        |                                                                                                                            | Rabby "Smart Contract aufrufen"                                           |
| function                     | die Funktion                                                           | TRANS                        |                                                                                                                            | MetaMask "Funktion: $1"                                                   |
| call data                    | die Aufrufdaten                                                        | TRANS                        | "Calldata" is jargon; "Hex-Daten" names the display only                                                                   | unverified                                                                |
| simulate / simulation        | simulieren / die Simulation                                            | TRANS                        |                                                                                                                            | Rabby                                                                     |
| re-run (mined tx)            | die Wiederholung; label "Wiederholt"                                   | TRANS                        | "Replay" is jargon                                                                                                         | §8; reviewer                                                              |
| test run                     | der Testlauf                                                           | TRANS                        |                                                                                                                            |                                                                           |
| fact (grade)                 | der Fakt                                                               | TRANS                        | "Tatsache" is heavy                                                                                                        | §8                                                                        |
| claim (grade)                | die Angabe                                                             | TRANS                        | "Behauptung" implies doubt; "Anspruch" is a legal claim; "Claim" is the airdrop button                                     | §8                                                                        |
| inference (grade)            | die Deutung                                                            | TRANS                        | "Ableitung" collides with HD-wallet _Ableitungspfad_; "Einschätzung" sounds like a verdict                                 | §8                                                                        |
| undetermined / inconclusive  | nicht bestimmt / nicht eindeutig                                       | TRANS                        | "nicht sicher" also means "not safe"; "unbekannt" is not "none" either                                                     |                                                                           |
| not modelled                 | nicht modelliert                                                       | TRANS                        |                                                                                                                            |                                                                           |
| verified / checked           | geprüft / verifiziert                                                  | TRANS                        | "zertifiziert" makes a claim Elume does not make                                                                           | MetaMask "Verifiziert"                                                    |
| "node says" (RPC)            | laut Knoten (nicht bewiesen)                                           | TRANS                        | "laut RPC" is jargon                                                                                                       |                                                                           |
| batch of calls               | gebündelte Aufrufe                                                     | TRANS                        | "Batch" is jargon; MetaMask writes "Sammelverkauf" for its batch sell                                                      | MetaMask "Kontostand-Abfragen bündeln"                                    |
| user operation               | die UserOperation (Benutzeroperation)                                  | EN+TRANS                     |                                                                                                                            | ERC-4337 name kept                                                        |
| smart account                | das Smart-Konto                                                        | EN+TRANS                     |                                                                                                                            | MetaMask "Smart-Konto"                                                    |
| account                      | das Konto                                                              | TRANS                        |                                                                                                                            |                                                                           |
| address                      | die Adresse                                                            | TRANS                        |                                                                                                                            |                                                                           |
| delegate / delegation (7702) | delegieren / die Delegierung                                           | TRANS                        | "Delegation" also means a group of delegates                                                                               |                                                                           |
| order / fill                 | die Order (Limit-Order) / die Ausführung                               | EN / TRANS                   | "Bestellung" means a shop order                                                                                            | German broker usage                                                       |
| permit                       | die Permit-Signatur / Permit2                                          | EN                           |                                                                                                                            | Rabby "Permit2 Token-Genehmigung"                                         |
| typed data                   | die strukturierte Nachricht (EIP-712)                                  | TRANS                        | "Typed-Daten" (Rabby) is a hybrid                                                                                          |                                                                           |
| message (personal_sign)      | die Nachricht                                                          | TRANS                        |                                                                                                                            | MetaMask "Nachricht"                                                      |
| raw signature                | die Rohsignatur                                                        | TRANS                        |                                                                                                                            | Ledger "Blindsignaturen" (related)                                        |
| gas                          | das Gas                                                                | EN (same spelling as German) |                                                                                                                            | OKX "verbrauchtes Gas"                                                    |
| fee (network fee)            | die Netzwerkgebühr; with "Gas" in it, die Gasgebühr                    | TRANS                        | "Netzwerk-Gebühr" is an unneeded hyphen                                                                                    | MetaMask "Netzwerkgebühr"; OKX "Gasgebühr"                                |
| gas price / limit            | der Gaspreis / das Gaslimit                                            | TRANS                        | MetaMask "Gas-Preis" is acceptable but inconsistent                                                                        | OKX "Gaslimit"                                                            |
| nonce                        | die Nonce                                                              | EN                           | Rabby says "den Nonce"; the gender is unsettled, so avoid the article where possible ("Nonce 42")                          | open question                                                             |
| block                        | der Block                                                              | TRANS                        |                                                                                                                            |                                                                           |
| mined / confirmed            | bestätigt; "in Block {n} aufgenommen"                                  | TRANS                        | "gemined" is slang and wrong since proof of stake                                                                          |                                                                           |
| transaction                  | die Transaktion                                                        | TRANS                        | "Überweisung" means a bank transfer only                                                                                   |                                                                           |
| transaction hash             | der Transaktions-Hash                                                  | EN+TRANS                     | "Transaktionshash" closed is hard to read; "TXID" only as a gloss                                                          | MetaMask "Der Transaktions-Hash stammt…"                                  |
| receipt                      | der Transaktionsbeleg                                                  | TRANS                        | "Quittung" is too commercial                                                                                               | unverified                                                                |
| block explorer               | der Block-Explorer                                                     | EN+TRANS                     | "Blockchain-Explorer" is fine; "Blockexplorer" closed is less common                                                       | MetaMask "Einen Block-Explorer hinzufügen"                                |
| wallet                       | die Wallet                                                             | EN                           | "das Wallet" (Bison) is a minority form; "Brieftasche" is not used                                                         | MetaMask "Ihre Wallet"; ethereum.org "Ihrer Wallet"; Ledger               |
| seed / recovery phrase       | die Wiederherstellungsphrase (Seed-Phrase)                             | TRANS                        | "Seed Phrase" with a gap (Bitpanda)                                                                                        | MetaMask; Ledger "Seed-Phrase"                                            |
| private key                  | der private Schlüssel                                                  | TRANS                        | "Private Key" is Bitpanda style                                                                                            | MetaMask                                                                  |
| network / chain              | das Netzwerk / die Chain                                               | TRANS / EN                   | "Kette" (Rabby) is too literal                                                                                             | ethereum.org "anderen Chains"                                             |
| native coin                  | die native Währung des Netzwerks (ETH)                                 | TRANS                        | "nativer Token" contradicts ERC-20                                                                                         |                                                                           |
| token                        | der Token (pl. die Token; gen. des Tokens)                             | EN                           | "Tokens" as a plural also appears (MetaMask, Binance); choose "Token"                                                      | BaFin "einen anderen Token"; ethereum.org "einen Token"                   |
| NFT / collection             | das NFT (pl. die NFTs) / die Sammlung                                  | EN / TRANS                   |                                                                                                                            | Ledger "ein wertvolles NFT"; Rabby "Sammlung genehmigen"                  |
| swap                         | der Swap / tauschen                                                    | EN / TRANS                   |                                                                                                                            | Ledger "tauschen"                                                         |
| send / transfer              | senden / übertragen                                                    | TRANS                        | "überweisen" is a bank word                                                                                                | MetaMask "Senden"                                                         |
| receive                      | erhalten / empfangen                                                   | TRANS                        |                                                                                                                            | MetaMask "Sie empfangen"                                                  |
| deposit                      | einzahlen                                                              | TRANS                        |                                                                                                                            |                                                                           |
| borrow                       | leihen                                                                 | TRANS                        |                                                                                                                            |                                                                           |
| stake                        | staken / das Staking                                                   | EN                           | "Einsatz" also means a wager                                                                                               | Ledger "staken"                                                           |
| sign in (wallet)             | sich mit der Wallet anmelden                                           | TRANS                        | "einloggen" is colloquial                                                                                                  | MetaMask "Anmeldeanfrage"                                                 |
| expires / deadline           | läuft ab am … / gültig bis … / die Frist                               | TRANS                        |                                                                                                                            | MetaMask "Ablaufdatum"                                                    |
| proxy / implementation       | der Proxy (Proxy-Contract) / die Implementierung                       | EN / TRANS                   |                                                                                                                            | MetaMask "Proxy-Contract"                                                 |
| verified source code         | verifizierter Quellcode                                                | TRANS                        |                                                                                                                            |                                                                           |
| descriptor (ERC-7730)        | die ERC-7730-Beschreibung                                              | TRANS                        |                                                                                                                            | unverified                                                                |
| token list                   | die Token-Liste                                                        | EN+TRANS                     |                                                                                                                            |                                                                           |
| points                       | die Punkte                                                             | TRANS                        | "Credits" is acceptable                                                                                                    |                                                                           |
| plan (subscription)          | das Abo                                                                | TRANS                        | "Plan" is an anglicism; "Tarif" sounds like a phone plan                                                                   |                                                                           |
| top-up / point pack          | das Punktepaket / aufladen                                             | TRANS                        |                                                                                                                            |                                                                           |
| AI explanation               | die KI-Erklärung                                                       | TRANS                        | German says **KI**, not AI                                                                                                 | Bitpanda "KI-Assistenten"                                                 |
| "In plain words"             | Einfach gesagt                                                         | TRANS                        | "Im Klartext" also means "bluntly"                                                                                         |                                                                           |
| "Original (English)"         | Original (Englisch)                                                    | TRANS                        |                                                                                                                            |                                                                           |
| Simple / Pro view            | Einfach / Ausführlich                                                  | TRANS                        | "Profi" can be misread as a paid tier                                                                                      |                                                                           |

## 4. Grammar notes for templates with inserted values

**Gender of loanwords (evidence).**

| Word           | Gender                       | Evidence                                                                                                 |
| -------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| Token          | der                          | BaFin "einen anderen Token als einen vermögenswertereferenzierten Token"; MetaMask "Verifizierter Token" |
| Wallet         | die (das Wallet also exists) | MetaMask "Ihre Wallet"; Ledger "die Wallet"; Bison "kostenloses Krypto-Wallet"                           |
| Smart Contract | der                          | Binance "Nachdem der Smart Contract implementiert wurde"                                                 |
| NFT            | das                          | Ledger "ein wertvolles NFT"                                                                              |
| Seed-Phrase    | die                          | Ledger "mit einer Seed-Phrase"; Bitpanda "Die Seed Phrase"                                               |
| Gasgebühr      | die                          | OKX "Eine Gasgebühr ist…"                                                                                |
| Gas            | das                          | OKX "verbrauchtes Gas"                                                                                   |
| Hash           | der                          | MetaMask "Der Transaktions-Hash"                                                                         |
| Block-Explorer | der                          | MetaMask "Einen Block-Explorer"                                                                          |
| Chain          | die                          | ethereum.org "anderen Chains"                                                                            |
| Nonce          | unsettled                    | Rabby "den Nonce"; "die Nonce" is also heard (unverified)                                                |

**Case around slots.** German names and symbols take no case ending, except a genitive _-s_ ("Permit2s"). Avoid that.

- **Named party, dative**: "Sie erlauben Permit2, …", "Sie erlauben dem Smart Contract Permit2, …". The appositive name stays uninflected.
- **Raw address**: the template supplies the noun and its case, as in:
  - "der Adresse 0x8c79…b9A9" (dative): "Sie erlauben der Adresse …"
  - "an die Adresse …" (accusative)
  - "von der Adresse …" (dative)
- **Genitive**: "des Tokens USDT" is correct (the apposition stays uninflected). Shorter and safer: "von USDT", or "der USDT-Token".
  Never write "USDTs" or "Permit2s Code". Write "der Code von Permit2".
- **Preposition + name**: "an Permit2", "für Permit2", "mit Permit2". These are all fine, because the name has no article.
- **Tokens as a mass**: "Ihre USDT" (plural, invariable) is natural. An NFT collection needs its own template:
  "Ihre NFTs der Sammlung {name}".

**Word order breaks English fragment templates.** German puts the verb second and splits separable verbs.
`src/lib/ui/result/card.ts` builds `['Your account currently runs', '’s code (an EIP-7702 delegation)']`.
In German the slot sits _inside_ a verb bracket: "Ihr Konto **führt** derzeit den Code von {addr} **aus**
(EIP-7702-Delegierung)." Separable verbs do the same: "schlägt … fehl", "läuft … ab". Write every slotted sentence as a whole-sentence function.

**Plural.** `Intl.PluralRules('de')` has only `one` and `other`. In Node 22: 0 → other, 1 → one, 1.5 → other, 1 000 000 → other.
So "0 Punkte", "1 Punkt", "1,5 Punkte". Use `count(n, {one: 'Punkt', other: 'Punkte'})` anyway, even though an `n === 1` check happens
to give the same result. Symbols are invariable: "2 USDT". Write _die Token_ for the plural, _den Token_ for the dative plural, and _des Tokens_ for the genitive singular.

**Capitalisation.**

- All nouns are capitalised, including nominalised verbs: "das Signieren", "beim Widerrufen".
- _Sie, Ihr, Ihnen_ are capitalised. _sie_ ("they") is lower case, but sentence-initially the two look identical (§1).
- After a colon, use a capital only if a complete sentence follows.
- Titles are sentence case: "Signatur prüfen", not "Signatur Prüfen".

**Agreement.** "unbegrenzt" is an adverb or predicative and does not inflect: "die Genehmigung ist unbegrenzt".
Used attributively it inflects: "eine unbegrenzte Genehmigung", "einen unbegrenzten Betrag". The amount cell alone reads "unbegrenzt".

**Lists.** `Intl.ListFormat('de')` gives "USDT, USDC und DAI". German has no serial comma.

## 5. Typography and formatting

**Quotes.** Use „…“ (U+201E … U+201C), with ‚…‘ inside. Never use "…", and never „…” (MetaMask's error).
The book-style »…« is not used in UI text. The revert reason goes inside „…“, verbatim.

**Numbers.** Format with Intl, never by hand:

| Locale | Number                      | Percent           | Currency     | Notes                                                                  |
| ------ | --------------------------- | ----------------- | ------------ | ---------------------------------------------------------------------- |
| de-DE  | "1.000,5"                   | "12,5 %" (U+00A0) | "1.234,50 €" |                                                                        |
| de-AT  | "1 000,5" (U+00A0 grouping) |                   | "€ 1.234,50" | CLDR, Node 22                                                          |
| de-CH  | "1'234.5"                   | "12.5%"           |              | grouping is ASCII U+0027 in Node 22 / ICU 78.2 / CLDR 48, not ’ U+2019 |

The de-CH result means: never hard-code the Swiss apostrophe. Switzerland is mentioned for completeness. It is not a target.

Token amounts take U+00A0 between number and symbol: "1.000,5 USDT". The shared `count()` in
`src/lib/ui/i18n/format.ts` joins with an ASCII space. Pass `' '` there.

**Code check: the validator's number parser.** `src/lib/explain/validate.ts` (`NUMBER`, `valuesOf`) accepts grouping by
`, _ ' U+2009 U+202F` and a decimal `.` only. The German "1.000,5" is read as the decimal 1.000 and then 5.
The comparison against the card's numbers therefore fails, or worse, matches the wrong value. de-AT U+00A0 grouping is not read at all.
This must be made locale-aware before German AI sentences are validated. Never write English number formats in German to get around it.

**Verdict list.** The per-locale verdict regexes live in `src/lib/explain/locales.ts`. A German list must cover the §7 words, but:

- `sicher` also occurs in neutral words (_sicherstellen_, _Sicherung_, _Sicherheitskopie_), so match whole words and phrases.
- "Safe" is both the multisig wallet's name and German for a strongbox. It stays a name.

**Dates and times.**

- Intl de-DE (long date + short time) gives "22. November 2026 um 22:05".
- The target style "22. November 2026, 22:05" needs the date and the time formatted separately and joined with ", ".
- Numeric form: "22.11.2026, 22:05".
- Elume shows UTC outside zh. `localTime` (`src/lib/format/time.ts`) gives "22. Nov. 2026, 21:05 UTC" for `de`, which is fine.
  In prose, "um 21:05 Uhr (UTC)" is natural.
- de-AT outputs "Jänner" for January. That is correct for Austrian readers, so leave it to Intl.

**Other.**

- The dash is the Gedankenstrich "–" with spaces.
- Ordinals: "1.", "2.".
- Units: "30 s", "2 gwei", with U+00A0 before the unit.
- The ellipsis in addresses is "…" with no spaces: "0x8c79…b9A9".
- de-CH writes "ss" for "ß". Leave the de-DE text as it is.

**Compounds.**

- Purely German compounds are closed: Netzwerkgebühr, Gasgebühr, Gaslimit, Genehmigungsbetrag, Wiederherstellungsphrase.
- If a part is a multi-word English term, an acronym, a number or a name, hyphenate through the whole compound
  (_Durchkopplung_): Smart-Contract-Adresse, Token-Genehmigung, Seed-Phrase, Transaktions-Hash, Block-Explorer,
  Permit2-Signatur, EIP-712-Nachricht, ERC-20-Token, USDT-Genehmigung, KI-Erklärung.
- Never leave a gap ("Web3 Wallet", "Bitpanda Konto") or half-couple ("Smart Contract-Interaktion").

**Line breaking.** German words get long: Wiederherstellungsphrase (24), Genehmigungsbetrag (18), Ausgabenobergrenze (18).

- Set `lang="de"` on the root and `hyphens: auto` on prose. Major browsers support German automatic hyphenation (MDN; not re-tested today).
- In labels, a soft hyphen U+00AD gives a controlled break: "Genehmigungs­betrag". U+00AD can survive copy-paste and break
  exact-match search and tests (e.g. `src/lib/ui/i18n/terms.spec.ts`), so use it only in short display labels, never in glossary terms.
- Hyphenated compounds break at their hyphens by themselves. Addresses and hashes must never be hyphenated:
  give them `hyphens: none` and let them break anywhere.
- **Card-label budget.** The card's `.rows` grid uses `auto minmax(0, 1fr)` (`src/lib/ui/result/Overview.svelte`), so a long
  label widens the column and squeezes the values. `.d-row` in `Layers.svelte` is fixed at 5.5rem, about 11 characters at `--text-sm`.
  Keep row labels ≤ 11 characters. "Gegenüber" (9), "Wiederholt" (10) and "Simulation" (10) fit. "Erneut simuliert" (16) does not.

## 6. Sensitivities

- **"sicher"** means both _safe_ and _sure_. "Das ist nicht sicher" reads as a safety verdict. For uncertainty write
  "nicht bestimmt", "nicht eindeutig", "ungewiss" or "unklar". Do not write "sicherlich" or "sicher ist" either.
- **"Spender"** means donor. **"Einsatz"** is a wager. **"Claim"** in crypto is an airdrop button. **"Anspruch"** is a legal claim.
  None of these may carry Elume's meanings.
- **"Freigabe"** also means sharing or release (Dateifreigabe, Freigabe eines Dokuments). It is avoided for _allowance_.
- **Gambling**: write no Wette, Gewinn, Jackpot or Glück. "Gewinn" (profit, win) also implies a promise.
- **"Deppenleerzeichen"** (a gap in a compound) and heavy Denglisch (_Recovery_, _Holder_) mark text as careless marketing in Germany.
  Technical loanwords (Wallet, Token, Gas, Nonce) are fine.
- **Numbers in invented examples**: avoid 18, 88, 1488 and 444 as made-up example values. These are known far-right codes in Germany,
  and platforms moderate them. Real addresses and amounts stay as they are.
- **DACH**: write de-DE. It is understood everywhere. Avoid Germany-only colloquialisms. Don't use a German flag in the language picker: write "Deutsch".
- **The tagline**: the English imperative pair becomes an infinitive pair, "Erklären, was Sie signieren. Zeigen, was es bewirkt."
  This is the normal German slogan form, and imperatives ("Erklären Sie…") would read as orders.
- **"Later" and "With"** do not carry over as labels. "Später" is a postpone button and "Mit" is a bare preposition (§8).

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

**BaFin / MiCAR vocabulary.**

- Kryptowerte, Kryptowerte-Dienstleistungen, Anbieter von Kryptowerte-Dienstleistungen (CASP), Kryptowerte-Whitepaper,
  and the national KMAG (Kryptomärkteaufsichtsgesetz). BaFin: "Anbieter von Kryptowerte-Dienstleistungen";
  "Bitte beachten Sie, dass die Bafin das Whitepaper nicht genehmigt (Art. 6 Abs. 3 MiCAR)"
  (https://www.bafin.de/DE/unternehmen-maerkte/aufsicht/kryptoinstitute/kryptoinstitute_node).
- If Elume ever needs the regulatory word, write _Kryptowerte_. Product text says _Token_.
- Never call Elume an _Anbieter von Kryptowerte-Dienstleistungen_. Never write _zugelassen_, _reguliert_ or _BaFin-geprüft_.

**Why no verdict is also a legal line.** MiCA (DE text, Art. 3) defines „Beratung zu Kryptowerten“ as
"das Angebot oder die Abgabe personalisierter Empfehlungen an Kunden … hinsichtlich eines oder mehrerer
Geschäfte in Bezug auf Kryptowerte" (https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX:32023R1114).
"Sie sollten signieren" or "Signieren Sie nicht" about one specific transaction is a personalised recommendation about a transaction.
_Anlageberatung_ is the parallel securities term.

This is a reading of the text, not legal advice. It is unverified with counsel. German unfair-competition law (UWG) also
makes absolute claims like "sicher" risky (unverified for Elume's case).

**"genehmigen" in regulatory text.** "genehmigen" is also the word for an authority's approval. The Art. 7(1)(e) marketing statement reads:
„Diese Kryptowert-Marketingmitteilung wurde von keiner zuständigen Behörde eines Mitgliedstaats der Europäischen Union geprüft oder genehmigt."
So never write "von Elume genehmigt" or "Elume hat … geprüft und genehmigt". Elume _checks_ (prüft); only the user _genehmigt_.

Elume promotes no Kryptowert, so do not add that statement. Do not copy broker risk boilerplate either. Bison's
"Der Handel und die Anlage in Kryptowerte und Wertpapiere sind mit erheblichen Risiken verbunden…" would make Elume look like a broker.

**Words never to use about a request, address or contract:**

- sicher / Sicherheit as a promise; garantiert; risikofrei / ohne Risiko; riskant (as a verdict)
- vertrauenswürdig / seriös / vertraut (Rabby's "Vertraut" label)
- Betrug / betrügerisch / gefährlich / bösartig (as a verdict)
- empfehlen / Empfehlung / Wir raten Ihnen (ethereum.org's phrase, fine in a guide, wrong in Elume)
- Anlageberatung, or the defensive "Keine Anlageberatung". That disclaimer implies the text is close to advice. Elume should simply give none.
- "geprüft" and "verifiziert" only for what Elume computed ("Quellcode verifiziert auf Sourcify"), never as reassurance.

**"Not a verdict", natural German:**

- "Elume sagt Ihnen nie, ob Sie signieren sollen." (landing)
- "Ob Sie signieren, entscheiden Sie." / "Die Entscheidung liegt bei Ihnen."
- "Elume beschreibt, was die Anfrage bewirkt, was sie anderen erlaubt und was offen bleibt – ohne Urteil."
- For simulations: "Ein Ergebnis unter diesen Bedingungen, kein Versprechen."
- AI line: "Von einer KI verfasst; kann Fehler enthalten. Die Karte zeigt, was Elume geprüft hat."

## 8. The 12 sample strings

| #   | English                                                                                     | Native                                                                                                      | Confidence   | Note                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | Erklären, was Sie signieren. Zeigen, was es bewirkt. (h1: Verstehen, was Sie signieren.)                    | medium       | Infinitive slogans. Alternative h1: "Verstehen Sie, was Sie signieren." "bewirkt" is better than "tut"                                    |
| 2   | Content (What you are signing)                                                              | Inhalt (Was Sie signieren)                                                                                  | high         |                                                                                                                                           |
| 3   | With                                                                                        | Gegenüber                                                                                                   | low          | _das Gegenüber_ (counterpart) covers spender, recipient and operator in 9 characters. Alternatives: "Gegenseite" (legal tinge), "Mit wem" |
| 4   | Simulated (mined: Re-run)                                                                   | Simulation (Wiederholt)                                                                                     | medium / low | A noun label beats "Simuliert". For the mined case "Erneut simuliert" is clearer but too long for the label                               |
| 5   | Later                                                                                       | Danach                                                                                                      | medium       | Means "what stays possible after signing". "Später" is a postpone button. Alternative: "Was bleibt"                                       |
| 6   | Fact                                                                                        | Fakt                                                                                                        | medium       | Alternative "Geprüft" matches the code's internal tag `verified`                                                                          |
| 7   | Simulation                                                                                  | Simulation                                                                                                  | high         |                                                                                                                                           |
| 8   | Claim                                                                                       | Angabe                                                                                                      | medium       | A third party's own statement ("laut Angabe des Tokens"). Never "Behauptung", "Anspruch" or "Claim"                                       |
| 9   | Inference                                                                                   | Deutung                                                                                                     | low          | An uncertain reading. Alternative "Rückschluss". Not "Ableitung" (HD derivation) or "Einschätzung" (verdict-like)                         |
| 10  | unlimited                                                                                   | unbegrenzt                                                                                                  | high         | Inflects attributively: "eine unbegrenzte Genehmigung"                                                                                    |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | Sie erlauben Permit2, Ihre USDT ohne Obergrenze zu bewegen; diese Genehmigung gilt, bis Sie sie widerrufen. | medium       | "erlauben + Dativ + zu" is idiomatic. "Genehmigung" carries the fixed term. "diese" avoids a sie/Sie/sie chain                            |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | In einer Simulation auf dem aktuellen Stand der Blockchain schlägt diese Transaktion fehl: „{reason}“.      | high         | The separable verb "schlägt … fehl" stays outside the slot. The reason is verbatim in „…“                                                 |

Slot behaviour for #11 and #12:

- Named contract: "Sie erlauben Permit2, Ihre USDT ohne Obergrenze zu bewegen; …". The dative is invisible on a bare name. "dem Smart Contract Permit2" is an option.
- Raw address: "Sie erlauben **der Adresse** 0x8c79…b9A9, Ihre USDT ohne Obergrenze zu bewegen; …". The template carries the dative article.
- Capped: "…, bis zu 1.000,5 USDT von Ihrem Konto zu bewegen; …" (U+00A0 between number and symbol).
- Third person (a mined transaction viewed by someone else): "Der Absender erlaubt Permit2, seine USDT … zu bewegen".
  _seine_ is masculine. Gender-neutral alternative: "die USDT des Absenders". Reviewer to choose.
- #12 with a real value: "In einer Simulation auf dem aktuellen Stand der Blockchain schlägt diese Transaktion fehl:
  „Min return not reached“." The lower case after the colon is right, because a quote follows, not a German sentence.

## 9. Open questions for the native reviewer

1. Sie vs du: this guide recommends Sie (§1). Does a German crypto user find Sie stiff next to their broker app, or reassuring next to MetaMask?
2. _With_ row: "Gegenüber", "Gegenseite" or "Mit wem"?
3. Mined _Re-run_: "Wiederholt", "Erneut simuliert" (too long?), or "Nachgespielt"?
4. Grade words: is "Fakt · Simulation · Angabe · Deutung" a set a German reader understands at a glance? Is "Geprüft" better than "Fakt"?
5. "die Nonce" or "der Nonce"?
6. "Ihre USDT" vs "Ihre USDT-Token" in sentences: does the bare plural symbol read naturally?
7. "bewegen" vs "ausgeben" (MetaMask, ethereum.org) vs "übertragen" in the approval sentence.
8. Plural "die Token" (BaFin, ethereum.org) or "die Tokens" (MetaMask, Binance, Ledger) for a general audience?
9. Should de-AT and de-CH readers get their own Intl formats ("Jänner", "1'234.5"), or de-DE everywhere?
10. Is "Einfach gesagt" right for "In plain words", or is "Kurz erklärt" / "In einfachen Worten" more natural as a heading?
