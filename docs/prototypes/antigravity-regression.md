# Antigravity Regression Verification

**Slice:** read-only safety check of the default Antigravity path while host adapters are added. **Result:** PASS with verification limits (see Unverified / skipped). No source, test, config, dist, or user `~/.gemini` file was edited. All write/install probes used isolated temp paths. Required worker instructions were read first.

## Baseline contracts

### MCP config (`/home/hyper/universal-fast/mcp_config.json`)
- Root key `mcpServers`; only server `fast` (lines 1-27).
- `mcpServers.fast.command` is `node`; `args` is `["${PLUGIN_ROOT}/dist/mcp-server.mjs"]` (lines 4-7).
- `mcpServers.fast.tools` explicitly marks all five `EXPECTED_MCP_TOOLS` `eager: true`: `batch_search`, `apply_edits`, `read_slices`, `quick_outline`, `run_checks` (lines 8-23).
- No `toolLoading` property. `scripts/install.mjs:6692-6739` reproduces this shape for `host === "antigravity"`; lazy mode omits `tools` (lines 6711-6716). `runMcpConfig` defaults to `mcp-only` when no `--host` is supplied (`scripts/install.mjs:6970-6971`), producing server name `universal-fast` with no `tools` map (lines 6727-6737).

### SessionStart hook and stdout contract (`/home/hyper/universal-fast/hooks.json`, `/home/hyper/universal-fast/src/session-start.ts`)
- `hooks.json` root event `universal-fast-snapshot.SessionStart[0]`: `type: "command"`, `timeout: 5` (lines 2-8). The inline Node probe checks `PLUGIN_ROOT`, `AGY_PLUGIN_ROOT`, `$GEMINI_HOME/config/plugins/universal-fast`, `~/.gemini/config/plugins/universal-fast`, `.agents/plugins/universal-fast`, and `.`; it requires both `dist/session-start.mjs` and `plugin.json`, dynamically imports the hook module, and writes `{}` if not found (line 6).
- Stdin parser accepts the 1500-byte snapshot budget and 256 KiB stdin cap (`src/session-start.ts:48-49`; test fixtures confirm). `SessionStartPayload` covers `cwd`, workspace paths/roots, transcript/artifact paths, model name, and hook event name in camel/snake forms (lines 32-46).
- On success stdout must be exactly `{"injectSteps":[{"systemMessage":{"systemMessage":"<text>"}}]}\n`; `src/session-start.ts:292-293` uses `resolveHostId(process.env.UNIVERSAL_FAST_HOST)` and `renderSessionStart(hostId, { text: messageText })`. `renderSessionStart("antigravity", ...)` implements that shape (`src/utils/host-adapters.ts:227-241`; byte-for-byte assertion in `test/host-adapters.test.ts:85-97`).
- `resolveHostId` trims/lowercases, maps known aliases, and defaults undefined/empty/unknown values to `antigravity` (`src/utils/host-adapters.ts:200-216`).
- Fail-open contracts: empty stdin, malformed JSON, missing workspace, hook errors, and no snapshot still exit with `{}` newline (`src/session-start.ts:294-297` and earlier guards). `test/session-start.test.ts` exercises hook subprocesses; 25/25 passed in the isolated run.

### Rules (`/home/hyper/universal-fast/rules/AGENTS.md`)
- Routing table covers built-in `read_file`, `quick_outline`, `batch_search`, `apply_edits`, `read_slices`, and `run_checks`; strict guidance includes explicit `cwd` when roots are unavailable, `toolSummary`/direct calls, <=8.8 KiB output cap, and CLI fallback for subagents/scripts (lines 1-22).
- Quick Schemas section lists all five MCP tools and exact parameter bounds (lines 23-29). Personal override contract is `rules/AGENTS.local.md` with `trigger: always_on` frontmatter, preserved on update (line 31). `test/installer.test.ts` verifies profile/rule variants; default rules profile reports `default` (~7.9 KiB, ~2004 est. tokens).

### Plugin manifest and package metadata
- `/home/hyper/universal-fast/plugin.json`: `name` and `displayName` `universal-fast`, `version` `0.4.0`, MIT license, `logo` `assets/logo.svg`, author/homepage/repository entries, and three `suggestedPrompts`; verified by JSON probe and file read.
- `/home/hyper/universal-fast/package.json`: name `universal-fast`, version `0.4.0`, `type: module`, Node engine `>=20.0.0`, bin `universal-fast` -> `scripts/install.mjs` and `universal-fast-mcp` -> `dist/mcp-server.mjs`. Scripts currently use Bun (`build`, `test`, install/update/uninstall/doctor entrypoints); README/architecture note this is an uncommitted workspace change, not a runtime contract change.
- Runtime syntax check succeeded: `node --check dist/session-start.mjs`, `node --check dist/mcp-server.mjs`, `node --check scripts/install.mjs`; Node `v22.23.4`, Bun `1.4.4`.

### Validator and CLI
- Validator entrypoint: `npm run validate` = `agy plugin validate --strict .` (also seen in `docs/HOST_CAPABILITY_MATRIX.md`); host has `/home/hyper/.local/bin/agy`, but execution in isolated HOME aborted with `FATAL ERROR: This binary was compiled with pclmul enabled, but this feature is not available on this processor (go/sigill-fail-fast).` **Unverified:** validator result/exit code. Do not infer strict validation passed from file inspection.
- Installer commands and flags were verified by help/parser inspection: `--host` accepts `mcp-only | json | generic | antigravity` (`scripts/install.mjs:25`, 1342-1357; help around 1677); invalid host error is `Invalid value after --host 'codex' (expected: mcp-only | json | generic | antigravity)` and missing value error names the same choices. Cross-command flags error: `--host, --tools, --schema-compat, and --rules are only supported with the 'mcp-config' command (swarm-brief also accepts --tools).` (`scripts/install.mjs:1491-1505`).
- `mcp-config --rules` prints a host-agnostic rules template and warns `Warning: --host '...' is ignored when --rules is set.` when host is set (`scripts/install.mjs:6980-6981`). CLI help documents `--host` only for `mcp-config`; MCP server `--cli --help` exposes `outline`, `slice`, `search`, `check`, and `edit` aliases plus JSON/stdin input forms.

## Exact commands and observed results

All probes used `HOME=/tmp/universal-fast-probe-home`, `USERPROFILE=/tmp/universal-fast-probe-home`, isolated `XDG_CONFIG_HOME`, and `UNIVERSAL_FAST_AUTO_UPDATE=off` unless noted; temp plugin target was `/tmp/universal-fast-probe-plugin`. `git status --short` before/after showed only pre-existing workspace changes plus the requested prototype document; no probe wrote source/config/dist/user profile.

1. Unit tests:
   - `env HOME=/tmp/universal-fast-probe-home USERPROFILE=/tmp/universal-fast-probe-home bun test test/host-adapters.test.ts` -> `4 pass, 0 fail` (includes Antigravity byte-for-byte rendering and alias defaults).
   - `env HOME=/tmp/universal-fast-probe-home USERPROFILE=/tmp/universal-fast-probe-home bun test test/session-start.test.ts` -> `25 pass, 0 fail` (hook subprocess, snapshot size, legacy compatibility, fail-open coverage).
   - `env HOME=/tmp/universal-fast-probe-home USERPROFILE=/tmp/universal-fast-probe-home bun test test/installer.test.ts -t "generates standard MCP JSON config snippets"` -> `1 pass, 0 fail` (Antigravity `fast`/`tools` eager, no `toolLoading`, lazy omission, default/generic forms, invalid host errors).
   - `env HOME=/tmp/universal-fast-probe-home USERPROFILE=/tmp/universal-fast-probe-home bun test test/installer.test.ts -t "installs and passes doctor"` -> `1 pass, 0 fail`.
2. Default SessionStart:
   - `env -i PATH="$PATH" HOME=/tmp/universal-fast-probe-home USERPROFILE=/tmp/universal-fast-probe-home UNIVERSAL_FAST_AUTO_UPDATE=off node dist/session-start.mjs </dev/null` -> `{}`.
   - Piping `{"cwd":"/home/hyper/universal-fast","workspacePaths":["/home/hyper/universal-fast"],"hookEventName":"SessionStart"}` produced valid JSON with keys `["injectSteps"]`, `injectSteps` length `1`, and first message starting `[universal-fast startup snapshot] Workspace: /home/hyper/universal-fast`; with legacy `UNIVERSAL_FAST_HOST=cli@1.5.14` output stayed `injectSteps` with one message (1491 chars). Invalid stdin and unknown typo host both emitted `{}` (fail-open; unknown host defaults to Antigravity only for valid payload).
   - `node scripts/install.mjs install --target /tmp/universal-fast-probe-plugin --no-enable --no-acp --quiet` then `node scripts/install.mjs doctor --target /tmp/universal-fast-probe-plugin --no-acp` (isolated env) reported `MCP server : OK (5 tools: ...)`, `Tool loading: eager (5/5 tools eager in mcp_config.json)`, `Rules : default`, `SessionStart: OK`, and `hostCompat editsFormat=auto (active edits schema: array; host=auto)`. Installed `mcp_config.json` had `fast` command `/usr/bin/node`, args `["${PLUGIN_ROOT}/dist/mcp-server.mjs"]`, and all five eager tools; doctor JSON (`--json`) matched.
   - Executing the installed `hooks.json` command with `PLUGIN_ROOT=/tmp/universal-fast-probe-plugin` and fixture stdin returned status 0, JSON keys `["injectSteps"]`, 1573 output bytes.
3. Config/CLI:
   - `node scripts/install.mjs mcp-config --quiet` -> `{"mcpServers":{"universal-fast":{"command":"node","args":["/home/hyper/universal-fast/dist/mcp-server.mjs"]}}}`.
   - `node scripts/install.mjs mcp-config --quiet --host antigravity` -> `{"mcpServers":{"fast":{...,"tools":{"batch_search":{"eager":true},...}}}}` with all five tools.
   - `mcp-config --host antigravity --tool-loading lazy` omitted `tools`; `mcp-config --host codex` failed with the documented invalid-host error; `mcp-config --rules --tools read_slices` emitted host-agnostic rules containing `read_slices`, explicit `cwd`, `lineRanges`, and CLI fallback.
   - `node dist/mcp-server.mjs --cli --help` printed direct CLI usage for `outline`, `slice`, `search`, `check`, `edit`, JSON/stdin forms, and `--cwd`/`--max-chars` flags.
   - `node --check` passed for the three runtime/installer files; `node -v` = `v22.23.4`.
4. Validator attempt:
   - `env HOME=/tmp/universal-fast-probe-home USERPROFILE=/tmp/universal-fast-probe-home XDG_CONFIG_HOME=/tmp/universal-fast-probe-home/.config agy plugin validate --strict .` -> exit 132, fatal pclmul/sigill message shown above. **Unverified** until run on compatible CPU/runtime.

## Risks when wiring `--host`

- **Dual meaning of `UNIVERSAL_FAST_HOST`:** `src/utils/host-compat.ts:184-205,318` treats values matching `cli|desktop|app|antigravity|ide|unknown` (optionally with `@version`) as surface/version overrides; `src/utils/host-adapters.ts:212-216` treats adapter aliases (`claude`, `codex`, `pi`, `opencode`, `omp`, `oh-my-pi`, `hermes`) as host IDs and defaults unknown/empty values to Antigravity. Passing an adapter value such as `claude` into the old surface parser returns no override while the adapter renderer switches shape. Do not let installer host wiring overwrite/consume `UNIVERSAL_FAST_HOST` surface/version semantics; preserve default absent/empty/unknown -> Antigravity for SessionStart. `docs/HOST_ADAPTER_ARCHITECTURE.md:42,56` explicitly requires keeping this parsing untouched.
- **Output shape must stay Antigravity-specific by default:** `renderSessionStart("antigravity", ...)` must continue emitting `injectSteps[0].systemMessage.systemMessage`; Claude/Codex shape is `hookSpecificOutput.additionalContext`, while pi/oh-my-pi/opencode are intentionally `unsupported` wrappers and Hermes is `context`. Any new host switch must be opt-in and must not alter default `mcp_config.json` server key `fast`, eager tool map, or SessionStart hook command unless explicitly requested.
- **Installer `--host` scope:** today `--host` is accepted only for `mcp-config` and only values `mcp-only|json|generic|antigravity` (`scripts/install.mjs:1342-1357,1491-1505`); `doctor`/`install`/`update` do not carry a `--host` option (doctor reads legacy `UNIVERSAL_FAST_HOST` only to label host-compat state near line 4951 in earlier inspection). Extending `--host` to install/doctor risks divergent default selection and should preserve `mcp-only` default for `mcp-config`, Antigravity default in `resolveHostId`, and existing `--rules` warning behavior.
- **Eager-tool compatibility:** Antigravity manifest and rendered snippet require explicit per-tool `{eager:true}` (or omission under lazy mode) and must never introduce `toolLoading` inside MCP JSON (`test/installer.test.ts:1476-1490`). New host profiles that filter tools must keep Antigravity's five-tool default and `fast` server name.
- **Validator/runtime availability:** the local `agy` binary currently fails on this CPU (`go/sigill-fail-fast`), so strict validation and live Antigravity host execution are unverified. Also unverified: whether Antigravity consumes injected stdout in a real running session; only JSON contract and hook subprocess behavior were verified. Known baseline limit remains that Antigravity swarm workers do not mount MCP/rules/SessionStart (`rules/AGENTS.md:21`, matrix lines 58,183,197), requiring explicit brief/CLI fallback.

## Regression checklist for host-adapter changes

- [ ] Default contract unchanged: `mcp_config.json` has root `mcpServers`, server `fast`, command/args, all five `eager:true`, no `toolLoading`.
- [ ] `hooks.json` remains root `universal-fast-snapshot.SessionStart[0]` with timeout 5 and probe/fallback behavior; installed hook still emits Antigravity `injectSteps` shape and exits 0.
- [ ] `src/session-start.ts` default output is byte-for-byte Antigravity JSON; `{}` fail-open for malformed/empty stdin and hook errors; 1500-byte snapshot cap and notice handling unchanged.
- [ ] `UNIVERSAL_FAST_HOST` absent/empty/unknown still resolves Antigravity for adapter rendering; legacy values (`cli@1.5.14`, etc.) still flow through `host-compat` without changing output shape.
- [ ] `mcp-config` default remains `mcp-only` server `universal-fast`; explicit `--host antigravity` yields `fast` with eager tools; lazy mode omits tools; invalid/missing `--host` errors match documented text.
- [ ] `--host`/`--tools`/`--schema-compat`/`--rules` remain rejected outside `mcp-config` (except allowed `swarm-brief` tools path); `--rules` still warns when host ignored.
- [ ] `plugin.json` identity fields (`universal-fast`, `0.4.0`, MIT, logo, author/homepage/repository, prompts) unchanged; `rules/AGENTS.md` routing/Quick Schemas/local override contract unchanged.
- [ ] Run targeted isolated tests: `bun test test/host-adapters.test.ts`, `bun test test/session-start.test.ts`, `bun test test/installer.test.ts -t "generates standard MCP JSON config snippets"` (or full `bun test` after build only if dist rewrite is intended).
- [ ] Run `agy plugin validate --strict .` on a compatible host; record result rather than assuming pass on this CPU.
- [ ] Inspect `git diff` after changes to ensure no edits to user `~/.gemini`, real HOME install, or unrelated configs/source.

## Unverified / skipped

- Strict plugin validator and any live Antigravity runtime/model consumption: local `agy` aborts with CPU pclmul/sigill; no compatible CLI/validator binary available in this environment.
- Full test suite and `npm test`/`bun run build`: skipped to avoid rewriting `dist` during audit; targeted tests ran directly with Bun and node checks.
- Real user `~/.gemini` install/uninstall/doctor and `--no-enable` probes: intentionally skipped to protect user environment; all install/doctor probes used `/tmp/universal-fast-probe-plugin` and isolated HOME.
- Cross-host live runtime behavior (Claude/Codex/pi/omp/opencode/Hermes): outside this slice; only adapter contract unit tests and manifest/parser inspection performed.
