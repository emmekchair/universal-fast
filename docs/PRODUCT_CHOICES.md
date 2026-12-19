# Product Choices

Prepared 2026-12-18 for the `universal-fast` generalization. This file records the current repo identity and four decisions for the user: host priority, branding/name, minimum support tier, and versioning/release strategy. No source, tests, READMEs, manifests, or configs were changed for this analysis.

## 0. Current repo and metadata (verified)

| Surface | Current value | Source |
| --- | --- | --- |
| Git repository / origin | `https://github.com/emmekchair/universal-fast.git` (`main`) | `git remote -v`; homepage/repository fields in manifests |
| npm package | `universal-fast@0.4.0`, public npmjs publish config | `/home/hyper/universal-fast/package.json` |
| Package binaries | `universal-fast` -> `./scripts/install.mjs`; `universal-fast-mcp` -> `./dist/mcp-server.mjs` | `/home/hyper/universal-fast/package.json` |
| Antigravity plugin manifest | `name: "universal-fast"`, `displayName: "universal-fast"`, `version: "0.4.0"`; description names Antigravity only | `/home/hyper/universal-fast/plugin.json` |
| Plugin author / license | `emmekchair`; MIT | `/home/hyper/universal-fast/plugin.json`; `/home/hyper/universal-fast/package.json` |
| Antigravity MCP config | server key `fast`; 5 tools (`batch_search`, `apply_edits`, `read_slices`, `quick_outline`, `run_checks`), all `eager: true` | `/home/hyper/universal-fast/mcp_config.json` |
| Antigravity hook | `hooks.json` hook `universal-fast-snapshot`, event `SessionStart` | `/home/hyper/universal-fast/hooks.json` |
| Install / cache paths | `~/.gemini/config/plugins/universal-fast`; cache `~/.gemini/cache/universal-fast`; installer `PLUGIN_NAME = "universal-fast"` | `/home/hyper/universal-fast/scripts/install.mjs:12,143-151` |
| Docs / titles | All four READMEs titled `# universal-fast`; CHANGELOG says "All notable changes to `universal-fast`"; npm badge links `universal-fast`; HOL/Glama names `universal-fast`; repo points at `emmekchair/universal-fast` | `/home/hyper/universal-fast/README.md`; `/home/hyper/universal-fast/README.ja.md`; `/home/hyper/universal-fast/README.zh-CN.md`; `/home/hyper/universal-fast/README.zh-TW.md`; `/home/hyper/universal-fast/CHANGELOG.md`; `/home/hyper/universal-fast/glama.json` |
| Screenshot-level distribution links | Repo URL already `emmekchair/universal-fast` in READMEs, installers, updater defaults (`DEFAULT_REPO_URL`, `DEFAULT_GITHUB_SLUG`) | `/home/hyper/universal-fast/install.sh:11-14`; `/home/hyper/universal-fast/install.ps1:8,37`; `/home/hyper/universal-fast/src/utils/updater-core.ts:20-21`; `/home/hyper/universal-fast/scripts/install.mjs:50` |
| Host versions researched | Antigravity baseline plugin v0.4.0; Claude Code 2.1.348; pi 1.10.0; OpenAI Codex CLI 0.178.0; opencode 2.5.1; oh-my-pi (`omp`) 19.7.0; Hermes Agent 1.0.4 | `/home/hyper/universal-fast/docs/HOST_CAPABILITY_MATRIX.md:5-7`; `/home/hyper/universal-fast/FINDINGS.md` |

Key mismatch: repository/URLs are already `universal-fast`, while package, binaries, Antigravity plugin ID, install dirs, env/config names, README brand, changelog, and third-party badge slugs are still `universal-fast`.

## 1. Host priority / order

### Options

1. **Antigravity-first, then evidence-ordered breadth**: keep Antigravity as regression reference and ship adapters in order of verified integration readiness and product parity.
2. **Breadth-first**: implement all six hosts in parallel to maximize host coverage.
3. **Popularity-first**: pick hosts by assumed user demand before checking adapter readiness.
4. **Lowest-effort-first**: start with hosts that only need an MCP config and leave hooks/snapshots for later (`mcp+rules` / `mcp-only` tier).

### Evidence

- Antigravity is the only host with a complete reference bundle, empirical product validation, official `agy plugin validate --strict .`, and an installed user base via `~/.gemini/config/plugins/universal-fast`. Its known limits are also documented: swarm workers do not receive MCP/rules/`SessionStart`.
- All six candidate hosts are rated `complete` on **surface evidence only** in the capability matrix; this is not end-to-end verification:
  - Claude Code: official validator exists (`claude plugin validate <dir> [--strict] [--json]`); `SessionStart` hook firing was live-probed, but model consumption of injected stdout is unverified.
  - Codex: portable root `plugin.json` + `hooks/hooks.json` + TOML MCP config are documented and probed; `codex doctor` exists but there is no dedicated plugin validator.
  - pi: native MCP config + `session_start` / `before_agent_start` extension API are schema/docs-verified; extension runtime and OAuth are unverified, no official plugin validator, no offline extension execution test.
  - opencode: `ctx.session.hook("context")` is proven by a local plugin, but there is no dedicated session-start hook (context runs before each model request) and no official plugin validator; MCP tools default to Code Mode.
  - oh-my-pi (`omp`): docs-verified only; research snapshot from `main` may exceed v19.7.0, no isolated runtime probe, no `omp mcp` CLI subcommand in v19.7.0, and `omp acp` ignores on-disk MCP unless `mcp.acpServers`.
  - Hermes: source-verified only; runtime probe is blocked by the exact error `no dependency environment is committed for this install; run 'hermes pm repair'`; YAML MCP config and Python/plugin/shell hook surfaces add adaptation work.
- Seam fit with the existing core: Antigravity, Claude Code, and Codex use `SessionStart` command/plugin hooks with JSON stdout contracts (Claude/Codex use `hookSpecificOutput.additionalContext`; Antigravity uses `injectSteps`). pi and oh-my-pi are extension-driven (`pi.sendMessage` / `before_agent_start`); opencode is per-request context; Hermes has a shell-hook/plugin context path.
- `resolveHostId` / adapter architecture already anticipates all seven host IDs, including aliases `claude` -> `claude-code` and `omp` -> `oh-my-pi`.

### Recommendation

**Option 1**: **Antigravity -> Claude Code -> Codex -> pi -> opencode -> oh-my-pi -> Hermes**.

Rationale:

1. Keep Antigravity first for zero-regression and reference behavior.
2. Claude Code second: official validator + live hook-fire probe + closest `SessionStart` contract.
3. Codex third: portable manifest + documented/probed hooks + TOML config, but no dedicated validator.
4. pi fourth: true `session_start`/`before_agent_start` event model and native MCP schema fit the session-snapshot product best among extension-driven hosts; prototype its extension runtime first.
5. opencode fifth: locally proven context hook, but per-request injection is not a true session-start snapshot and Code Mode is the default; if the pi prototype fails or exceeds cost, swap opencode ahead of pi.
6. oh-my-pi sixth: version drift, missing runtime probe, no in-version `omp mcp` CLI, ACP caveat.
7. Hermes last: runtime validation blocked by `hermes pm repair`, YAML MCP config, Python plugin/shell hook work.

### Consequences

- Antigravity quality gates (validate, tests, doctor) stay the release baseline.
- Engineering time concentrates first on hosts closest to Antigravity's hook shape, reducing adapter risk.
- Users of later hosts wait longer for official support; opencode/oh-my-pi/Hermes remain preview until runtime probes pass.
- Host order does not remove the need to keep `UNIVERSAL_FAST_HOST`/`resolveHostId` defaulting to Antigravity.

### Unknowns

- Actual user demand/distribution across the six hosts is unknown; no telemetry or user survey was provided.
- Per-host prototype effort and real runtime behavior are unknown until T6 runs.
- Whether pi extension loading needs peer dependencies or can ship as a zero-dependency module is unverified.
- Whether opencode's per-request context hook can be made one-shot without unacceptable prompt overhead is unverified.

## 2. Branding / name (decision: `universal-fast`)

**Decision (2026-12-19):** Hard rename to `universal-fast` completed. Package/plugin IDs, binaries, install/cache paths, environment variables, hook names, MCP server keys, rules markers, docs, and live coding-agent installs use `universal-fast` / `UNIVERSAL_FAST`. The package is private and not published to npm; GitHub Actions workflows were removed. Original upstream credits and the MIT copyright notice remain in README/LICENSE.

## 3. Minimum acceptable support tier

### Options

1. **`complete` only**: advertise a host as supported only when it has MCP config + verified hook/context injection + rules surface + manifest/install, backed by a runtime prototype.
2. **`mcp+rules` minimum**: accept MCP tools + rules for hosts without a verified hook/injection API, with snapshot as best-effort.
3. **`mcp-only` minimum**: ship MCP servers only; rules and session snapshot optional.
4. **`rules-only`**: not a meaningful accelerator tier here; rejected.

### Evidence

- Capability matrix defines tiers as `complete` (real MCP config + real hook/extension API + real context-injection path + rules surface), `mcp+rules` (MCP + rules only, no verified hook/injection API), `mcp-only`, `rules-only` (`docs/HOST_CAPABILITY_MATRIX.md:187`).
- Current research puts all six candidate hosts at `complete` on **surface evidence**, with explicit caveats (`docs/HOST_CAPABILITY_MATRIX.md:189-197`):
  - opencode has no dedicated session-start hook; `ctx.session.hook("context")` runs before each model request.
  - pi and oh-my-pi use extension callbacks, not Antigravity-style `injectSteps`.
  - Hermes runtime probe is blocked; Claude model consumption of injected stdout is unverified; omp has no isolated runtime probe.
  - Dedicated validators exist for Claude Code (`claude plugin validate`), Hermes (`hermes plugins validate`), and oh-my-pi (`omp plugin doctor --json`); Codex has `codex doctor` but no dedicated plugin validator; opencode and pi have none (research/documented commands, not all re-run here).
- Product core includes tool batching, quick outline/read slices, edits/checks **plus** routing rules and `SessionStart` snapshot injection; dropping below `complete` removes a core value differentiator and changes support expectations.
- Antigravity swarm worker limitation means even the `complete` reference has a documented subagent exception.

### Recommendation

**Option 1: `complete` is the minimum tier for a host to be marketed as supported**; allow `mcp+rules` only as an explicitly labeled degraded/preview installation, never as a silent fallback.

Promotion gate: a host can be called supported only after an end-to-end prototype covers install, paste/config merge, `doctor`, rules routing, hook/context injection payload, and uninstall/cleanup. Matrix investigation alone earns `surface-verified preview`, not production support.

### Consequences

- Product promise stays consistent: "accelerator with routing rules + session-start context + MCP tools", not merely another MCP server.
- All six remain candidates, but shipping waitlist is gated by real prototype tests (T6), especially Hermes (blocked), omp (unprobed), pi (unrun extension), and Claude (context consumption unverified).
- Hosts that cannot meet `complete` (if any after prototypes) are documented as `mcp+rules` preview rather than mislabeled.
- opencode's per-request context must be validated for overhead; if it cannot behave like a bounded session snapshot, it may not qualify for the full claim.

### Unknowns

- Whether the user wants broader adoption over strict parity (this recommendation chooses parity).
- Whether a real prototype can satisfy end-to-end verification on each host within acceptable effort.
- Whether opencode per-request injection is acceptable operationally or counts as a different tier.
- Whether Hermes runtime can be repaired/retested; `hermes pm repair` blocker is unresolved.

## 4. Versioning and release strategy

### Options

1. **Single package, continue 0.x SemVer minor releases**: one shared version across core/plugin, host additions and features in minor bumps, prerelease `-*` tags for preview hosts, strict version parity gate; go 1.0 only after runtime gates and branding migration are settled.
2. **Split per-host packages/versions**: independent versions per host adapter.
3. **Jump to 1.0 now** and promise stable public API per host.
4. **Calendar/date versioning** or untagged rolling releases.

### Evidence

- Project declares SemVer and Keep a Changelog (`/home/hyper/universal-fast/CHANGELOG.md:3-4`); current version is `0.4.0` with recent minor increments `0.3.x` -> `0.4.0`; 19 tags exist down to `0.1.0`.
- Release workflow (`/home/hyper/universal-fast/.github/workflows/release.yml`):
  - triggers on `v[0-9]+.[0-9]+.[0-9]+` and `-*` prerelease tags;
  - requires tag ancestor of `origin/main`;
  - verifies exact equality across tag, `package.json`, `package-lock.json` root and package root, `plugin.json`, and `const SERVER_VERSION` in `/home/hyper/universal-fast/src/mcp-server-core.ts:29` (`0.4.0`);
  - Node 20 setup, `npm ci`, typecheck/build/test, verifies `dist/` in sync;
  - stable releases require a non-empty `## [<ver>]` CHANGELOG section; prereleases may use auto-generated notes and skip npm publish;
  - generates `SHA256SUMS.txt` including `LICENSE`, `assets/logo.svg`, `dist/{benchmark,mcp-server,session-start,updater}.mjs`, `hooks.json`, `mcp_config.json`, `package.json`, `plugin.json`, `rules/AGENTS.md`, `scripts/install.mjs`.
- npm publishing is gated by `vars.NPM_TRUSTED_PUBLISHING == 'true'` and skipped for prerelease tags; publishes with OIDC provenance.
- CI (`/home/hyper/universal-fast/.github/workflows/ci.yml`) runs Ubuntu/Windows/macOS and Node 20/22/24 matrix (Windows reduced), plus stress job; uses `npm ci`, `npm run typecheck`, `npm run build`, `npm test`.
- Toolchain risk observed: `package.json` build/test/install scripts invoke `bun` (`bun scripts/build.mjs`, `bun scripts/test.mjs`, `bun scripts/install.mjs`), lockfile is `package-lock.json` (no bun lockfile), and neither CI nor release workflow installs Bun explicitly. Local tests ran under Bun, but release runners depend on ambient Bun availability (`unverified`).
- Adding host adapters or host-specific files changes release artifact/checksum expectations; existing checksum list is Antigravity runtime-centric and does not include host adapter assets/extension files yet.

### Recommendation

**Option 1**: stay on a single synchronized version line under 0.x SemVer for now.

- Ship each verified host addition as a `0.x.0` minor release (or patch for fixes only); document supported hosts per version in README/CHANGELOG.
- Use existing prerelease tag support (`v0.5.0-claude.1`, etc.) for host previews; prereleases already bypass CHANGELOG section requirement and npm publish.
- Defer 1.0 until at least: adapter architecture and installer wiring are complete, at least one non-Antigravity host passes the runtime prototype gate, opencode/omp/Hermes caveats are explicitly resolved or labeled preview, and the branding/alias migration decision is implemented or intentionally deferred.
- Before next release, verify/fix CI toolchain so workflows install Bun or use Node-compatible scripts; keep all five version locations in sync (including lockfile root); update SHA256SUMS list and release validation for new host files.

### Consequences

- Predictable single install/update path and simpler release maintenance; avoids package fragmentation.
- 0.x signals no hard compatibility promise while multi-host work lands.
- Host preview features still ship via prerelease tags without polluting stable releases or npm.
- If branding becomes `universal-fast`, the package rename and migration must be planned as its own release, not slipped into a host minor.

### Unknowns

- Whether GitHub Actions runners have Bun preinstalled or whether workflows currently fail at build/test (not executed in this session; `unverified`).
- Whether repository variable `NPM_TRUSTED_PUBLISHING` is configured (workflow references it; repository settings not checked).
- User's desired release cadence and appetite for 1.0 stability guarantees.
- Exact future host artifact set for checksums and updater allowlist.

## Questions for the user

Each has a recommended default.

1. **Host order**: Should we ship in the recommended order Antigravity -> Claude Code -> Codex -> pi -> opencode -> oh-my-pi -> Hermes?
   - Recommended default: **Yes**, with Antigravity held as regression baseline and later hosts gated by real prototypes.
2. **Branding/name**: Should `universal-fast` become the public umbrella brand now while `universal-fast` remains the installable package/plugin/bin alias during 0.x?
   - Recommended default: **Yes**; defer the hard package/plugin ID rename to a dedicated migration release (likely 1.0).
3. **Minimum support tier**: Should we advertise hosts only at `complete` tier (MCP + verified context injection + rules + manifest/install), with `mcp+rules` labeled preview-only?
   - Recommended default: **Yes**, with `complete` claimed only after end-to-end prototype checks, not just docs research.
4. **Versioning/release**: Should we stay on one synchronized 0.x SemVer line, using minor bumps for host additions and `-*` prerelease tags for preview hosts, and cut 1.0 only after runtime + branding gates pass?
   - Recommended default: **Yes**; also repair/verify Bun setup in CI/release and extend checksums before the next tag.
