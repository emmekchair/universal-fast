# Host Capability Matrix Audit

Date: 2026-12-18
Scope: audit of `/home/hyper/universal-fast/docs/HOST_CAPABILITY_MATRIX.md` (198 lines) against `/home/hyper/universal-fast/FINDINGS.md` (66 lines), the local `/home/hyper/universal-fast` repository, and existing `/tmp` research snapshots only.
Verdict: **ISSUES**

No matrix, source, test, config, or real host-config files were modified. Only this audit file was written.

## 1. Claims and rows checked

| Matrix item | Lines | Result | Evidence |
| :--- | :--- | :--- | :--- |
| Scope, source-of-truth inputs, version snapshot | `docs/HOST_CAPABILITY_MATRIX.md:3-7` | Checked; source list and listed versions match local files/FINDINGS, except AGENTS line-count defect below | `FINDINGS.md:8-66`; `plugin.json:4`; `package.json:3` |
| Antigravity row | `docs/HOST_CAPABILITY_MATRIX.md:13` | Checked; MCP, hooks, validator, eager tools supported; AGENTS line ref and optional `AGENTS.local.md` wording need correction | `mcp_config.json:1-27`; `hooks.json:2-10`; `plugin.json:1-28`; `package.json:45`; `rules/AGENTS.md:1-31` |
| Claude Code row | `docs/HOST_CAPABILITY_MATRIX.md:14` | Checked; supported by FINDINGS; caveat correctly preserved | `FINDINGS.md:30-38` |
| pi row | `docs/HOST_CAPABILITY_MATRIX.md:15` | Checked; supported by FINDINGS; runtime extension/OAuth caveat correctly preserved | `FINDINGS.md:58-66` |
| Codex row | `docs/HOST_CAPABILITY_MATRIX.md:16` | Checked; supported by FINDINGS; `model_instructions_file` caveat correctly preserved | `FINDINGS.md:49-56` |
| opencode row | `docs/HOST_CAPABILITY_MATRIX.md:17` | Checked; supported by FINDINGS; no session-start hook/no standalone validator caveats preserved | `FINDINGS.md:40-47` |
| oh-my-pi (`omp`) row | `docs/HOST_CAPABILITY_MATRIX.md:18` | Checked; supported by FINDINGS; no isolated probe/ACP caveat preserved | `FINDINGS.md:19-28` |
| Hermes row | `docs/HOST_CAPABILITY_MATRIX.md:19` | Checked; supported by FINDINGS; source-only/runtime-probe-blocked caveat preserved | `FINDINGS.md:8-17` |
| Antigravity per-host details | `docs/HOST_CAPABILITY_MATRIX.md:23-59` | Checked; MCP/hooks/stdin/stdout/constants/manifest/tool-loading/swarm-limit supported; AGENTS line count and optional override wording need correction; source refs are HEAD-relative | `mcp_config.json:1-27`; `hooks.json:2-10`; `rules/AGENTS.md:1-31`; `plugin.json:1-28`; `package.json:45`; HEAD `src/session-start.ts:31-48,154,162,177,187,191,203,291-300,303` |
| Claude per-host details | `docs/HOST_CAPABILITY_MATRIX.md:61-70` | Checked; matches FINDINGS, including live hook-fire but unverified model context consumption | `FINDINGS.md:30-38` |
| pi per-host details | `docs/HOST_CAPABILITY_MATRIX.md:72-85` | Checked; matches FINDINGS; OAuth schema and extension execution remain unverified | `FINDINGS.md:59-66` |
| Codex per-host details | `docs/HOST_CAPABILITY_MATRIX.md:87-104` | Checked; matches FINDINGS; `model_instructions_file` remains unverified | `FINDINGS.md:50-56` |
| opencode per-host details | `docs/HOST_CAPABILITY_MATRIX.md:106-136` | Checked; matches FINDINGS; per-request context hook, no verified session-start hook, no standalone validator | `FINDINGS.md:41-47` |
| omp per-host details | `docs/HOST_CAPABILITY_MATRIX.md:138-146` | Checked; matches FINDINGS; docs snapshot from `main` can exceed v19.7.0 and legacy keys remain unverified | `FINDINGS.md:19-28` |
| Hermes per-host details | `docs/HOST_CAPABILITY_MATRIX.md:148-168` | Checked; matches FINDINGS; live probe blocked | `FINDINGS.md:8-17` |
| Unverified / blocked probes section | `docs/HOST_CAPABILITY_MATRIX.md:170-183` | Checked; preserves all FINDINGS caveats and exact Hermes probe error; all must remain unverified | `FINDINGS.md:16-17,22,28,34,53,66`; `rules/AGENTS.md:21` |
| Tier rationale and adapter differences | `docs/HOST_CAPABILITY_MATRIX.md:185-198` | Checked; contains validator-scope overstatement, tier/evidence-scope ambiguity, and duplicate JSON wording | `FINDINGS.md:25,34,45,54,63`; `package.json:45`; `rules/AGENTS.md:21` |

## 2. Contradictions or missing evidence

### 2.1 AGENTS.md line count and optional override are overstated

- Matrix line 13 cites `/home/hyper/universal-fast/rules/AGENTS.md:1-32` and presents `rules/AGENTS.local.md` as an override file. Actual `/home/hyper/universal-fast/rules/AGENTS.md` is **31 lines** and `rules/AGENTS.local.md` **does not exist** in the checkout.
- Matrix line 55 again says `rules/AGENTS.md` is **32 lines**. Evidence: `/home/hyper/universal-fast/rules/AGENTS.md:1-31`.
- The only `AGENTS.local.md` evidence is an optional-user tip at `/home/hyper/universal-fast/rules/AGENTS.md:31`: add personal overrides with `trigger: always_on`; it is documented as gitignored/preserved, not shipped. Matrix lines 13 and 55 should not imply the file is present.
- Correction: change `:1-32` to `:1-31`; change `32 lines` to `31 lines`; write `rules/AGENTS.md` plus optional user-created `rules/AGENTS.local.md` override documented at `rules/AGENTS.md:31` (absent from checkout).

### 2.2 Tier rationale overstates "complete" if it means runtime/end-to-end verified

- Matrix line 187 defines `complete` as real MCP config + real hook/extension API + real context-injection path + rules surface, without specifying whether the evidence is documentary/source-level or runtime/end-to-end.
- Matrix line 189 says all six candidate hosts are "genuinely `complete`" and "None should be downgraded on assumption". The same matrix then records material runtime gaps:
  - Hermes: live runtime probe blocked, runtime must be classified unverified (`docs/HOST_CAPABILITY_MATRIX.md:19,168,174,195`; `FINDINGS.md:16`).
  - Claude: hook fire verified, model consumption of injected context unverified (`docs/HOST_CAPABILITY_MATRIX.md:14,70,181,196`; `FINDINGS.md:34`).
  - pi: extension execution and OAuth schema/auth flow unverified (`docs/HOST_CAPABILITY_MATRIX.md:15,85,179-180`; `FINDINGS.md:66`).
  - Codex: `model_instructions_file` unverified (`docs/HOST_CAPABILITY_MATRIX.md:16,104,182`; `FINDINGS.md:53`).
  - omp: no isolated runtime probe; docs snapshot from `main` may exceed v19.7.0 (`docs/HOST_CAPABILITY_MATRIX.md:18,146,177`; `FINDINGS.md:20,28`).
  - opencode: no verified SessionStart-style stdout contract and no standalone validator, only per-request context hook (`docs/HOST_CAPABILITY_MATRIX.md:17,132,136,191,194`; `FINDINGS.md:45-46`).
- The rows are factually clear because each carries a parenthetical caveat, and no lower tier (`mcp+rules`, `mcp-only`, `rules-only`) is justified by the documentary evidence: every host has a documented MCP schema, documented hook/extension/context API, and rules surface. The defect is the absolute wording at line 189 if `complete` is read as verified end-to-end support.
- Correction: define `complete` as **documented/source-verified capability surface** (not runtime/end-to-end proof), or split into two fields: `surface tier` and `runtime verification`. Replace line 189 with wording such as: "All six qualify for the surface-level `complete` tier on documentary/source evidence; runtime/end-to-end completeness remains unverified where noted in each row and section 3." Keep row parentheticals explicit.

### 2.3 Validator wording is too absolute and omits baseline Antigravity scope

- Matrix line 192 says opencode, pi, Codex, and oh-my-pi have no dedicated official plugin validator, then says "Do not claim validation exists for them." That is broader than the evidence: omp install validates resolving/importing the extension factory and rolls back on failure, and `omp plugin doctor --json` reports manifest/drift (`FINDINGS.md:25`; matrix lines 18, 144, 192 itself note this). Codex has `codex doctor` plus startup validation (`FINDINGS.md:54`; matrix lines 16, 102, 192). pi `pi mcp list` validates MCP config and exits 1 on error (`FINDINGS.md:60`), though that is MCP config validation, not a standalone plugin manifest validator.
- Matrix line 192 also says Claude and Hermes are "the only hosts with official validators in `FINDINGS.md`". That is true only for the six candidate hosts, not the whole matrix: baseline Antigravity has `agy plugin validate --strict .` (`package.json:45`; matrix lines 13, 56).
- Correction: say "no dedicated standalone plugin-manifest validator command was found" for opencode/pi/Codex/omp; do not deny existing install/MCP-config/doctor/startup checks. Scope the "only" statement to "among the six candidate hosts"; separately note Antigravity baseline has `agy plugin validate --strict .`.

### 2.4 Duplicate JSON wording in adapter summary

- Matrix line 198 lists `JSON for Antigravity/Claude/opencode/oh-my-pi; JSON for pi` twice.
- Correction: `(JSON for Antigravity/Claude/pi/opencode/oh-my-pi; TOML for Codex; YAML for Hermes)`.

### 2.5 Source line references track HEAD, not current concurrent worktree

- Matrix references for `/home/hyper/universal-fast/src/session-start.ts` match git HEAD `572a694` (307 lines), not the current working tree (300 lines after concurrent host-adapter edits). Examples:
  - Matrix line 45 cites payload `src/session-start.ts:31-45`; current worktree payload is at lines 32-46.
  - Matrix line 54 cites constants at lines 47-48 and fail-open at lines 154, 162, 177, 191, 303; current worktree has constants at 48-49 and fail-open at 155, 163, 178, 192, 296.
  - Matrix line 55 cites rule guard calls at lines 187, 203; current worktree has them at 188, 204.
  - Matrix lines 13 and 47 cite response contract at `291-300`; current worktree renders through host adapters at 292-293.
- Matrix line 5 does not pin a git commit for source refs. Correction: state the audited baseline commit (`572a694`) for source line refs, or refresh all `src/session-start.ts` refs once concurrent adapter edits settle.

## 3. Tier justification review

| Host | Tier in matrix | Assessment | Recommended qualification |
| :--- | :--- | :--- | :--- |
| Antigravity | `complete` reference (line 13/59) | Supported for normal host surface; swarm-worker exclusion is real and documented at `rules/AGENTS.md:21` and matrix line 197 | Keep `complete (reference; main host only; swarm workers lack MCP/rules/SessionStart)` |
| Claude Code | `complete` (line 14/70) | Documented surface complete; hook fire verified; model consumption of injected context unverified (`FINDINGS.md:34`) | Keep surface tier with explicit `docs + hook fire; end-to-end context consumption unverified` |
| pi | `complete` (line 15/85) | Docs/schema surface complete; extension execution and OAuth unverified (`FINDINGS.md:66`) | Keep surface tier with explicit `docs/schema; runtime extension/OAuth unverified` |
| Codex | `complete` (line 16/104) | Docs + probes surface complete; `model_instructions_file` unverified (`FINDINGS.md:53`) | Keep surface tier with explicit `docs/probes; model_instructions_file unverified` |
| opencode | `complete` (line 17/136) | Surface qualifies under line 187 definition via verified per-request context hook; no dedicated session-start hook and no standalone validator (`FINDINGS.md:45-46`) | Keep surface tier with explicit `per-request context hook only; no session-start hook/standalone validator` |
| omp | `complete` (line 18/146) | Docs surface complete; no isolated runtime probe and docs may exceed v19.7.0 (`FINDINGS.md:20,28`) | Keep surface tier with explicit `docs-verified; no isolated runtime probe` |
| Hermes | `complete` (line 19/168) | Source surface complete; live runtime probe blocked (`FINDINGS.md:16`) | Keep source-surface tier with explicit `source-verified; runtime unverified/blocked` |

## 4. Unverified items that must stay unverified

All matrix caveats below are correctly retained from `FINDINGS.md`; local repo and `/tmp` snapshots provide no evidence to upgrade them.

- Hermes temp-HOME probe failure: exact error `no dependency environment is committed for this install; run 'hermes pm repair'` (`docs/HOST_CAPABILITY_MATRIX.md:174`; `FINDINGS.md:16`).
- Hermes public docs-site URL mapping (`docs/HOST_CAPABILITY_MATRIX.md:175`; `FINDINGS.md:17`).
- Hermes live plugin/hook/context runtime behavior (`docs/HOST_CAPABILITY_MATRIX.md:176`; `FINDINGS.md:8-17`).
- omp isolated temp-HOME behavioral probe; docs snapshot from `main` may exceed v19.7.0 (`docs/HOST_CAPABILITY_MATRIX.md:177`; `FINDINGS.md:20,28`).
- omp undocumented legacy keys `settings,lifecycle,directTools` in existing `~/.omp/agent/mcp.json` (`docs/HOST_CAPABILITY_MATRIX.md:178`; `FINDINGS.md:22`).
- pi OAuth schema lines 221-307 not re-read; no network/auth probe (`docs/HOST_CAPABILITY_MATRIX.md:179`; `FINDINGS.md:66`).
- pi extension execution untested (`docs/HOST_CAPABILITY_MATRIX.md:180`; `FINDINGS.md:66`).
- Claude model consumption of injected SessionStart stdout unverified despite hook firing (`docs/HOST_CAPABILITY_MATRIX.md:181`; `FINDINGS.md:34`).
- Codex `model_instructions_file` binary-only/unverified (`docs/HOST_CAPABILITY_MATRIX.md:182`; `FINDINGS.md:53`).
- Antigravity swarm workers lack MCP/rules/SessionStart (`docs/HOST_CAPABILITY_MATRIX.md:183`; `rules/AGENTS.md:21`).

## 5. Concrete corrections for matrix author

1. Fix `/home/hyper/universal-fast/docs/HOST_CAPABILITY_MATRIX.md:13` and `:55`: `rules/AGENTS.md` is 31 lines, not 32; `rules/AGENTS.local.md` is absent and only documented as an optional user-created override at `rules/AGENTS.md:31`.
2. Fix tier wording at `:187-189`: define `complete` as documented/source-verified surface or separate surface tier from runtime verification; avoid saying everyone is "genuinely complete" without the runtime caveat qualifier.
3. Fix `:192`: replace "Do not claim validation exists for them" with "no dedicated standalone plugin validator command found"; preserve omp install/doctor and Codex doctor/startup checks; scope "Claude and Hermes only" to the six candidate hosts and note baseline Antigravity's `agy plugin validate --strict .` (`package.json:45`).
4. Fix duplicate JSON list at `:198` to include pi once.
5. Pin source refs to baseline commit `572a694` or refresh `src/session-start.ts` line numbers after concurrent host-adapter edits.
6. Keep all caveats at `:170-183` and in rows `:14-19`; do not upgrade them without new probe evidence.

## 6. Skipped

- No live host invocations or real host-config edits.
- No matrix/source/test/config edits.
- No audit of unrelated concurrent adapter changes beyond noting line-number drift.
