# The signing boundary of getvela.app

Spec 113, option B (owner, 2026-12-15). The web wallet stays at `wallet.getvela.app` and the passkeys' rpId stays
`getvela.app`. A compromised wallet build must not get an assertion from those passkeys without SignThis. The wallet's
own code and headers cannot guarantee that, because a compromised build controls both. The controls below live in the
Cloudflare zone, outside every Worker deploy.

## What to apply

`infra/cloudflare/getvela-zone-guard.json`, three rules:

| Phase | Rule (`ref`) | Effect |
| --- | --- | --- |
| `http_response_headers_transform` | `vela_spec113_passkeys_signthis_only` | On every host but `signthis.getvela.app`, set `Permissions-Policy` to the wallet's list with `publickey-credentials-get=()` and `publickey-credentials-create=()` |
| `http_request_firewall_custom` | `vela_spec113_no_service_worker` | On the same hosts, block a request with `Service-Worker: script` (a service worker could answer pages itself, without the header) |
| `http_request_firewall_custom` | `vela_spec113_no_related_origins` | Block `getvela.app/.well-known/webauthn`, so no site deploy can list other origins for the passkeys |

```sh
node scripts/ops/zone-guard.mjs --plan                          # what would change
CLOUDFLARE_API_TOKEN=… node scripts/ops/zone-guard.mjs --plan   # exact, against the zone
CLOUDFLARE_API_TOKEN=… node scripts/ops/zone-guard.mjs --apply
```

The token needs Zone Read, Transform Rules Edit and Zone WAF Edit for `getvela.app`. The script adds or updates only these
three rules (by `ref`) and leaves every other rule as it is. It warns about a `skip` rule that runs before the block
rules, and about a later rule that rewrites `Permissions-Policy`. Running it again changes nothing.

The wallet registers no service worker, and SignThis does not use the zone's header, so nothing that works today needs
either rule to be off.

## How to verify

```sh
CLOUDFLARE_API_TOKEN=… node scripts/ops/check-signing-boundary.mjs
```

Read only. It lists the hosts (spec 113 §1.2, plus the zone's Workers custom domains, Pages domains and DNS records
when the token can read them; `--hosts` adds more). For each host it checks the header on `/` and on a path that does
not exist, that a service-worker script request is blocked, and, in Chromium with a virtual authenticator holding a
throwaway credential, that `navigator.credentials.get({ rpId: "getvela.app" })` is refused. On SignThis it checks the
opposite. On the apex it checks that `/.well-known/webauthn` lists no origins. A DNS record that is not proxied fails:
the zone's rules never see its traffic. Exit code 0 only when every host passes.

Run it after `--apply`, after any change to a Worker or route under `getvela.app`, and before each release.

The `popup` column is informational and stays `allowed`. See "What remains".

## If the transform rule does not reach Worker responses

Cloudflare's documentation does not say whether response header transform rules apply to responses that Workers
generate. The probe answers this. If `header` is `none` or `allows` on a Worker host after `--apply`:

1. Set the same header in each Worker on the zone (the wallet already does under `getvela.app`: `_headers` and
   `hooks.server.ts`, value `SIGNING_DOMAIN_PERMISSIONS_POLICY`). Every service under `getvela.app` needs it.
2. State it plainly: this is weaker. A compromised deploy of a Worker controls its own headers, so the header then
   protects against a forgotten or careless service, not against a compromised wallet deploy. The service-worker and
   Related Origins blocks are request-phase rules and still apply.
3. Record the probe's result in spec 113 and in the whitepaper's A.11.

## What remains

- **`about:blank` and `blob:` documents.** A page of the wallet can open `window.open()` (an `about:blank` window of its
  own origin) or a `blob:` page of its own origin, top-level, and call WebAuthn from it. No response delivers that
  document, so no `Permissions-Policy` applies, and Chromium 159 allows the call. Verified hermetically (known-hole
  tests N1b, N1c in `app-web/vela-wallet/e2e/signing-boundary.e2e.ts`) and in production (the probe's `popup` column).
  No zone rule can close it. The browser closes it only for a wallet on another registrable domain (spec 113 option A).
- **A service worker registered before the block** keeps running. The wallet has never registered one.
- **Firefox and Safari** were not tested here. Whether they apply this header is not established.
- **Whoever controls the zone or SignThis's deploy**, and the browser, operating system and authenticator: as spec 113 §5.
