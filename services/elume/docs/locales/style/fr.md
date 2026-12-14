# Français (fr) — Elume style guide

Research date: 2026-11-22. Every quote below was fetched that day from the URL given; "unverified"
marks what I could not confirm. In §8, and in any example marked _(real spaces)_, the
narrow no-break space U+202F and the no-break space U+00A0 are the actual characters in the text.
Everywhere else they are written out as U+202F / U+00A0.

## 0. Summary for the writer (10 lines max)

1. **vous**, always. Use the infinitive for buttons ("Copier le lien"). Write neutral international French on fr-FR norms, with no regionalisms.
2. approve = **autoriser X à + infinitif**; allowance = **autorisation (de dépense)**; unlimited = **illimité(e)**, which agrees with its noun; revoke = **révoquer**.
3. **jeton** (not token), **portefeuille** (not wallet), **contrat** / **contrat intelligent**, **frais de réseau**, **explorateur de blocs**, **phrase de récupération**.
4. Typography: U+202F before `; ! ?` and inside `« »`, U+00A0 before `:`, and U+00A0 between a number and its unit or symbol. Templates carry these spaces themselves, and a post-processor fixes the AI output.
5. Plurals: `one` covers 0 ≤ n < 2 ("0 point", "1,5 point"). `many` covers exact millions ("1 000 000 de points"). Never use `n === 1`.
6. Never put an article, `de`, `que` or `si` directly before a slot, because elision then depends on the value. Write "vos {symbol}", "l'adresse {addr}", "à {name}". Before the brand, elide: "d'Elume", "qu'Elume".
7. No verdict: "Elume ne vous dit jamais s'il faut signer : la décision vous appartient."
8. Never use sûr, sécurisé, sans risque, garanti, fiable, recommandé or conseil about a request.
9. Card labels: **Contenu · Autre partie · Simulation (Réexécution) · Ensuite**. Grade words: **Constat · Simulation · Déclaration · Interprétation**. All of these are to be reviewed (§9).

## 1. Register and form of address

**Decision: vous, everywhere.** I found **no** French crypto product that uses _tu_.

| Source                          | Quote                                                                                               | URL                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| MetaMask help (fr)              | "Votre phrase secrète de récupération (SRP) est le fondement de votre portefeuille"                 | https://support.metamask.io/fr/start/user-guide-secret-recovery-phrase-password-and-private-keys/ |
| MetaMask extension (fr strings) | `confirmSimulationApprove`: "Vous approuvez"                                                        | https://raw.githubusercontent.com/MetaMask/metamask-extension/main/app/_locales/fr/messages.json  |
| Ledger Academy (fr)             | "ne cliquez sur « Accepter » qu’une fois les vérifications effectuées"                              | https://www.ledger.com/fr/academy/les-arnaques-du-web3                                            |
| Coinhouse                       | "Notre équipe, basée à Paris et joignable directement, vous guide pas à pas"                        | https://www.coinhouse.com/fr/                                                                     |
| Paymium                         | "L’investissement en crypto-actifs vous expose à des risques de volatilité et de perte en capital." | https://www.paymium.com/fr                                                                        |
| Binance Academy (fr)            | "Vous pouvez considérer cet outil comme une déclaration virtuelle « si-alors »."                    | https://www.binance.com/fr/academy/articles/what-are-smart-contracts                              |
| OKX (fr)                        | "Abonnez-vous pour recevoir de nouveaux airdrops…"                                                  | https://www.okx.com/fr/learn/what-is-gas-fee                                                      |
| Rabby (fr-FR strings)           | 0 _tu/ton/ta/tes_ forms; 306 _vous/votre/vos_                                                       | https://raw.githubusercontent.com/RabbyHub/Rabby/develop/_raw/locales/fr-FR/messages.json         |

Reasons:

- The subject is someone's money. _tu_ in French fintech is a marketing choice, and none of the
  wallets, exchanges or the regulator use it.
- Québec, Belgian, Swiss and African readers all expect _vous_ in software. _tu_ would read as French-from-France
  youth marketing.
- _vous_ also avoids most gender agreement about the reader. Watch for the remaining agreements:
  "Vous êtes connecté" is masculine. Write "Connexion établie" or "Session ouverte" instead.
  Do not use inclusive point médian forms ("connecté·e"). They are disputed and hard to read in a UI.

Buttons and menu items take the **infinitive** (MetaMask: "Ajouter un explorateur de blocs";
Rabby: "Envoyer un NFT"). Sentences addressed to the reader use _vous_ with the indicative or the
imperative ("Collez une demande de signature").

## 2. How trusted products in this market write

**MetaMask help centre (fr).** The navigation is French ("Gérer les crypto-monnaies", "Restez en
sécurité", "Jetons"), but several article bodies are still English. The spending-cap article is
https://support.metamask.io/fr/configure/tokens/how-to-customize-token-approvals-with-a-spending-cap/ and its
body reads "How to customize token approvals with a spending cap". _Avoid exactly this._ French readers
notice half-translated pages, and the owner's rule forbids them. Where MetaMask is translated it is good
and plain: "C’est la clé maîtresse de votre portefeuille (quiconque a accès à la SRP contrôle le
portefeuille)"; "Ne communiquez jamais votre phrase secrète de récupération ni vos clés privées à
qui que ce soit".

**MetaMask extension strings (fr).** These are the words French users see when they sign:
"Plafond de dépenses" (spending cap), "Supprimer l’autorisation", "Demande de signature",
"Frais de réseau", "Illimité", "Afficher sur l’explorateur de blocs", "Vous allez retirer à
quelqu’un l’autorisation de dépenser des jetons depuis votre compte."
_Avoid_ two things:

- Its inconsistency over gas. One key, `gas`, is translated "Carburant". Other keys use "Limite de gaz" and
  "Graphique d’estimation de gas basse".
- "Dépenseur" for _spender_. The word exists but no one says it.

**Ledger Academy (fr; Ledger is a French company).**

- It uses "contrats intelligents": "Approuver des fonctions malveillantes de contrats intelligents"
  (https://www.ledger.com/fr/academy/les-arnaques-du-web3).
- Seed phrase: "phrase de récupération secrète (seed phrase)". This is the reverse word order from
  MetaMask's "phrase secrète de récupération".
- Revoke: "La première mesure à prendre consiste donc à révoquer les autorisations associées à ce compte".
- Blind signing: "la « signature aveugle » (blind signing en anglais)" (https://www.ledger.com/fr/academy/les-menaces-liees-aux-cryptos).
- Copy its habit of glossing the English term once, in parentheses.
- Do _not_ copy its use of "wallet", which is masculine in Ledger's texts: "un wallet physique", "wallet applicatif".
- Ledger also writes "En clair : ne cliquez sur aucun lien…" (https://www.ledger.com/fr/academy/les-arnaques-du-web3). This is
  evidence that **"En clair"** is the natural French for "In plain words".
- Its explorer article (https://www.ledger.com/fr/academy/comment-consulter-lhistorique-des-transactions-sur-la-blockchain)
  says "explorateurs de blocs", "identifiant de transaction" and "L’empreinte de transaction est
  l’identifiant de cette transaction spécifique."

**ethereum.org (fr, community-translated, widely read).**

- Title: "Comment révoquer l'accès d'un contrat intelligent à vos fonds crypto"
  (https://ethereum.org/fr/guides/how-to-revoke-token-access/).
- Other phrases: "un **nombre illimité de jetons**", "n'approuver que ce dont vous avez besoin",
  "accès d'allocation de jetons", "leur limite de dépense", "réseau principal Ethereum".
- Its gas page (https://ethereum.org/fr/developers/docs/gas/) uses **gaz**: "Les frais de gaz doivent être payés dans la
  monnaie native d'Ethereum, l'ether (ETH)."

**OKX (fr).** It writes "Que sont les frais de gas ?" and "Les frais de gas sont le montant payé pour les ressources
réseau…" (https://www.okx.com/fr/learn/what-is-gas-fee). It also writes "**une estimation n’est pas une promesse**",
which is exactly Elume's register for simulations. Copy that tone.

**Binance Academy (fr).** It writes "Un smart contract est un accord numérique auto-exécutable…" and "des tokens non
fongibles (NFT)" (https://www.binance.com/fr/academy/articles/what-are-smart-contracts). This shows
"smart contract" and "token" are also current, mainly on exchange marketing pages.

**Rabby (fr-FR strings).** It writes "Approuver le token", "Révoquer l'approbation du token", "frais de gas",
"Bénéficiaire de l’autorisation" (as the label for the spender), "Signer des données typées" and "illimité".
_Avoid_ "Approuver le Montant :". The capital M is an English title-case habit.

**Coinhouse / Paymium (French regulated platforms).** They use a formal _vous_ register and the regulatory vocabulary.
Coinhouse writes: "agréée en qualité de prestataire de service sur crypto-actif par l'Autorité des
marchés financiers (MiCA)". Paymium writes: "Les performances passées ne préjugent pas des performances futures."

**Not available in French.**

- Revoke.cash: https://revoke.cash/fr → 404. It has es, ja, ru and zh, which all return 200.
- Etherscan: https://etherscan.io/de → 404, and the home page has no language selector.
- So French users see "Transaction Hash", "Token Approvals" and the rest in English on the explorer.
  Elume's French may mention those English labels when it points to the explorer.

**Official terminology.** The Commission d'enrichissement de la langue française published
"automate exécuteur de clauses" for _smart contract_ (JO 15 Jan 2021) and "cyberjeton" for _token_.
I know this only from secondary sources: a notaries' congress report
(https://www.rapport-congresdesnotaires.fr/2021-rapport-du-117e-congres/lautomatisation-de-lexecution-du-contrat)
and https://next.ink/brief-article/au-revoir-token-et-initial-coin-offering-ico-bonjour-cyberjeton-et-offre-au-public-de-cyberjetons/.
The official list itself returned 403, so these terms are **unverified at source**. None of the products above uses them. Do not use them.

**Observed spacing.** None of the fetched French sites uses U+202F before punctuation:

| Site                | `:`                                        | `?`                   |
| ------------------- | ------------------------------------------ | --------------------- |
| MetaMask fr strings | mostly U+00A0 (61×), sometimes U+202F (8×) | U+00A0 37×, U+202F 6× |
| Ledger and OKX      | U+00A0                                     | U+00A0                |
| Coinhouse           | a plain space (145×)                       |                       |

So French readers expect _a_ space before `: ; ! ?`. The width is a quality signal. A line break
before `?` or `:` is a visible defect.

## 3. Glossary

Marks: **TRANS** means translate. **EN** means keep the English (Latin letters, as written in English). TR-lit does not apply to French.

| Concept                      | Term                                                                             | Mark       | Rejected alternatives and why                                                                        | Evidence                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| sign (verb)                  | signer                                                                           | TRANS      | "parapher" is legal paper                                                                            | Rabby "Signer la transaction sur {{chain}}"                              |
| signature                    | signature (f.)                                                                   | TRANS      |                                                                                                      | MetaMask "Demande de signature"                                          |
| signer                       | signataire                                                                       | TRANS      | "signeur" is not French                                                                              | standard French                                                          |
| signature request            | demande de signature                                                             | TRANS      | "requête" is heavier                                                                                 | MetaMask, Rabby                                                          |
| approve                      | autoriser (X à faire Y)                                                          | TRANS      | "approuver X à…" is ungrammatical; keep "Approuver" only when quoting a wallet button                | ethereum.org "n'approuver que…"; MetaMask "Vous approuvez"               |
| approval / allowance         | autorisation (de dépense)                                                        | TRANS      | "allocation" also means a social benefit (MetaMask "Allocation de jetons"); "approbation" is stiff   | Ledger "révoquer les autorisations"; MetaMask "Supprimer l’autorisation" |
| spending cap                 | plafond (de dépense)                                                             | TRANS      |                                                                                                      | MetaMask "Plafond de dépenses"                                           |
| unlimited                    | illimité(e)(s)                                                                   | TRANS      | "infini" is mathematically false (the cap is 2²⁵⁶−1); "sans limite" works in sentences               | MetaMask "Illimité"; ethereum.org "nombre illimité"                      |
| up to / at most              | jusqu'à / au plus                                                                | TRANS      | "max." is too terse in prose                                                                         |                                                                          |
| at least                     | au moins                                                                         | TRANS      | "minimum" works as a noun only                                                                       |                                                                          |
| about (≈)                    | environ / ≈                                                                      | TRANS      | "à peu près" is too vague                                                                            |                                                                          |
| revoke                       | révoquer; noun révocation                                                        | TRANS      | "annuler" suggests the past signature is undone                                                      | ethereum.org; Ledger; MetaMask "Échec de la révocation"                  |
| spender                      | bénéficiaire de l'autorisation                                                   | TRANS      | "dépenseur" (MetaMask) is unidiomatic                                                                | Rabby "Bénéficiaire de l’autorisation"                                   |
| recipient                    | destinataire                                                                     | TRANS      |                                                                                                      | MetaMask, Rabby                                                          |
| sender                       | expéditeur                                                                       | TRANS      | "émetteur" also means token issuer                                                                   | standard                                                                 |
| owner                        | propriétaire / titulaire (du compte)                                             | TRANS      |                                                                                                      | MetaMask (SIWE) "prouver que vous êtes le titulaire de ce compte"        |
| operator                     | opérateur (NFT)                                                                  | TRANS      | "gestionnaire" is vaguer                                                                             | Revoke.cash concept; unverified in fr products                           |
| contract / smart contract    | contrat; contrat intelligent on first mention                                    | TRANS      | "smart contract" is fine in a quote; "automate exécuteur de clauses" is used by no one               | Ledger, ethereum.org, MetaMask "Adresse du contrat intelligent"          |
| call (noun)                  | appel                                                                            | TRANS      |                                                                                                      | Rabby "Appel de contrat"                                                 |
| function                     | fonction                                                                         | TRANS      |                                                                                                      | MetaMask "Fonction : $1"                                                 |
| call data                    | données d'appel                                                                  | TRANS      | "calldata" is jargon; MetaMask "Données hexadécimales" is the display form only                      | unverified as a fixed term                                               |
| simulate / simulation        | simuler / simulation                                                             | TRANS      |                                                                                                      | Rabby "Échec de la simulation de transaction"                            |
| re-run (mined tx)            | réexécution                                                                      | TRANS      | "rejeu" is technical slang; "relancer" sounds like a button                                          | unverified; reviewer                                                     |
| test run                     | exécution d'essai                                                                | TRANS      | "test" alone is ambiguous                                                                            |                                                                          |
| fact (grade)                 | constat                                                                          | TRANS      | "fait" as a lone label reads as "Done"                                                               | §8                                                                       |
| claim (grade)                | déclaration                                                                      | TRANS      | "réclamation" means complaint or airdrop claim; "allégation" implies doubt                           | §8                                                                       |
| inference (grade)            | interprétation                                                                   | TRANS      | "déduction" sounds certain and also means a tax deduction; "inférence" is jargon                     | §8                                                                       |
| undetermined / inconclusive  | indéterminé / non concluant                                                      | TRANS      | "pas sûr" also means "not safe"                                                                      |                                                                          |
| not modelled                 | non modélisé                                                                     | TRANS      |                                                                                                      |                                                                          |
| verified / checked           | vérifié                                                                          | TRANS      | "certifié" or "audité" make a claim Elume does not make                                              |                                                                          |
| "node says" (RPC)            | selon le nœud (non prouvé)                                                       | TRANS      | "d'après le RPC" is jargon                                                                           | OKX "nœuds"                                                              |
| batch of calls               | lot d'appels                                                                     | TRANS      | "batch" is jargon                                                                                    | MetaMask "Vente par lot"                                                 |
| user operation               | opération utilisateur (UserOperation)                                            | TRANS+EN   |                                                                                                      | ERC-4337 name kept in brackets                                           |
| smart account                | compte intelligent                                                               | TRANS      |                                                                                                      | MetaMask "Compte intelligent"                                            |
| account                      | compte                                                                           | TRANS      |                                                                                                      |                                                                          |
| address                      | adresse                                                                          | TRANS      |                                                                                                      |                                                                          |
| delegate / delegation (7702) | déléguer / délégation                                                            | TRANS      |                                                                                                      | MetaMask "Vous repassez à un compte standard (EOA)"                      |
| order / fill                 | ordre (ordre à cours limité) / exécution                                         | TRANS      | "commande" means a shop order                                                                        | French finance usage                                                     |
| permit (Permit2 signature)   | signature Permit / Permit2                                                       | EN         |                                                                                                      | Rabby "Approbation Permit2 du token"                                     |
| typed data                   | message structuré (EIP-712)                                                      | TRANS      | "données typées" (Rabby) is a calque                                                                 |                                                                          |
| message (personal_sign)      | message                                                                          | TRANS      |                                                                                                      | MetaMask "Message"                                                       |
| raw signature                | signature brute                                                                  | TRANS      |                                                                                                      | Ledger "données de contrat brutes"                                       |
| gas                          | gas (m.)                                                                         | EN         | "gaz" is acceptable; "carburant" is wrong                                                            | OKX, Rabby "frais de gas"; ethereum.org "gaz"; open question             |
| fee (network fee)            | frais de réseau (always plural)                                                  | TRANS      | "commission" means a platform fee                                                                    | MetaMask "Frais de réseau"                                               |
| gas price                    | prix du gas                                                                      | EN+TRANS   |                                                                                                      | MetaMask "Prix du gaz"                                                   |
| nonce                        | nonce (m.)                                                                       | EN         |                                                                                                      | MetaMask, Rabby "Le nonce est trop faible"                               |
| block                        | bloc                                                                             | TRANS      |                                                                                                      |                                                                          |
| mined / confirmed            | confirmée; incluse dans le bloc {n}                                              | TRANS      | "minée" is wrong since proof of stake                                                                |                                                                          |
| transaction                  | transaction (f.)                                                                 | TRANS      |                                                                                                      |                                                                          |
| transaction hash             | hash de transaction                                                              | EN+TRANS   | "hachage" names the process, not the result; "empreinte" is Ledger's term but rare in UIs            | MetaMask "hachage de transaction"; Ledger "empreinte"; open question     |
| receipt                      | reçu de transaction                                                              | TRANS      |                                                                                                      | unverified                                                               |
| block explorer               | explorateur de blocs                                                             | TRANS      |                                                                                                      | MetaMask, Ledger, ethereum.org                                           |
| wallet                       | portefeuille                                                                     | TRANS      | "wallet" (Ledger) is an anglicism                                                                    | MetaMask, ethereum.org, Binance                                          |
| seed / recovery phrase       | phrase de récupération; MetaMask's own feature: "phrase secrète de récupération" | TRANS      | "seed" only in a parenthesis                                                                         | MetaMask; Ledger                                                         |
| private key                  | clé privée                                                                       | TRANS      |                                                                                                      | MetaMask                                                                 |
| network / chain              | réseau / chaîne (blockchain in "l'état de la blockchain")                        | TRANS      | "chaîne" alone can read as a TV channel                                                              | ethereum.org "d'autres chaînes telles que Polygon"                       |
| native coin                  | monnaie native du réseau (ETH)                                                   | TRANS      | "jeton natif" contradicts ERC-20 "jeton"                                                             | ethereum.org "monnaie native d'Ethereum"                                 |
| token                        | jeton                                                                            | TRANS      | "token" (Binance, Ledger, Rabby) is common in marketing; "cyberjeton" is official but used by no one | MetaMask, ethereum.org, OKX "jetons"                                     |
| NFT / collection             | NFT (m.) / collection                                                            | EN / TRANS | "jeton non fongible" only as a gloss                                                                 | Rabby "Envoyer un NFT", "Approuver la collection"                        |
| swap                         | échange (swap)                                                                   | TRANS      |                                                                                                      | MetaMask keeps "Swap"                                                    |
| send / transfer              | envoyer / transférer                                                             | TRANS      |                                                                                                      | MetaMask "Envoyer"                                                       |
| receive                      | recevoir                                                                         | TRANS      |                                                                                                      | MetaMask "Vous recevez"                                                  |
| deposit                      | déposer / dépôt                                                                  | TRANS      |                                                                                                      |                                                                          |
| borrow                       | emprunter                                                                        | TRANS      |                                                                                                      |                                                                          |
| stake                        | staker / staking                                                                 | EN-derived | "mettre en jeu" is a gambling sense                                                                  | Ledger "staker"; MetaMask keeps "Stake"                                  |
| sign in (wallet)             | se connecter avec son portefeuille                                               | TRANS      | "s'identifier" is acceptable                                                                         | MetaMask "Demande de connexion"                                          |
| expires / deadline           | expire le … / date limite                                                        | TRANS      | "échéance" sounds like a payment                                                                     | MetaMask "N’expire jamais"                                               |
| proxy / implementation       | proxy (contrat proxy) / implémentation                                           | EN / TRANS |                                                                                                      | MetaMask "Contrat proxy"                                                 |
| verified source code         | code source vérifié                                                              | TRANS      |                                                                                                      |                                                                          |
| descriptor (ERC-7730)        | descripteur ERC-7730                                                             | TRANS      | "fichier de signature claire" is longer                                                              | unverified                                                               |
| token list                   | liste de jetons                                                                  | TRANS      |                                                                                                      |                                                                          |
| points                       | points                                                                           | TRANS      | "crédits" is acceptable; avoid "récompenses"                                                         |                                                                          |
| plan (subscription)          | abonnement                                                                       | TRANS      | "plan" means a map or a plan; "forfait" suggests a mobile plan                                       |                                                                          |
| top-up / point pack          | pack de points / recharge                                                        | TRANS      |                                                                                                      |                                                                          |
| AI explanation               | explication par l'IA                                                             | TRANS      | "AI" in French is IA                                                                                 |                                                                          |
| "In plain words"             | En clair                                                                         | TRANS      | "En termes simples" is longer                                                                        | Ledger "En clair :"                                                      |
| "Original (English)"         | Original (anglais)                                                               | TRANS      | lower-case language name                                                                             |                                                                          |
| Simple / Pro view            | Vue simple / Vue détaillée                                                       | TRANS      | "Pro" can be misread as a paid tier                                                                  |                                                                          |

## 4. Grammar notes for templates with inserted values

**Elision decides the build.** _le, la, de, que, ce, si, ne_ elide before a vowel _sound_. A slot's
first sound is unpredictable:

| Value       | Spoken as            | Article or preposition |
| ----------- | -------------------- | ---------------------- |
| USDT        | "u-ess-dé-té"        | d'USDT                 |
| ETH         | "eth" or "é-té-ache" | d'ETH                  |
| Uniswap     | "uni-"               | d'Uniswap              |
| DAI         | "daï"                | de DAI                 |
| Permit2     | "per-"               | de Permit2             |
| 0x8c79…b9A9 | "zéro x…"            | de 0x…                 |

The usage "d'USDT" vs "de USDT" is mixed in the press (unverified count). So:

- Never write `de {symbol}`, `le {name}`, `l'{x}`, `que {name}` or `si {x}`.
- Use a fixed noun or a possessive in front of the slot: "**vos** {symbol}", "**le jeton** {symbol}",
  "**l'adresse** {addr}", "**le contrat** {name}" (only when Elume knows it is a contract), and
  "**à** {name}" (_à_ does not elide, and a bare name takes no article, so there is no _au_).
- Amounts come before symbols, so they need no preposition: "1 000,5 USDT", "des frais d'environ 0,0021 ETH".
  Digits do not elide: "de 8 ETH".
- The brand starts with a vowel: "d'Elume", "qu'Elume", "l'outil Elume".
  Give Elume masculine agreement when needed (_l'outil_), but prefer repeating "Elume" to using _il_.

**Gender of slot values is unknown.** Permit2, a token symbol and an address have no reliable gender.
Never let an adjective, participle or pronoun agree with a bare slot. Refer by role: "ce contrat",
"cette adresse", "ce jeton".

**Agreement inside templates.**

- _illimité_ agrees: "une autorisation illimitée", "un montant illimité", "des autorisations illimitées".
  The amount cell alone is "illimité", agreeing with an implied _montant_.
- A fronted participle agrees with the subject: "Simulée sur l'état actuel…, cette transaction…".
- "jusqu'à ce que" takes the subjunctive: "jusqu'à ce que vous la **révoquiez**".

**Plurals.** `Intl.PluralRules('fr')` has `one`, `many` and `other`. Checked in Node 22, ICU 78.2:

- 0 → one, 1 → one, 1.5 → one, 2 → other.
- 1 000 000 → many, 2 000 000 → many, 1 000 001 → other.

So "0 point", "1,5 point", "2 points" and "1 000 000 de points". The `de` belongs to `many`, because _million_ is a noun.
The English shell hard-codes `n === 1 ? '1 point' : …` (e.g. `src/lib/ui/i18n/en.ts`). That rule is false in
French. Use `count(n, { one: 'point', many: 'de points', other: 'points' })` from
`src/lib/ui/i18n/format.ts`. In prose "aucun appel" reads better than "0 appel". Token symbols are invariable: "2 USDT".

**Word order.** Some English templates split a sentence around a slot and rely on the English
possessive. In `src/lib/ui/result/card.ts`: `['Your account currently runs', '’s code (an EIP-7702 delegation)']`
and `` `${who.short}’s ${slot}` ``. French needs "le code de {addr}", with the slot _after_ the noun. Write these as
whole-sentence functions, not as fragments.

**Lists.** `Intl.ListFormat('fr')` gives "USDT, USDC et DAI". French uses no serial comma.

**Capitalisation.**

- Sentence case for titles, labels and buttons: "Demande de signature", not "Demande De Signature".
- No capital after a colon.
- Lower case for languages, months and days ("anglais", "novembre").
- Accents on capitals are mandatory: "À", "État", "Échec" (MetaMask: "Échec de la révocation").

**Verbatim quotes.** The contract's revert reason stays in its original language, inside « », and is never
translated. If you need to say what it is, add "(message du contrat)" outside the quote.

## 5. Typography and formatting

| Item                  | Rule                                                                      | Example _(real spaces)_                  |
| --------------------- | ------------------------------------------------------------------------- | ---------------------------------------- |
| `:`                   | U+00A0 before, normal space after                                         | `Fonction : transfer`                    |
| `; ! ?`               | U+202F before                                                             | `Que fait cette demande ?`               |
| guillemets            | « U+202F text U+202F »                                                    | `« Min return not reached »`             |
| `%`                   | U+00A0 before (Intl gives this)                                           | `12,5 %`                                 |
| grouping              | U+202F (Intl fr-FR); fr-CA gives U+00A0. Both are fine; never hand-format | `1 000,5`                                |
| currency              | Intl fr-FR                                                                | `1 234,50 €`, `1 234,50 $US`             |
| token amount          | number from Intl, then U+00A0, then the symbol (the code inserts it)      | `1 000,5 USDT`                           |
| units                 | U+00A0 between number and unit                                            | `21 000 unités de gas`, `2 gwei`, `30 s` |
| apostrophe            | ’ (U+2019) consistently; MetaMask fr strings use ’ 1 021× and ' 304×      | `l’adresse`                              |
| secondary quotes      | “ ” inside « »                                                            |                                          |
| ellipsis in addresses | … (U+2026), no spaces                                                     | `0x8c79…b9A9`                            |
| ordinals              | 1er, 2e (not 2ème)                                                        |                                          |

**Who inserts the spaces.**

1. **Templates** contain the characters themselves, written as ` ` / ` ` escapes in TypeScript so a
   reviewer can see them. Take `Fonction : ${fn}`: a template with a slot followed by `:` puts U+00A0 _after the slot,
   in the template_. A slot value never carries typographic spacing.
2. **The AI sentence** will come back with ASCII spaces, or with none. A deterministic French post-processor
   runs after the model and before the validator:
   - `\s?([;!?])` → ` $1`
   - `\s?:` → ` :`
   - `«\s?` / `\s?»` → U+202F
   - `'` → `’`

   It must skip URLs (`://`, `?q=`), clock times (`22:05`), ratios, hex, `code` spans, and the inside of verbatim
   quotes (the revert reason).

3. The validator checks the final string: no ASCII space or missing space before `; : ! ?`.
4. The shared `count()` in `format.ts` joins number and noun with an ASCII space (`join = ' '`). French needs `' '` there.

EU legal text (EUR-Lex) writes «crypto-actif» with no inner spaces. That is the Publications Office house style.
Do not copy it for UI text.

**Code check: the validator's number parser.** `src/lib/explain/validate.ts` (`NUMBER`, `valuesOf`) reads digits
grouped by `, _ ' U+2009 U+202F` and a decimal `.` only. A French AI sentence saying "1 000,5 USDT" is read as
"1000" and "5", and U+00A0 grouping (fr-CA) is not read as grouping at all. So the French output cannot be checked against
the card's numbers until that parser is locale-aware. This is an engineering issue, not a writing one. Do not "fix" it by
writing English decimals in French.

**Verdict list.** The English verdict regexes in `src/lib/explain/locales.ts` include _safe, secure, trusted, scam, fine,
normal, official, audited, recommend, advis-_. The French list must cover the §7 words. Note that "Safe" (the multisig wallet)
is a name and stays as it is.

**Numbers.** Use a decimal comma. Because the comma is also the list separator, do not list bare numbers
with commas: write "1,5 ETH et 2 USDT", or use "·".

**Dates and times.**

- `Intl` fr-FR long + short gives "22 novembre 2026 à 22:05"; medium gives "22 nov. 2026, 22:05".
- fr-CA writes "22 h 05". That is acceptable to a Québec reader, but the target is fr-FR.
- Elume shows UTC outside zh. `localTime` in `src/lib/format/time.ts` gives "22 nov. 2026, 21:05 UTC" for `fr`
  (short month, 24-hour clock, " UTC" appended with an ASCII space). That is good French. Only the space before "UTC" should be U+00A0.
- In a sentence, dates take _le_: "le 22 novembre 2026".

**Line breaking.**

- Never break between a number and its unit, before `: ; ! ? »`, or after `«`. The no-break spaces handle this.
- `hyphens: auto` with `lang="fr"` is safe.
- French runs about 15–25 % longer than English (rule of thumb, unverified for Elume's strings).
- **Card label budget.** In `src/lib/ui/result/Overview.svelte`, `.rows` uses `grid-template-columns: auto minmax(0, 1fr)`:
  the label column grows to fit the longest label and squeezes the values. `.d-row` in `Layers.svelte` is fixed at 5.5rem,
  about 11 characters at `--text-sm`. Keep row labels ≤ 12 characters: "Autre partie" is 12, "Réexécution" is 11.

## 6. Sensitivities

- **"sûr"** means both _safe_ and _sure_. "Ce n'est pas sûr" reads as a safety verdict. For uncertainty write
  "incertain", "non établi" or "indéterminé".
- **"Fait"** alone means _Done_, and "Contrepartie" also means _in exchange_. Both are rejected as labels (§8).
- **"allocation"** evokes social benefits (_allocations familiales_). Use _autorisation_.
- **"jeton"** is also a casino chip. That is accepted industry usage, but keep every gambling word out:
  miser, parier, gagner, jackpot, chance.
- **Plus tard** is a "remind me later" button word. It does not translate _Later_ (§8).
- **Réclamer** is the airdrop "Claim" button. It does not translate the _Claim_ grade (§8).
- **Anglicisms.** French readers tolerate technical English (nonce, gas, NFT, Permit2). The Loi Toubon (1994) requires French
  for consumer-facing descriptions of goods and services in France. Explain each English term in French at least once
  (the glossary page). Whether the law reaches Elume is unverified and legal, not editorial.
- **Variety.** Write France-norm international French. Québec readers accept it in tech; "courriel" is not needed,
  though MetaMask itself uses "un courriel". Avoid France-only colloquialisms ("en mode", "top").
  Don't use a French flag for the language picker: write "Français".
- **The tagline** "Explain what you sign. Show what it does." uses two English imperatives. The French
  infinitive pair, "Expliquer ce que vous signez. Montrer ce que cela fait.", reads as a mission statement,
  which is natural for French taglines. Do not use imperatives ("Expliquez…"), because they read as orders to the reader.
- **Dramatic verbs.** "vider votre portefeuille" (drain) is fine in help text, but never as a statement about a specific request.
  Elume states what the request lets the other party do.

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

**Vocabulary of the French regulator (AMF).**

- Under MiCA the terms are **crypto-actif** and **prestataire de services sur crypto-actifs (PSCA)**.
  AMF: "Liste des prestataires de services sur crypto-actifs (PSCA) agréés"
  (https://www.amf-france.org/fr/espace-professionnels/fintech/mes-relations-avec-lamf/prestataire-de-services-sur-crypto-actifs-psca/liste-des-psan-radies).
- The pre-MiCA national regime used **PSAN** and **actifs numériques**, and these still appear on AMF pages:
  "Liste des PSAN radiés", "Conservation d’actifs numériques".
- So write _crypto-actifs_ if Elume ever needs the regulatory word, and _jetons_ in product text.
  Never call Elume a _prestataire_, _agréé_, _enregistré_ or _régulé_.

**Why no verdict is also a legal line.** MiCA (FR text, Art. 3) defines «fourniture de conseils en crypto-actifs»:
"le fait d’offrir, de donner ou d’accepter de donner des recommandations personnalisées à un client …
concernant une ou plusieurs transactions relatives à des crypto-actifs"
(https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:32023R1114).

"Vous devriez signer" or "Ne signez pas" about one specific transaction is a personalised
recommendation about a transaction. Elume's rule keeps it clear of that definition. This is a reading,
not legal advice: unverified with counsel.

**Mandatory risk text.** Elume promotes no crypto-asset, so the MiCA Art. 7(1)(e) statement for crypto-asset
marketing does not apply: «La présente communication commerciale n’a été ni examinée ni approuvée par une autorité
compétente…». Do not add it, and do not imitate platform disclaimers. Paymium's "L’investissement en crypto-actifs
vous expose à des risques…" would wrongly suggest Elume sells investments. The AMF reminds that an offer "comporte
des risques de perte partielle ou totale du capital investi"
(https://www.amf-france.org/fr/espace-epargnants/proteger-son-epargne/crypto-actifs-bitcoin-etc/que-faut-il-savoir-avant-de-participer-une-offre-au-public-de-crypto-actifs).
That is the investment register, not Elume's.

**Words never to use about a request, an address or a contract:**

- _sûr_, _sécurisé_ (Ledger markets itself as "le wallet crypto le plus sécurisé", which is a product claim, not ours)
- _sans risque_, _risqué_ as a verdict, _garanti_
- _fiable_ / _de confiance_ (Rabby's "Fiable" label)
- _légitime_, _arnaque_, _frauduleux_, _malveillant_, _dangereux_
- _recommandé_, _conseillé_, _conseil_, _nous vous recommandons_ (ethereum.org's phrase, fine for a guide, wrong for Elume)
- _vérifié_ is allowed only for what Elume itself computed. Write "code source vérifié sur Sourcify" as a fact,
  never "contrat vérifié" as reassurance.

**"Not a verdict", natural French (copy these):**

- "Elume ne vous dit jamais s'il faut signer." (landing)
- "La décision de signer vous appartient." (very natural; fine after any summary)
- "Elume décrit ce que fait la demande, ce qu'elle permet à d'autres, et ce qui reste inconnu ;
  il ne porte pas de jugement." _(real spaces in §8 style)_
- For a simulation, borrow OKX's register: "Résultat dans ces conditions, pas une promesse."
- AI line: "Rédigé par une IA, ce texte peut contenir des erreurs. La carte montre ce qu'Elume a vérifié."

## 8. The 12 sample strings

| #   | English                                                                                     | Native (real spaces)                                                                                                             | Confidence | Note                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | Expliquer ce que vous signez. Montrer ce que cela fait. (h1 : Comprendre ce que vous signez.)                                    | medium     | Infinitives make a slogan; "cela" is more neutral than "ça". Alternative h1: "Comprenez ce que vous signez."                                             |
| 2   | Content (What you are signing)                                                              | Contenu (Ce que vous signez)                                                                                                     | high       |                                                                                                                                                          |
| 3   | With                                                                                        | Autre partie                                                                                                                     | medium     | "Avec" alone is not a French label; "Contrepartie" is ambiguous; "Destinataire" or "Bénéficiaire" are only right for some roles. Alternative: "Avec qui" |
| 4   | Simulated (mined: Re-run)                                                                   | Simulation (Réexécution)                                                                                                         | medium     | A noun label reads better than the participle "Simulé". "Rejouée" is an alternative for the mined case                                                   |
| 5   | Later                                                                                       | Ensuite                                                                                                                          | medium     | Means "what stays possible afterwards". Never "Plus tard" (a postpone button). Alternative: "Après signature" (16 chars, over budget)                    |
| 6   | Fact                                                                                        | Constat                                                                                                                          | low        | "Fait" reads as "Done". "Constat" is something established by observation. Alternative: "Établi"                                                         |
| 7   | Simulation                                                                                  | Simulation                                                                                                                       | high       |                                                                                                                                                          |
| 8   | Claim                                                                                       | Déclaration                                                                                                                      | medium     | A third party's statement taken on its word. Not "Réclamation" or "Revendication". Alternative: "Affirmation"                                            |
| 9   | Inference                                                                                   | Interprétation                                                                                                                   | low        | Signals uncertainty; "Déduction" sounds certain. Alternative: "Supposition" (too weak?)                                                                  |
| 10  | unlimited                                                                                   | illimité                                                                                                                         | high       | Agrees with its noun: "autorisation illimitée"                                                                                                           |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | Vous autorisez Permit2 à transférer vos USDT sans limite ; cette autorisation reste en vigueur jusqu’à ce que vous la révoquiez. | medium     | See the slot table below. "transférer" vs "prélever" (debit-mandate image): reviewer                                                                     |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | Simulée sur l’état actuel de la blockchain, cette transaction échoue : « {reason} ».                                             | high       | "Simulée" agrees with _transaction_. The reason stays verbatim inside « »                                                                                |

Slot behaviour for #11 and #12 _(real spaces)_:

- Spender is a named contract: "Vous autorisez Permit2 à transférer vos USDT sans limite ; …". No inflection, because _à_ plus a bare name has no article.
- Spender is an address: "Vous autorisez l’adresse 0x8c79…b9A9 à transférer vos USDT sans limite ; …".
  The template supplies "l’adresse". The slot never follows _le_.
- Other symbols: "vos ETH", "vos DAI". The possessive _vos_ removes every elision question.
  An NFT collection needs its own template: "vos NFT de la collection {name}". The fixed article belongs to _collection_.
- A capped amount: "à transférer jusqu’à 1 000,5 USDT de votre compte". The amount comes before the symbol, so no _de_ touches the symbol.
- #12 real: "Simulée sur l’état actuel de la blockchain, cette transaction échoue : « Min return not reached »."
  The U+00A0 before ":" and the U+202F inside « » are in the template. The reason text is untouched.

## 9. Open questions for the native reviewer

1. Grade words: is "Constat · Simulation · Déclaration · Interprétation" a set a French reader understands at a glance? Or is
   "Établi · Simulé · Déclaré · Déduit" (participles) clearer?
2. "Autre partie" vs "Avec qui" vs "Contrepartie" for the _With_ row.
3. "Ensuite" for _Later_: does it say "what remains possible after you sign", or only "next step"?
4. gas vs gaz: OKX and Rabby write "gas", while ethereum.org and MetaMask write "gaz". Which one looks more native to a French crypto user?
5. "hash de transaction" vs "identifiant de transaction" vs "empreinte de transaction" (Ledger).
6. "transférer vos USDT" vs "prélever vos USDT" vs "dépenser vos USDT" (MetaMask) in the approval sentence.
7. Does "jusqu'à ce que vous la révoquiez" read naturally in a one-line card, or is "tant que vous ne la révoquez pas" better?
8. Should French text say "le smart contract" once to match Binance and exchange marketing, or only "contrat intelligent"?
9. Should Belgian and Swiss readers get fr-BE / fr-CH number formats from Intl? fr-CH gives "1 234.50 €" for currency.
   Or should it stay fr-FR everywhere?
10. Does the Loi Toubon point (§6) need a legal check for an online tool run from outside France?
