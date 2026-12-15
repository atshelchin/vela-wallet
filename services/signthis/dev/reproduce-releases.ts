// Rebuilds every release in releases.json from its own source commit and checks that the build
// gives the same H and the same three file names (DEPLOY.md §1.4: the same commit MUST produce the
// same H on any machine). `bun run dev/reproduce-releases.ts`; exits 1 on any difference.
//
// Each commit is taken from git as it was committed: `<commit>:services/signthis` for a commit of
// the Vela Wallet repository, or the commit's whole tree for one made before SignThis moved there
// (its history came along unchanged). The repository must hold the full history (in CI, a checkout
// with fetch-depth 0). A release without a commit, or a revoked one, is reported and skipped.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

interface Release {
  H: string;
  files: string[];
  commit: string | null;
  revoked: boolean;
}

function run(cmd: string[], cwd: string): { ok: boolean; out: string; err: string } {
  const p = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: p.exitCode === 0, out: p.stdout.toString(), err: p.stderr.toString() };
}

/** The tree of SignThis at `commit`: its folder in this repository, or the commit's own root. */
function treeOf(commit: string): string | null {
  for (const folder of ["services/signthis/", ""]) {
    if (run(["git", "cat-file", "-e", `${commit}:${folder}build.ts`], ROOT).ok) return `${commit}:${folder}`;
  }
  return null;
}

const releases = (JSON.parse(readFileSync(join(ROOT, "releases.json"), "utf8")) as { releases: Release[] }).releases;
let failed = false;

for (const release of releases) {
  const label = `${release.H.slice(0, 8)}… (${release.commit?.slice(0, 7) ?? "no commit"})`;
  if (release.commit === null || release.revoked) {
    console.log(`skip  ${label}: ${release.revoked ? "revoked" : "no source commit"}`);
    continue;
  }
  const tree = treeOf(release.commit);
  if (tree === null) {
    console.log(`FAIL  ${label}: commit or its build.ts not in this repository (fetch the full history)`);
    failed = true;
    continue;
  }
  const work = mkdtempSync(join(tmpdir(), "signthis-reproduce-"));
  try {
    // From the repository's top: run in a folder, git archive would keep only that folder of the tree.
    const unpack = run(["sh", "-e", "-c", 'cd "$(git rev-parse --show-toplevel)" && git archive --format=tar "$1" | tar -x -C "$2"', "sh", tree, work], ROOT);
    if (!unpack.ok) throw new Error(unpack.err);
    const build = run([process.execPath, "run", "build.ts", "--outdir", join(work, "out")], work);
    const H = /^H = ([0-9a-f]{64})$/m.exec(build.out)?.[1];
    const names = new Set(build.out.split("\n").map((line) => line.trim().split(/\s+/)[1]));
    const missing = release.files.filter((name) => !names.has(name));
    if (!build.ok || H !== release.H || missing.length > 0) {
      console.log(`FAIL  ${label}: built H = ${H ?? "none"}${missing.length ? `, missing ${missing.join(", ")}` : ""}`);
      if (!build.ok) console.log(build.err);
      failed = true;
    } else {
      console.log(`ok    ${label}: rebuilt from ${tree.replace(/:$/, "")}, same H and files`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (Bun.version !== (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).packageManager as string).replace(/^bun@/, "")) {
  console.log(`note: Bun ${Bun.version} is not the pinned version (package.json "packageManager")`);
}
process.exit(failed ? 1 : 0);
