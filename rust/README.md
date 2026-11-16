# Crux core

All of elume.dev's business rules and business state live here, as
[Crux](https://github.com/redbadger/crux) apps (`crux_core` 0.20). The SvelteKit
app is only the shell: it sends events, performs effects, and renders the view.

```
rust/crates/elume-core       Crux apps. Pure Rust: no I/O, no wasm, no JS.
rust/crates/elume-core-wasm  wasm-bindgen export of crux_core::bridge::Bridge, one class per app.
rust/crates/elume-typegen    facet_typegen → TypeScript types for every app.
scripts/build-core.mjs       builds both into src/lib/core/generated/ (gitignored)
vite/wasm-module.ts          lets the Worker import the wasm pre-compiled
src/lib/core/shell.svelte.ts the generic effect loop (reactive `view`)
src/lib/core/<app>.ts        per-app codec + effect handlers, no rules
```

The same wasm runs in two places:

- **Browser**: streams the `.wasm` asset and drives the UI machine.
- **Worker** (SSR, remote functions): Workers can't compile wasm at runtime, so
  the server build imports the `.wasm` file and wrangler uploads it as a
  `CompiledWasm` module. In `vite dev` and vitest it is compiled from disk.

## The rule

If it decides something about the business (validation, state transitions,
what to show, what to store), it goes in `elume-core` with a Rust test. Shell
code may only translate: user input → `Event`, `Effect` → I/O → output, and
`ViewModel` → markup. A Svelte `$state` is fine for pure UI state (a menu is
open), never for business state.

## Adding an app

1. `elume-core/src/<app>.rs`: `Event`, `Effect` (`#[effect(facet_typegen)]`),
   `ViewModel`, `Model`, `impl App`, tests. Boundary types derive
   `Facet, Serialize, Deserialize`; enums need `#[repr(C)]`; core-internal
   event variants get `#[serde(skip)] #[facet(skip)]`. Call `render()` whenever
   the view changes; the shell only re-reads the view on `Render`.
2. `elume-core-wasm/src/lib.rs`: `bridge!(MyAppCore => elume_core::my_app::MyApp);`
3. `elume-typegen/src/main.rs`: register the app under its own package name.
4. `src/lib/core/<app>.ts`: a `Codec` and a factory passing effect handlers to `Shell`.

## Commands

```sh
bun run core:test    # cargo test, the business rules
bun run core:build   # wasm + TS types (run by dev/build/check/test:unit)
```

Needs `cargo`, the `wasm32-unknown-unknown` target, `wasm-pack`, and `pnpm`
(crux's TS generator calls it).
