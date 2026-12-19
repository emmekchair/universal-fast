# OpenAI Codex CLI 0.178.0 isolated prototype

Date: 2026-12-18. Probe root: `/tmp/codex-proto-20261218`.
Scope: isolated `HOME=/tmp/codex-proto-20261218/home`, `CODEX_HOME=/tmp/codex-proto-20261218/codex`, project `/tmp/codex-proto-20261218/project`. No repository source, config, tests, or user's real `~/.codex` were modified.

Every Codex invocation in this environment emits this stderr warning (repeated below only where relevant):

```
WARNING: proceeding, even though we could not create PATH aliases: Cannot create Codex helper binaries because CODEX_HOME resolves to "/tmp/codex-proto-20261218/codex" under the system temporary directory "/tmp". Set CODEX_HOME to an existing writable directory outside the system temporary directory.
```

## Binary and version

Command:
```bash
command -v codex
codex --version
```
Result:
- `/home/hyper/.local/bin/codex`
- `codex-cli 0.178.0` (exit 0)
- Actual Linux binary: `/home/hyper/.local/lib/node_modules/@openai/codex/node_modules/@openai/codex-linux-x64/vendor/x86_64-unknown-linux-musl/bin/codex`

## MCP TOML config shape and location (CONFIRMED)

Isolated global config file created by the CLI:
`/tmp/codex-proto-20261218/codex/config.toml`

Command:
```bash
export HOME=/tmp/codex-proto-20261218/home
export CODEX_HOME=/tmp/codex-proto-20261218/codex
codex mcp add fast --env FOO=bar -- node /home/hyper/universal-fast/dist/mcp-server.mjs
```
Exit: `0`. Stdout: `Added global MCP server 'fast'.` (stderr warning as above.)

Generated `config.toml` exact content:
```toml
[mcp_servers.fast]
command = "node"
args = ["/home/hyper/universal-fast/dist/mcp-server.mjs"]

[mcp_servers.fast.env]
FOO = "bar"
```

Readback command:
```bash
codex mcp list --json
```
Exit `0`. Returned JSON array entry:
```json
{
  "name": "fast",
  "enabled": true,
  "disabled_reason": null,
  "transport": {
    "type": "stdio",
    "command": "node",
    "args": ["/home/hyper/universal-fast/dist/mcp-server.mjs"],
    "env": {"FOO": "bar"},
    "env_vars": [],
    "cwd": null
  },
  "startup_timeout_sec": null,
  "tool_timeout_sec": null,
  "auth_status": "unsupported"
}
```

`codex mcp get fast --json` exit `0`; same entry plus `enabled_tools: null`, `disabled_tools: null`, `startup_timeout_sec: null`, `tool_timeout_sec: null`.

Project-local config discovery was **not confirmed** by `codex mcp list`:
- Created `/tmp/codex-proto-20261218/project/.codex/config.toml` containing `[mcp_servers.fast]` with `startup_timeout_sec = 10`, `tool_timeout_sec = 60`, `omit_tools_from = ["deferred"]`, and `env.FOO = "bar"`, then ran `git init -q .`.
- `codex mcp list --json` returned only the global `fast` entry with null timeouts; the project file was ignored/untrusted in that command.
- `codex exec` also warned: `warning: Untrusted project-local configuration is disabled. Run \`codex exec --trust\` to allow project configuration and MCP servers for this and future chats in the project, including MCP commands outside the sandbox. Explicitly untrusted projects must have their trust setting updated first.`
- Therefore user-global `$CODEX_HOME/config.toml` is confirmed; trusted project `.codex/config.toml` behavior was not verified.

`--strict-config`:
```bash
codex --strict-config mcp list --json
```
Exit `1`, stdout empty, stderr includes:
```
Error: `--strict-config` is not supported for `codex mcp`
```
`codex --strict-config exec --help` exits `0`.

## Hooks and session-start contract (BLOCKED end-to-end; config shape probed)

Registered a temporary user hook at `/tmp/codex-proto-20261218/codex/hooks.json`:
```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup",
        "hooks": [
          {
            "type": "command",
            "command": "/tmp/codex-proto-20261218/sessionstart-hook.sh",
            "timeout": 10,
            "statusMessage": "universal-fast SessionStart probe"
          }
        ]
      }
    ]
  }
}
```

Probe script `/tmp/codex-proto-20261218/sessionstart-hook.sh` (executable) writes stdin to `/tmp/codex-proto-20261218/hook-sessionstart.stdin` and prints:
```json
{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"UNIVERSAL_FAST_PROBE_MARKER_7f3a"}}
```

Attempted live `exec`:
```bash
export HOME=/tmp/codex-proto-20261218/home
export CODEX_HOME=/tmp/codex-proto-20261218/codex
cd /tmp/codex-proto-20261218/project
codex exec --ephemeral --skip-git-repo-check --dangerously-bypass-hook-trust 'Reply exactly PROBE_OK'
```
Result: exit `1`, empty stdout. Stderr included the trust warning above and:
```
Reading additional input from stdin. Close stdin to start the turn.
Error: Not logged in. Run `codex login` or set CODEX_API_KEY.
```
Re-run with `</dev/null` produced the same exit `1` and `Not logged in` error. Hook script did not run; `/tmp/codex-proto-20261218/hook-sessionstart.stdin` was not created.

Offline prompt rendering:
```bash
codex debug prompt-input 'Reply exactly PROBE_OK'
```
Exit `0`; returned model-visible prompt JSON (base system/developer instructions, skills catalog, environment context, and the user message). Hook script did not run and `UNIVERSAL_FAST_PROBE_MARKER_7f3a` did not appear. So `debug prompt-input` alone did not prove SessionStart hook execution or additionalContext injection.

`codex doctor --summary --json` exited `1` with `overallStatus: "fail"` (auth.credentials and other environment checks; isolated config). `config.load` and `mcp.config` passed (`1 server`, `1 stdio`); doctor check IDs did not include a hooks-specific check.

Read-only reference from user's real host (not modified): `/home/hyper/.codex/hooks.json` uses the same `{"hooks":{"SessionStart":[{"hooks":[{"command":"bash '/home/hyper/.codex/herdr-agent-state.sh' session","timeout":10,"type":"command"}]}]}}` schema and is expected at `$CODEX_HOME/hooks.json`.

Blocked/unverified:
- Live SessionStart hook execution and delivery of `additionalContext` into model-visible context are **blocked** by no isolated auth (`CODEX_API_KEY`/login absent) and were not end-to-end verified.
- `exec --ephemeral` and hook trust behavior under a real authenticated run are unverified.
- Exact project-local (`<trusted-project>/.codex/hooks.json`) or inline `[hooks.*]` behavior was not exercised.

## Session-start contract reference

- Confirmed hook output shape in probe script: `hookSpecificOutput` with `hookEventName: "SessionStart"` and `additionalContext`.
- Binary strings include `SessionStartHookSpecificOutputWire` with `additionalContext`, `SubagentStartHookSpecificOutputWire`, and `additionalContextLimit` handling (observed from installed binary; not runtime proof).
- `codex debug prompt-input` confirmed model-visible prompt composition includes developer/context blocks, but did not exercise hook injection in isolated env.

## Doctor and feature status evidence

```bash
codex doctor --summary
```
Exit `0` in summary mode: `Codex Doctor v0.178.0 linux-x86_64`; `config loaded`, `mcp 1 server (1 stdio) · 0 disabled`, `auth auth is provided by environment`, `install consistent`; summary reported `18 ok`, `1 idle`, `3 notes`, `2 warn`, `0 fail` degraded (disk/websocket warnings).

`codex features list` showed:
- `hooks stable true`
- `plugins stable true`
- `mcp_lazy_stdio_startup stable true`
- `mcp_connection_sharing stable true`
- `mcp_shared_repl_cwd stable true`
- `tool_search_always_defer_mcp_tools removed true`
- `plugin_hooks removed false`
- `tool_search removed false`
- `code_mode_tool_search under development false`

## Remaining unverified

- End-to-end authenticated Codex run: SessionStart hook invocation, stdin JSON, additionalContext injection, and model-visible prompt result.
- Project `.codex/config.toml` trust workflow and whether `codex exec --trust` loads project MCP config as expected.
- Real MCP server handshake through Codex (only registered/found via `mcp list`; not connected to the MCP server during this probe).
- Hook trust persistence (`/hooks`, `--dangerously-bypass-hook-trust`) beyond the initial isolated notice.
- Whether plugin manifest/hooks packaging (`hooks/hooks.json`, `plugin.json`) works in this version; not tested.

## Recommendation for adapter installer wiring

- Write user-global Codex MCP config to `$CODEX_HOME/config.toml` using `[mcp_servers.<name>]` with `command`, `args = [...]`, and `[mcp_servers.<name>.env]` string pairs; `codex mcp add` produced exactly this shape. For universal-fast, use `node` + absolute path to `dist/mcp-server.mjs` and inject env vars through the `env` table.
- Register SessionStart hook in `$CODEX_HOME/hooks.json` using `hooks.SessionStart[].hooks[]` command entries (not the Claude/universal-fast flat `universal-fast-snapshot.SessionStart` shape); command should emit `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"..."}}` and exit 0. Keep timeout explicit; avoid relying on project config until trust behavior is verified.
- Validate with `codex mcp list --json` / `codex mcp get <name> --json`; use `codex doctor` for config/MCP diagnostics. `--strict-config` is not accepted by `codex mcp` commands; apply it to `exec`/`app-server` only.
- Keep installer idempotent and never destructively rewrite user TOML; update only `[mcp_servers.<name>]` blocks. Do not depend on plugin packaging until verified.
- Auth is required before real hook/session-start integration tests; gate those tests or document `CODEX_API_KEY` prerequisite.
