# identicons-esm 1.0.1 (vendored)

- What: `dist/core-_pDHbirr.mjs` of the npm package `identicons-esm@1.0.1`, the
  Nimiq identicon generator, copied here as `core.js`.
- Source: https://github.com/onmax/nimiq-identicons (npm `identicons-esm`),
  the same version the owner's wallet (vela-wallet) uses and conforms to.
- Licence: MIT (`"license": "MIT"` in the package's `package.json`).
- Changes: the import of `@nimiq/utils/validation-utils` is replaced by a stub
  (`isValidAddress: () => false`): Elume seeds every icon with
  `shouldValidateAddress: false` (Ethereum addresses are not Nimiq
  addresses), so Nimiq address validation is never reached. Nothing else
  changed.
- Why vendored: self-hosted (no CDN), loaded lazily by
  `src/lib/ui/identity/nimiq.ts`.
- Checked: `src/lib/ui/identity/nimiq.spec.ts` against vela-wallet's
  conformance vectors (`rust/crates/vela-core/tests/vectors/identicon.json`).
