# Releasing Vela Wallet

> For whoever cuts the next release — a person or an agent. Claude Code reaches this through the
> owner's `vela-release` skill when the owner says 发布版本 / 发版 / release.

Vela is the **web wallet** (wallet.getvela.app) (spec 111 D8/D9/D15). There is no phone, desktop,
browser-extension or store package of Vela's own: an app store must never be a precondition for a
person to reach their assets. What a release attaches is **SignThis's Chrome extension**, built from
`services/signthis` at the release commit — the signing page the wallet may use, self-distributed
(the zip on the GitHub Release, loaded unpacked), never listed on the Chrome Web Store.

A release is **one push**: `git push origin release/vX.Y.Z`. `.github/workflows/release.yml` builds
SignThis's extension from that commit (refused unless its `H` is one the core pins), creates the tag
and the GitHub Release at it, and fast-forwards the `released` branch, which is what Cloudflare
deploys the web wallet from. The specs behind this: 063 (channels), 064 (release from the branch),
066 (calendar versions), 081 (provenance), 111 D8/D9/D15 (the web wallet only). Read `.github/workflows/release.yml` once before starting; it is the source
of truth if this file and it disagree.

## Never

- Never push a `release/v*` branch without the owner's explicit "go" **for this version**. The push
  publishes the SignThis package and deploys the production web wallet. Approval for one release is not
  approval for the next.
- Never create or push a tag by hand, and never tag main. The tag is made by `release.yml` at the
  release branch's head.
- Never upload SignThis's extension to the Chrome Web Store or any other store (spec 111 D8). The
  Release is its one channel.
- Never put signing material on GitHub.
- Never re-release a version from a different commit, and never replace a published package. Once
  the tag exists, a fix is a new version.
- Never force-push `released`. It only moves forward.
- Never change `services/signthis/extension.pub`: it fixes SignThis's extension id, which the wallet
  pins (`signthis::pins::EXTENSION_ID`).

## 0. Agree three things with the owner first

1. **The version.** Run `scripts/check-release-version.sh <candidate>`; it says yes or why not.
   - **The 0.9 line**: 0.9.N+1 is allowed (next revision only, no skips) **until the first calendar
     version exists**. 0.x publishes as a pre-release.
   - **Calendar versions (spec 066)**: `YY.M.REVISION`, e.g. `26.10.0` for the first release of
     October 2026, then `26.10.1`. The month is when the release is cut, not when the code was
     written. Never zero-pad. The first calendar release closes
     the 0.9 line for good and publishes as "Latest", not a pre-release. That switch is the owner's
     decision; ask, don't assume.
2. **What goes in.** Normally `origin/main` HEAD. List the open PRs (`gh pr list`) and ask whether
   any must land first.
3. **The go-ahead to push.** Show the version, the commit, the change summary and the release-note
   text, then ask. Do not push before the answer.

## 1. Pre-flight (read-only)

```bash
git fetch origin main --tags
prev=$(gh release list --limit 1 --json tagName -q '.[0].tagName')    # e.g. v0.9.6
git merge-base --is-ancestor "$prev" origin/main && echo "main contains $prev"   # required: `released` only fast-forwards
gh run list --branch main --limit 5            # main's CI must be green on the commit you will release
git log --oneline "$prev"..origin/main         # what changed, for the notes and the owner's summary
scripts/check-release-version.sh X.Y.Z
```

If main's CI is red on that commit, stop and report. Don't release over a red main.

## 2. The release commit

Work in a clean worktree or checkout:

```bash
git switch -c release/vX.Y.Z origin/main
```

Bump the **one declared version**. The gate checks exactly this:

| File | Field |
|---|---|
| `app-web/vela-wallet/package.json` | `"version": "X.Y.Z"` (the web wallet; its About page reads it) |

If main already carries the version, nothing else changes. That is fine.

The release notes — the SignThis package and how to install it — are written by `release.yml`
itself; GitHub adds the PR list (`--generate-notes`). If SignThis's source changed since the last
release, its new `H` must be pinned in the core (`rust/crates/vela-core/src/signthis/pins.rs`) and
listed in `services/signthis/releases.json` first, or the release stops at the `signthis` job.

Check locally what the gate will check, before pushing:

```bash
node -p "require('./app-web/vela-wallet/package.json').version"
scripts/check-release-version.sh X.Y.Z && scripts/check-release-version.test.sh >/dev/null && echo gate-ok
```

Commit as `release: X.Y.Z`, ending with the usual co-author line.

## 3. Push = release (only after the owner's go)

```bash
git push origin release/vX.Y.Z
gh run list --workflow release.yml --limit 1
gh run watch <run-id>
```

Jobs, in order: `gate` → `signthis` (SignThis's extension, built and checked against the pins) →
`publish` (one tag and one Release, files attested) → `released` (fast-forward, which deploys the
web wallet).

If a job fails **before `publish`**, no tag exists yet. Fix it on the release branch with a new
commit and push again; the gate allows it. The SignThis build is the same one `signthis.yml` and
the web job's e2e run on every pull request.

If it fails **after** the tag exists, the version is spent. Fix it in a new version.

## 4. Verify, then report

```bash
gh release view vX.Y.Z    # signthis-extension-<H>.zip and SHA256SUMS
gh attestation verify <a downloaded file> --repo atshelchin/vela-wallet
git ls-remote origin refs/heads/released    # = the release commit
```

Also check that the web wallet's About page reads **X.Y.Z (<short sha>)** at wallet.getvela.app,
once Workers Builds has deployed `released`, and that the downloaded SignThis extension loads
unpacked with the id `akjipodoldpmankbgdefhiljmfjeemhl`.

Report to the owner:
- the Release link;
- anything that failed and how it was fixed.

## 5. Back into main

```bash
gh pr create --base main --head release/vX.Y.Z --title "release: X.Y.Z back into main" --body "…"
```

The owner merges it with a merge commit, as with #402 for 0.9.6. The next release must contain this
one, or `released` refuses to move.

## Traps already met

- **0.9.0–0.9.2:** tagging main after merging meant the packages carried a commit that wasn't on the
  release branch, and the shells showed the design mock's commit. That's why the tag now comes from
  `release.yml`.
- **Versions:** the month rule (spec 066) and no zero padding.
- **`released`:** it must fast-forward. Cut from a main that contains the previous release (step 1).
- **Stale origin/main:** a plain `git fetch` may not move `origin/main` in this checkout; fetch
  `main` explicitly before cutting the branch (step 1 does).

Until spec 111 a release also built Android, iOS and desktop (Linux, Windows, macOS) packages, with
macOS signed by hand on the owner's Mac. Those apps are gone (D8/D9), and with them the
`release-attach.sh` and `macos-attest.yml` steps.
