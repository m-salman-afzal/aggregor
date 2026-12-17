# Dependencies

How dependency versions are pinned and updated.

## Renovate instead of Dependabot

- **Problem:** Dependabot's npm runs failed: its container runs Node 24, and `devEngines` (Node 26, `onFail: error`)
  makes pnpm refuse to install.
- **Decision:** Renovate (`.github/renovate.json5`), which installs the Node that `devEngines` names. Weekly, minor and
  patch bumps in one PR, OSV vulnerability alerts, GitHub Actions in their own `ci` PR, and the minimum VS Code with
  `@types/vscode`. husky, portable-pty and class-variance-authority are left out of the abandoned-package warning: each
  is kept on purpose despite no recent release. class-variance-authority is what the shadcn CLI writes, and none of its
  replacements fits yet: `cn` has no variants, `cva` 1.0 is still a beta, and tailwind-variants brings a second
  class-merge engine beside `cn`.

## Updates wait 1 day after a release

- **Decision:** Renovate proposes a release once it is 1 day old, for every manager and every package but
  `@types/vscode`; pnpm's `minimumReleaseAgeExclude` list is gone. A compromised release has time to be pulled, and 1
  day matches pnpm's own `minimumReleaseAge` default.
- **Alternatives considered:** 7 days, then 3 days.

## Actions pinned to exact tags, with a lock file

- **Decision:** workflows name exact tags (`actions/checkout@v‹x.y.z›`), Renovate ignores the digest preset, and
  `gh actions-lock` writes each tag's commit SHA to `.github/workflows/actions.lock`. The workflows stay readable while
  the lock file keeps the commit behind each tag.
- **Alternatives considered:** commit digests in the workflows, which Renovate pinned through
  `helpers:pinGitHubActionDigests`.

## Every dependency version lives once, in the pnpm catalog

- **Problem:** each `package.json` pinned its own versions, so `effect`, `@types/node` and the like were pinned in two
  places that could drift apart.
- **Decision:** as in chatly-web: every version sits once in `pnpm-workspace.yaml`'s `catalog:`, and each `package.json`
  names it as `"catalog:"` (workspace packages stay `workspace:*`). `catalogMode: strict` makes `pnpm add` write the
  catalog entry and refuse a different version; `cleanupUnusedCatalogs` drops entries nothing uses. A version typed into
  a `package.json` by hand is not caught: eslint-plugin-pnpm checked that, and went with ESLint (see "Oxlint and oxfmt
  check everything" in `decisions/conventions/lint.md`). `@types/vscode` is the one exception and stays a version in
  `apps/extension` and `packages/vscode`: vsce reads it to check `engines.vscode` and fails on `catalog:`. Declaring it
  only in `@pkg/vscode`, with the extension taking its types through that package, was tried and dropped, since vsce
  then skips the check. Renovate updates the catalog itself. One source of truth for every version, which lint keeps
  that way.
- **Alternatives considered:** named catalogs, which would let one workspace keep its own version of a package.

## The minimum VS Code is the `@types/vscode` version, 3 versions back

- **Problem:** Renovate raised `engines.vscode` with every VS Code release, while `@types/vscode` is published only for
  some of them. The minimum reached 1.149 with the types still at 1.146, which shut out users of older versions for an
  API the code was never checked against.
- **Decision:** `@types/vscode` is the base, and `engines.vscode` is `^` and its version, so the oldest VS Code that can
  install Aggregor has exactly the API the typecheck knows. Both stay about 3 versions behind the latest VS Code, which
  leaves users, and editors built on VS Code, time to update.
- **Solution:** in `.github/renovate.json5`, a custom regex manager reads `engines.vscode` as an `@types/vscode` version
  from npm, and the manager that reads it from VS Code's releases is off. Both sit in the "VS Code" group, so one PR
  raises the two `@types/vscode` versions and the minimum. Renovate can't count versions back, so the group waits 21
  days after a release: VS Code releases weekly. Types skip some versions, so the minimum can be further back than 3.
  The lowest the minimum could go is 1.123, the first VS Code on Node 24, which the extension's build targets.
- **Alternatives considered:** the latest types, which ask every user to be on that week's VS Code; the latest types
  with an older minimum, which vsce refuses to package and which lets code use an API the minimum lacks; 1.123 for good,
  which holds back new API until someone raises it by hand; a test that the versions match, since Renovate raises them
  together and vsce refuses types newer than the minimum.

## Drizzle updates only to its releases

- **Problem:** drizzle publishes a build of each branch commit as `<version>-<hash>`, which semver ranks above the
  release itself. Renovate moved drizzle-orm and drizzle-kit from `1.0.0-rc.5` to `1.0.0-rc.5-ab785fc`, a build from
  whose types fail typecheck with `anyUnknownInErrorContext` and which pulled in esbuild.
- **Decision:** both stay on releases, and a Renovate rule skips any drizzle version ending in `-<7-char hash>`
  (`allowedVersions: "!/-[0-9a-f]{7}$/"`). esbuild's `allowBuilds` entry goes with it, since nothing installs esbuild
  any more.

## No Markdown file states a dependency's version

- **Problem:** `AGENTS.md`, `components.md` and the decisions each named versions, and nothing fails when a copy goes
  stale: Renovate raises the catalog, and the files still named the Effect, Drizzle, oxlint and Rust before.
- **Decision:** a version is read where it is pinned: a `package.json` and its entry in `pnpm-workspace.yaml`'s catalog,
  `apps/pty/Cargo.toml`, `rust-toolchain.toml` or a workflow. A version stays in prose only where it is the fact itself:
  the minimum tmux, what a tool the user runs did in the version tested, and Aggregor's own releases.
- **Alternatives considered:** a check that compares the files with the catalog, code to keep a copy nobody needs.
