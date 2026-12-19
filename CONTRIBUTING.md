# Contributing to `universal-fast`

Thanks for contributing! `universal-fast` uses a protected **`main` + `dev`** branching model so `main` stays releasable and safe for one-command installers (`install.sh` / `install.ps1`) and direct `git clone` users. Local development requires Node.js >= 20.6 and Bun; Windows installer tests require PowerShell 5.1+.

## Branching Model

| Branch | Role | Protection |
| :--- | :--- | :--- |
| `main` | Stable released code only (`vX.Y.Z` tags) | Protected: PR review required; no direct push, force-push, or deletion |
| `dev` | Active integration branch for upcoming releases | Protected against deletion & force-push; default target for feature/fix PRs |
| `feat/*`, `fix/*`, `docs/*` | Short-lived topic branches branched from `dev` | Automatically deleted after PR merge |
| `hotfix/*` | Urgent production fixes branched from `main` | PR into `main`, then back-merged into `dev` |

## PR Scope & Review Policy

`universal-fast` is maintained with a strict focus on staying **lightweight, deterministic, zero-dependency, and easy to audit**:

- **Active PR limit**: Please keep at most **2–3 open PRs** at a time per contributor, and wait for the current batch to be merged or closed before opening the next wave. Large concurrent stacks create cascading merge conflicts (especially in bundled `dist/*.mjs`) and overwhelm maintainer review bandwidth.
- **Discuss first for major features**: Before implementing new query types, output-format/wire-protocol changes, multi-feature bundles, or changes adding **>10 KiB** to `dist/mcp-server.mjs`, please open an Issue first to align on scope and design.
- **One focused topic per PR**: Keep each PR scoped to a single cohesive fix or improvement rather than bundling unrelated changes together.
- **Hard project guardrails**:
  - Zero runtime `dependencies`, `dist/mcp-server.mjs <= 1 MiB` (unminified), and every `tools/list` schema entry `<= 1,280 B` UTF-8.
  - Predictable, human- and model-readable outputs (avoid opaque custom wire-compression formats or heavy heuristic layers).
  - `universal-fast` is a fast batched I/O layer, not a full static-analysis/AST/code-graph engine (specialized code-graph tools complement `universal-fast` separately).
- **AI-assisted contributions**: AI coding tools are welcome, provided the contributor personally reviews every line, verifies security/edge cases and tests, and can stand behind the maintenance cost of the change.

## Submitting a Pull Request

1. Branch off `dev`:
   ```bash
   git checkout dev
   git pull origin dev
   git checkout -b fix/your-topic
   ```
2. Make your edits and rebuild the bundled runtime outputs if you touched `src/`:
   ```bash
   bun run typecheck
   bun run build
   bun run test
   ```
   If you also changed `plugin.json`, `mcp_config.json`, `hooks.json`, or `rules/AGENTS.md`, run:
   ```bash
   bun run validate
   ```
3. Open a PR targeting **`dev`**. CI workflows are intentionally not included in this repository; run the checks above plus `bun run bench:stress` locally before requesting review.

## Release Flow (Maintainers)

1. On `dev`, bump `version` in `package.json`, `package-lock.json`, `plugin.json`, and `SERVER_VERSION` in `src/mcp-server-core.ts`, add the `## [X.Y.Z] - YYYY-MM-DD` section to `CHANGELOG.md`, run `bun run typecheck && bun run build && bun run test && bun run validate && bun run bench:stress`, and commit.
2. Open a Release PR from `dev` → `main`, review locally, then merge using **Create a merge commit** (avoid Squash on `dev` → `main` so branch history stays aligned). No GitHub Actions workflows are used.
3. Pull the merged `main` and push a signed/annotated tag `vX.Y.Z`:
   ```bash
   git checkout main && git pull origin main
   git tag -s vX.Y.Z -m "Release vX.Y.Z" && git push origin vX.Y.Z
   ```
   *(Use `-a` if GPG/SSH signing is not yet configured; `-s` is strongly recommended.)*
4. The package is private and not published to npm. Fast-forward/sync `dev` with `main` (`git checkout dev && git merge main && git push origin dev`) so the next release cycle stays conflict-free.
