# sub3 Privacy Policy — DRAFT

> **Draft for legal review. Not legal advice and not in force.** It describes what sub3 actually processes today;
> confirm with a lawyer for the operator's (Shelchin, individual developer) jurisdiction (e.g. GDPR) before publishing at sub3.dev/privacy.

Last updated: [TODO]

## What we process

| Data | Where it comes from | Why |
|---|---|---|
| Wallet addresses | Your wallet, when you sign in or pay | To sign you in, show your memberships and record payments |
| Payments, products, memberships | The Arc blockchain (public) | This is the Service; it is public on chain and cannot be deleted by anyone |
| The site that opened a hosted page (its origin) | Your browser | To issue the session token to that site and show it to you |
| Session tokens | Issued by sub3 | Valid 7 days; we do not store them |
| IP address and request metadata | Our hosting provider (Cloudflare) | Rate limiting, abuse prevention and operations; [TODO: retention] |
| Data in your browser | localStorage / sessionStorage on sub3.dev | Wallet pairing and retry-safe checkout; it stays in your browser |
| Page visits: the page's address with its parameters (on checkout links these name the product and may name a wallet address), the referring page, language, screen size, and a random visitor ID kept in your browser | The statistics script on every page of sub3.dev (Rybbit, at tj.appsdata.org) | To count visits; no session recording; [TODO: who operates the server, retention] |

We do **not** collect names, emails, or payment card data, use advertising trackers, or sell data.

## Third parties

Cloudflare (hosting), RPC providers such as Alchemy (reading the blockchain), the visitor statistics server
(tj.appsdata.org), and the wallet you choose. [TODO: if
Circle Wallets or Gateway are added (milestones M1–M2), describe what Circle processes.]

## Public blockchain data

Transactions on Arc are public and permanent. Anyone can link your wallet address to the payments it made.

## Your rights

[TODO: lawyer to draft for the applicable law — access, deletion of off-chain data, contact.]

## Contact

[TODO: email]
