#!/usr/bin/env bash
# Does this release binary expose no developer feature? (spec 095, kept for
# every published build when the Mac App Store path went — spec 111 D8)
#
#   ./scripts/check-release-binary.sh <path to the vela-wallet executable>
#
# Run on a RELEASE build: the macOS bundle's Contents/MacOS/vela-wallet (any
# architecture), the Linux binary, or vela-wallet.exe. Three assertions:
#
#   1. No developer switch (owner rule, 2026-10-02): every `VELA_*` variable
#      the app reads through `dev_env::var!`/`var_os!`/`flag!` is compiled out
#      of a release build, name and all. The names are taken from the source,
#      so a new switch is covered the moment it is written.
#   2. Not the updater's local test flavor (`--features update-test`): a
#      release key made on a developer's machine and a loopback feed.
#   3. Its platform passkeys are getvela.app's (§35): a test build's passkey
#      domain (`TEST_RP_DOMAIN`, read at compile time) is read only by a test
#      build, so a release binary never holds it — checked against the
#      domain this environment names, which is the build's own when the
#      build script runs this check.
#
# Pure inspection: grep over the bytes, no network, no signing identity, the
# same on every platform. (Until spec 111 this was check-store-binary.sh,
# which also refused private macOS API for App Store review; there is no
# store build any more, so that half went with it.)
set -euo pipefail

die() { echo "error: $*" >&2; exit 1; }

[[ $# -eq 1 ]] || die "usage: $0 <vela-wallet executable>"
binary="$1"
[[ -f "$binary" ]] || die "no such file: $binary"

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
failed=0
fail() { echo "FAIL: $*" >&2; failed=1; }

# 1. Developer switches. Every literal handed to the dev_env macros. grep -c,
#    not grep -q: under pipefail -q exits early and the writer dies of
#    SIGPIPE, which reads as a failure.
switches="$(grep -rhoE 'dev_env::(var|var_os|flag)!\("VELA_[A-Z0-9_]+"\)' "$project_root/src" |
  sed -E 's/.*"(VELA_[A-Z0-9_]+)".*/\1/' | sort -u)"
[[ -n "$switches" ]] || die "found no dev_env switches in $project_root/src — has the macro moved?"
count=0
while IFS= read -r name; do
  count=$((count + 1))
  if [[ "$(LC_ALL=C grep -a -c -- "$name" "$binary" || true)" != 0 ]]; then
    fail "developer switch compiled in: $name (a release build must not read it — build without dev-fixtures, in --release)"
  fi
done <<<"$switches"

# 2. Not the updater's local test flavor (`--features update-test`, README
#    "Updates"): a key made on a developer's machine and a loopback feed. The
#    marker is the constant `updater::TEST_FLAVOR_MARKER`, read from the source.
marker="$(sed -n 's/.*TEST_FLAVOR_MARKER: &str = "\([^"]*\)".*/\1/p' "$project_root/src/updater.rs")"
[[ -n "$marker" ]] || die "found no TEST_FLAVOR_MARKER in src/updater.rs — has it moved?"
if [[ "$(LC_ALL=C grep -a -c -- "$marker" "$binary" || true)" != 0 ]]; then
  fail "the updater's local test flavor is compiled in (build without --features update-test)"
fi

# 3. The test passkey domain (§35). The source must still read it only in a
#    test build (`executor::passkey::TEST_RP_DOMAIN`, gated on
#    `production_guard::TEST_BUILD`) — if that gate has moved, this check
#    says so rather than passing on nothing — and the domain this
#    environment names must not be in the binary.
passkey_rs="$project_root/src/executor/passkey.rs"
if ! grep -q 'const TEST_RP_DOMAIN: Option<&str> = if crate::executor::production_guard::TEST_BUILD {' "$passkey_rs" ||
  [[ "$(grep -c 'option_env!("TEST_RP_DOMAIN")' "$passkey_rs" || true)" != 1 ]]; then
  die "the test passkey domain is no longer read behind TEST_BUILD in src/executor/passkey.rs — has it moved?"
fi
rp_checked="no test passkey domain named here"
if [[ -n "${TEST_RP_DOMAIN:-}" ]]; then
  rp_checked="not the test passkey domain ${TEST_RP_DOMAIN}"
  if [[ "$(LC_ALL=C grep -a -c -F -- "$TEST_RP_DOMAIN" "$binary" || true)" != 0 ]]; then
    fail "the test passkey domain is compiled in: $TEST_RP_DOMAIN (a release build's platform passkeys are getvela.app's — build in --release without dev-fixtures)"
  fi
fi

if (( failed )); then
  exit 1
fi
echo "ok: none of $count developer switches, not the update test flavor, $rp_checked"
