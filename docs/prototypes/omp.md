# oh-my-pi (`omp`) isolated prototype

Status: **PASS** for isolated MCP config + extension/session-start injection. Real model completion remains unverified.

Probe date: 2026-12-18
Binary: `/home/hyper/.local/bin/omp` (ELF), version `omp/19.7.0`
Isolated HOME: `/tmp/omp-proto-20261218/home`
Isolated project: `/tmp/omp-proto-20261218/project`
No repo source, repo config, tests, or real host config were modified. Probes used `HOME=/tmp/omp-proto-20261218/home` and cwd under `/tmp`.

## Confirmed commands and outputs

```sh
omp --version
# omp/19.7.0  (exit 0)

HOME=/tmp/omp-proto-20261218/home omp config path --json
# /tmp/omp-proto-20261218/home/.omp/agent  (exit 0)

HOME=/tmp/omp-proto-20261218/home omp config list --json
# exit 0; schema includes mcp.enableProjectConfig (line 3303),
# mcp.allowedServers (3308), mcp.acpServers (3313),
# mcp.startupTimeoutMs (3318), mcp.shared (3323), plus extensions,
# disabledExtensions, enabledExtensions, tools.commandDocs,
# tools.commandInline, context.applyToolChangesImmediately, task.agentMcp.

HOME=/tmp/omp-proto-20261218/home omp --help
# exit 0; no `mcp` subcommand. Flags include --hook, -e/--extension,
# --no-extensions, --no-tools, --only-mcp, --profile, --plugin-dir,
# --mode text|json|rpc|acp|rpc-ui, --no-session, --offline.

HOME=/tmp/omp-proto-20261218/home omp mcp --help
# exit 0; prints top-level help (confirms no `omp mcp` CLI subcommand).

HOME=/tmp/omp-proto-20261218/home omp render-system --print
# exit 0; baseline (no MCP configured): 14721 bytes, one line per tool block.
```

### MCP config location and shape (confirmed)

Global isolated path: `/tmp/omp-proto-20261218/home/.omp/agent/mcp.json`
Project-local path also confirmed: `<project>/.omp/mcp.json`

Exact global file content used:

```json
{
  "$schema": "https://raw.githubusercontent.com/can1357/oh-my-pi/main/packages/coding-agent/src/mcp/schema.json",
  "mcpServers": {
    "fast": {
      "type": "stdio",
      "command": "node",
      "args": ["/home/hyper/universal-fast/dist/mcp-server.mjs"],
      "env": { "FAST_PROBE": "1" }
    }
  }
}
```

Startup timing note: `omp render-system --print` was nondeterministic without waiting (sometimes 16136 bytes / 5 MCP tools, sometimes 14721 bytes / 0). Setting env made it deterministic:

```sh
cd /tmp/omp-proto-20261218/project
export HOME=/tmp/omp-proto-20261218/home
OMP_MCP_STARTUP_TIMEOUT_MS=5000 OMP_MCP_REQUIRE_READY=1 \
  omp render-system --print > final-mcp.txt 2> final-mcp.err
# exit 0; stdout 16136 bytes; stderr 0 bytes
# mcp__fast_apply_edits
# mcp__fast_batch_search
# mcp__fast_quick_outline
# mcp__fast_read_slices
# mcp__fast_run_checks
```

Project-local config confirmed: adding `<project>/.omp/mcp.json` with server `projfast` injected `mcp__projfast_*` tools (`render-system-print`, exit 0).

Server disable confirmed: adding `"disabledServers": ["fast"]` to the top-level global config suppressed all 5 tools; output returned to 14721 bytes / 0 MCP tool matches (exit 0). Removing `disabledServers` restored 16136 bytes / 5 tools (exit 0).

Top-level schema constraints observed in binary strings (not all runtime-tested):

- `mcp.json` top-level valid keys: `$schema`, `mcpServers` (and optional server-selection keys such as `disabledServers`, `enabledServers`, `acpServers`).
- Diagnostic strings exist: `mcp.json has unknown top-level field "`, `mcp.json $schema must be`, `"mcpServers" must be an object`.
- Real user `~/.omp/agent/mcp.json` was read only, not modified. It contained an undocumented top-level `settings` object (`toolPrefix`, `idleTimeout`) and `mcpServers.web` with `url`, `headers`, `lifecycle`, `directTools`. Handling of that legacy shape by this version was not probed; preserve existing keys on merge.

### Extension and session-start mechanism (confirmed)

Discovery confirmed:

- Flat `*.ts` directly in `<project>/.omp/extensions/` loaded.
- Flat `*.ts` directly in `~/.omp/agent/extensions/` loaded.
- A file in a nested subdirectory under `extensions/` was not discovered.
- Explicit `-e <file>` also works; discovery works without `-e`.

Module shape and runtime:

- Default export is a function receiving `pi`: `export default function (pi) { ... }`.
- `pi.on("session_start", async (event, ctx) => { ... })` fires; exact event payload: `{"type":"session_start"}`.
- `ctx` had key `ui` in the observed session-start callback.
- `pi.registerTool`, `pi.registerCommand`, `pi.sendMessage`, `pi.sendUserMessage`, and `pi.getAllTools` were all functions at runtime.
- `pi.getAllTools()` at `session_start` included all five `mcp__fast_*` tools.
- `pi.sendUserMessage("UNIVERSAL_FAST_PROBE_MARKER_7f3a", { deliverAs: "nextTurn" })` returned `{}`.
- Under `omp --mode rpc --no-session`, stdout emitted user `message_start`/`message_end` events containing the exact marker text `UNIVERSAL_FAST_PROBE_MARKER_7f3a`.
- Delivery-mode strings observed in binary: `steer`, `followUp`, `nextTurn`, `aside`. Only `nextTurn` was runtime-delivered.
- `omp --mode rpc --no-session` exited 0 with stdin `/dev/null`; emitted ready JSON and available_commands; extension `session_start` ran.
- `--no-tools` cannot be combined with extension/hook flags. Exact failure (exit 2):
  `Error: --no-tools cannot be combined with --extension, -e, --hook, or --trusted-extension`

Relevant environment variables found in binary: `OMP_MCP_STARTUP_TIMEOUT_MS`, `OMP_MCP_TIMEOUT_MS`, `OMP_MCP_REQUIRE_READY`, `OMP_PLUGIN_ROOT`, `CLAUDE_PLUGIN_ROOT`, `PI_CODING_AGENT_DIR`, `OMP_PROFILE`.

Other isolated probes:

```sh
omp plugin list --json        # exit 0: {"npm":[],"marketplace":[]}
omp plugin doctor --json      # exit 0; warnings: plugins_directory/package_manifest/node_modules not created (expected isolated HOME)
omp plugin features --json    # exit 1; usage error
omp plugin discover --json    # exit 0: "No plugins available"
omp models list --json        # exit 0; 83 models listed
omp -p --no-session --no-tools --model nonexistent
# exit 1; stderr: Model "nonexistent" not found
```

`omp render-system --help`: flags `-p/--print`, `--no-project`, `--no-skills`, `--no-rules`, `--tool-prompts`, `--tool`, `--model`, `--system-prompt-template`.
`omp plugin --help`: actions `install|uninstall|list|link|doctor|features|config|enable|disable|marketplace|discover|upgrade`.
`omp config --help`: actions `list|get|set|reset|path|init-xdg`.

## What remains unverified

- Real model completion / end-to-end injection under a live auth session. Isolated probe had no live model auth; assistant turn after the injected user message aborted. User-message emission and exact marker text were confirmed, model acceptance was not.
- Delivery modes other than `nextTurn` (`steer`, `followUp`, `aside`) were seen as strings only, not runtime-tested.
- Whether the legacy top-level `settings` key in the user's real `~/.omp/agent/mcp.json` is accepted, ignored, or rejected by `omp/19.7.0` (file not modified; exact behavior not tested).
- `omp plugin install` / marketplace installation path for extensions or MCP plugin dirs was not exercised.
- Nested extension subdirectories were observed not to load; intended package layout for multi-file extensions is unverified (single-file extension works).
- `omp render-system --print --tool mcp__fast_batch_search` exited 1 with `Error: no active tool named mcp__fast_batch_search (active: read, bash, edit, eval, glob, grep, task, wait, todo, web_search, write)` when MCP startup was not ready. The deterministic startup env made MCP tools present, but `--tool` selection was not retested afterward.
- `--hook` path not exercised; only extension `session_start` was probed.
- Runtime behavior of `mcp.json` unknown-top-level-field diagnostics was inferred from binary strings, not triggered in a dedicated invalid-file test (though invalid-config strings exist for plugin MCP too).
- Custom MCP namespace behavior (`mcp.namespaceThreshold` default 12) not runtime-tested beyond observed `mcp__fast_*` naming.

## Adapter installer wiring recommendation

Classify `omp` as the existing `plugin-extension` host adapter with event `session_start`.

1. **MCP config (confirmed mechanism):** atomically merge a `fast` entry into `~/.omp/agent/mcp.json` (global scope) or `<project>/.omp/mcp.json` (project scope). Use only the confirmed server shape:
   ```json
   "fast": { "type": "stdio", "command": "node", "args": ["<abs>/dist/mcp-server.mjs"], "env": {} }
   ```
   Preserve all existing `mcpServers` entries and any existing top-level `disabledServers`/`enabledServers`; do not overwrite the file or inject extra top-level keys. Do not depend on a `omp mcp` CLI command (none exists in `19.7.0`). Optional user `--schema` field is accepted but not required by the probe.
2. **Extension delivery (confirmed mechanism):** write one flat `.ts` file directly into `~/.omp/agent/extensions/` (or `<project>/.omp/extensions/`); do not put it in a nested subdirectory. Export `export default function (pi)` and register `pi.on("session_start", async (event, ctx) => { ... })`; inject session context via `pi.sendUserMessage(text, { deliverAs: "nextTurn" })` (verified emission) or `pi.sendMessage` (API present, not separately runtime-tested).
3. **Invocation constraint:** extension delivery cannot run with `--no-tools`; adapter must not add `--no-tools` when loading the extension. Do not rely on `omp render-system --tool ...` immediately at startup; if using MCP readiness, set `OMP_MCP_REQUIRE_READY=1` and `OMP_MCP_STARTUP_TIMEOUT_MS` (e.g. `5000`) in the adapter environment.
4. **Idempotency/cleanup:** track installer-owned files and `fast` MCP server entry; avoid touching unrelated entries. Do not run uninstall/remove against the user's real HOME during tests; use isolated `HOME`.
5. **Remaining gate before shipping:** verify live-model acceptance of `sendUserMessage` with real auth and confirm merge behavior against the existing `~/.omp/agent/mcp.json` legacy shape on a copy of that file.
