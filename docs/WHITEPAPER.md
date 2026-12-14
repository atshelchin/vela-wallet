# Vela Wallet — Whitepaper

The whitepaper is part of the site's docs and is rendered at
**<https://getvela.app/zh/docs/whitepaper>** (中文) and
**<https://getvela.app/docs/whitepaper>** (English).

Source (Markdown, in this repository):

- 中文: [`app-web/getvela.app/src/content/docs/zh/whitepaper.md`](../app-web/getvela.app/src/content/docs/zh/whitepaper.md)
  — the owner's text.
- English: [`app-web/getvela.app/src/content/docs/whitepaper.md`](../app-web/getvela.app/src/content/docs/whitepaper.md)
  — its translation. The site's i18n pipeline treats the English file as the
  source: after changing either, keep the two saying the same thing and run
  `bun run i18n:stamp:doc zh/whitepaper.md` in `app-web/getvela.app`.

It covers why Vela exists, what it is, whom it is for, its nine product
principles and how each is delivered, what you have to trust, and Appendix A —
the account specification **VELA-ACCOUNT-001**. The appendix's machine-readable
half is in [`docs/spec/VELA-ACCOUNT-001/`](spec/VELA-ACCOUNT-001/):
`parameters.json` (addresses, versions, encodings) and `vectors.json` (test
vectors). CI fails when the code drifts from either
(`rust/crates/vela-core/tests/spec_account_001.rs`,
`app-web/vela-wallet/src/lib/services/spec-account-001.test.ts`,
`scripts/spec/independent-client.mjs`). The chain-side values are re-read with
`node scripts/spec/verify-account-001-onchain.mjs` (read-only).
