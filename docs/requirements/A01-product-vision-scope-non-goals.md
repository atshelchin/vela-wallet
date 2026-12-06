# A01 · Product Vision, Scope & Non-Goals ("Does Less on Purpose")

| | |
|---|---|
| **Epic** | A — Product Foundations & Cross-Cutting |
| **Status** | ✅ Shipped |
| **Owner** | Shelchin |
| **Depends on** | — |
| **Related** | A02, A03, N01, all epics (this scopes them) |

## 1. Summary

Vela is **an open-source, self-custodial wallet for ETH and ERC-20s** whose entire product thesis is
*deliberate minimalism*: "a wallet that does less — on purpose." Every feature must earn its place
against a smaller attack surface. This doc fixes the scope and the **non-goals** so that later PRDs
inherit a consistent "what we will and won't build" boundary.

## 2. Background & context

Most wallets grow into NFT galleries, swap aggregators, DeFi dashboards, and in-app dApp browsers —
each a new attack surface and audit burden. Vela treats the feature *gap* as a security virtue:
"fewer paths to attack, fewer moving parts to audit." For a while the product took on one exception, an
in-app dApp browser on iOS, Android and desktop; spec 111 (2026-12-06, B7) removed it, and then the phone
and desktop apps themselves (D8, D9). dApps reach the wallet through the browser extension, which injects the provider into ordinary
pages, and through Vela Connect (Epic K). Everything still goes through one signing path.

## 3. Users & stories

- As a **self-custody user**, I want a wallet that does the core things correctly, so that I trust it with real money.
- As a **security-minded user**, I want the product to *refuse* risky surface area, so that I'm protected by design, not by discipline.

## 4. Functional requirements

- **FR-1** — In scope: seedless passkey identity (Epic B), send/receive (H), multi-chain balances & pricing (D/E), clear signing (I/J), dApp connect via the browser extension's provider and Vela Connect (K).
- **FR-2** — Explicit non-goals: **no NFT gallery, no built-in swaps, no DeFi dashboard, no fiat on-ramp, no token/airdrop**. (An in-app dApp browser was a non-goal, then shipped on iOS, Android and desktop, and is a non-goal again since spec 111, B7.) No multisig and no address book either (spec 111, B1/B6).
- **FR-3** — Supported assets: **native coins and ERC-20s** across the 24 built-in mainnets (F01); the built-in tokens are USDC, USDT, USDT0 and DAI (spec 111 B4), any other ERC-20 is added by address (D03); native-coin gas per chain (plus Tempo's stablecoin gas, G10).
- **FR-4** — Any proposed feature must state which non-goal it does or doesn't cross, and justify the added surface.

## 5. Non-functional requirements

- **NFR-1** — Openness: MIT-licensed app + its backend service (the relay), self-hostable (A06/N02). (Spec 111 removed the other Vela services.)
- **NFR-2** — Runs in the browser with nothing to download; the one shell (the web wallet, also built as the browser extension) runs the shared Rust core as wasm, so the rules live in the core, not in the UI (A04). (The desktop app, a second shell on the same core, was removed in spec 111 D9.)

## 6. UX / flow notes

Product surface stays small enough that the home screen (D01) can be activity-first, not a feature grid. Copy leans on "less is safer" (see N — thought-leadership framing lives in content, not the app).

## 7. Acceptance criteria

- [ ] **AC-1** — The shipped app contains none of the FR-2 non-goals.
- [ ] **AC-2** — Supported-asset claims match F01's chain list and the built-in token table (`rust/crates/vela-core/src/app/token_registry.rs`; D04).
- [ ] **AC-3** — Every other PRD references A01 for its scope boundary.

## 8. Out of scope / non-goals

- Brand voice / taglines — see **A02**. Privacy/no-token specifics — see **A03**.

## 9. Dependencies, risks & open questions

- **Risk:** scope creep; each new surface must be weighed against the minimalism thesis.
- **Open question:** None (vision is settled; roadmap additions must still honor the non-goals).

## 10. Source anchors

- `app-web/getvela.app/src/routes/+page.svelte` — positioning & "does less" framing.
- `docs/CONTENT-SOURCE-100-CLUES.md` — clues 1, 2, 8, 11, 13, 14, 15.
