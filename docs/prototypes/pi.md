# pi coding agent 1.10.0 isolated prototype

Date: 2026-12-18.
Status: PASS for real-CLI MCP config/connection and extension `session_start` / `before_agent_start` context injection. OAuth, actual model-driven MCP tool calls, and project-trust runtime remain unverified.
Scope: isolated temp roots under `/tmp/pi-proto-20261218`, `/tmp/pi-probe-*`; isolated `HOME` and `PI_CODING_AGENT_DIR`; mock OpenAI-compatible HTTP server on `127.0.0.1`. No repository source, config, tests, or user real host config were modified. No uninstall/remove commands were run.

Binary:
```bash
command -v pi
pi --version
```
Observed: `/home/hyper/.local/bin/pi` (symlink to `/home/hyper/.pi/agent/bin/pi`), version `1.10.0` (exit 0). Managed install root: `/home/hyper/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-coding-agent/`.

All probes below used `PI_OFFLINE=1` and closed stdin (`</dev/null`). In earlier runs where stdin was inherited from the tool harness, non-interactive `pi` sometimes hung with empty output until `timeout` (exit 124); closing stdin made the run complete cleanly. This is a probe-environment behavior note, not verified as a pi product requirement.

## 1. MCP config shape and location (CONFIRMED)

Global MCP config path confirmed: `$PI_CODING_AGENT_DIR/mcp.json`; default user path is `~/.pi/agent/mcp.json`. Project path confirmed: `.pi/mcp.json` in cwd; project config is ignored until project trust.

Empty global list:
```bash
ROOT=/tmp/pi-proto-20261218
HOME=$ROOT/home PI_CODING_AGENT_DIR=$ROOT/agent PI_OFFLINE=1 \
  timeout 20 pi mcp list --json </dev/null
```
Exit `0`. Stdout:
```json
{
  "servers": [],
  "errors": []
}
```
Stderr empty.

Global add:
```bash
HOME=$ROOT/home PI_CODING_AGENT_DIR=$ROOT/agent PI_OFFLINE=1 \
  pi mcp add fast -- node /home/hyper/universal-fast/dist/mcp-server.mjs </dev/null
```
Exit `0`. Stdout:
```
Added global MCP server "fast" in /tmp/pi-proto-20261218/agent/mcp.json.
Check it with: pi mcp list
```
Stderr empty. Generated `/tmp/pi-proto-20261218/agent/mcp.json`:
```json
{
  "mcpServers": {
    "fast": {
      "command": "node",
      "args": [
        "/home/hyper/universal-fast/dist/mcp-server.mjs"
      ]
    }
  }
}
```
Shape confirmed: JSON root key `mcpServers`; stdio entry uses `command` and `args` (no `type` required); server key must match `^[A-Za-z0-9_-]+$`. Invalid name probe:
```json
{"mcpServers":{"bad name":{"command":"node","args":["-e","1"]}}}
```
`pi mcp list --json` exit `1`, errors:
```
/tmp/pi-proto-20261218/bad/agent/mcp.json: invalid server name "bad name" (use letters, digits, "_" and "-")
```
Before trust, `pi` auto-creates an empty agent directory for empty `mcp list`; when the agent dir is isolated, no user config is touched.

Connection probe:
```bash
HOME=$ROOT/home PI_CODING_AGENT_DIR=$ROOT/agent PI_OFFLINE=1 \
  timeout 20 pi mcp list --json </dev/null
```
Exit `0`. Stdout:
```json
{
  "servers": [
    {
      "name": "fast",
      "scope": "global",
      "source": "/tmp/pi-proto-20261218/agent/mcp.json",
      "enabled": true,
      "exposure": "codemode",
      "transport": "node /home/hyper/universal-fast/dist/mcp-server.mjs",
      "state": "connected",
      "tools": [
        "batch_search",
        "apply_edits",
        "read_slices",
        "quick_outline",
        "run_checks"
      ]
    }
  ],
  "errors": []
}
```
Stderr empty. This confirms real `pi` 1.10.0 connects over stdio to the repo `dist/mcp-server.mjs`, sees 5 tools, and defaults to `exposure: "codemode"`.

Extra Antigravity-shaped key probe: a config containing `mcpServers.fast.command`, `args`, and an extra `tools` eager map still returned `state: "connected"` and the same 5 tools with `exposure: "codemode"` (exit `0`, stderr empty). `pi mcp add` itself writes only `command`/`args`; the `tools` key is ignored rather than mapped to pi exposure. Do not rely on Antigravity `mcp_config.json` as pi's native config; write pi-shaped `mcpServers.fast.{command,args}` (plus `env` if needed).

Project-local add:
```bash
cd $ROOT/proj/work
HOME=$ROOT/proj/home PI_CODING_AGENT_DIR=$ROOT/proj/agent PI_OFFLINE=1 \
  timeout 15 pi mcp add fast --local -- node /home/hyper/universal-fast/dist/mcp-server.mjs </dev/null
```
Exit `0`. Stdout:
```
Added project MCP server "fast" in /tmp/pi-proto-20261218/proj/work/.pi/mcp.json.
The project is not trusted, so /tmp/pi-proto-20261218/proj/work/.pi/mcp.json is ignored until you start pi in the project and trust it.
```
Written `/tmp/pi-proto-20261218/proj/work/.pi/mcp.json`:
```json
{
  "mcpServers": {
    "fast": {
      "command": "node",
      "args": [
        "/home/hyper/universal-fast/dist/mcp-server.mjs"
      ]
    }
  }
}
```
Therefore global install path is `~/.pi/agent/mcp.json`; project path requires trusted project `.pi/mcp.json`.

Docs/schema confirm HTTP MCP servers use `url`/`headers`/`oauth`/`auth`; stdio `mcp.json` schema is in installed package `schemas/mcp.schema.json`. OAuth runtime was not exercised.

## 2. Extension and session-start mechanism (CONFIRMED)

Mechanism: auto-discovered extension TS module in `$PI_CODING_AGENT_DIR/extensions/*.ts` (default `~/.pi/agent/extensions/`). No `hooks.json` or `SessionStart` stdout JSON contract. Real `pi` loaded the extension factory and ran `session_start` and `before_agent_start`; both injected content was present in the actual model request.

Probe extension `/tmp/pi-proto-20261218/ext/agent/extensions/probe.ts`:
```ts
import * as fs from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
const logPath = "/tmp/pi-proto-20261218/ext/marker.log";
export default function (pi: ExtensionAPI) {
  fs.appendFileSync(logPath, "factory\n");
  pi.on("session_start", async (event, ctx) => {
    fs.appendFileSync(logPath, `session_start:${event.reason}:${ctx.cwd}\n`);
    pi.sendMessage({ customType: "universal-fast-probe", content: "SESSION_CONTEXT_INJECTED_XYZ", display: true });
  });
  pi.on("before_agent_start", async (event, ctx) => {
    fs.appendFileSync(logPath, `before_agent_start:${event.messageType}\n`);
    return { systemPrompt: event.systemPrompt + "\n\nSYSTEM_PROMPT_APPENDED_XYZ" };
  });
}
```
Model config in isolated agent dir:
```json
{"providers":{"probe":{"baseUrl":"http://127.0.0.1:19110/v1","api":"openai-completions","apiKey":"probe-key","models":[{"id":"probe-model","contextWindow":32768,"maxTokens":1024}]}}}
```
`settings.json`:
```json
{"defaultProvider":"probe","defaultModel":"probe-model"}
```
Run (mock server on `127.0.0.1:19110` in same shell):
```bash
HOME=$ROOT/ext/home PI_CODING_AGENT_DIR=$ROOT/ext/agent PI_OFFLINE=1 \
  timeout 15 pi --offline --no-session -p --mode json --no-tools --no-context-files \
  --provider probe --model probe-model "hello" </dev/null
```
Exit `0`; stderr empty. Marker log exact:
```
factory
session_start:startup:/tmp/pi-proto-20261218/ext/work
before_agent_start:user
```
Model request captured by mock server: one POST `/v1/chat/completions`, model `probe-model`, 3 messages:
```
0 system HAS_SYS=true  HAS_SESSION=false preview="You are a coding assistant running inside pi, a coding agent harness..."
1 user   HAS_SYS=false HAS_SESSION=true  preview=[{"type":"text","text":"SESSION_CONTEXT_INJECTED_XYZ"}]
2 user   HAS_SYS=false HAS_SESSION=false preview=[{"type":"text","text":"hello"}]
```
JSON event stream included `message_start`/`message_end` with `role=custom` and `SESSION_CONTEXT_INJECTED_XYZ`, then `user` `hello`, then assistant `MOCK_REPLY`, and ended with `agent_settled`. This confirms both delivery paths reach the provider: `session_start` -> `pi.sendMessage(...)` as a custom user-role message, and `before_agent_start` returned `systemPrompt` appended to the system message. Note: returning `systemPrompt` replaces/chains the entire prompt (docs warn whole-prompt change can cause cache miss); prefer `pi.sendMessage` or a delimited system-prompt append when wiring context.

Rules-file loading also confirmed in the same isolated harness:
- Files `$PI_CODING_AGENT_DIR/AGENTS.md` containing `AGENT_RULES_MARKER_XYZ` and `$PI_CODING_AGENT_DIR/APPEND_SYSTEM.md` containing `APPEND_SYSTEM_MARKER_XYZ`.
- `pi --offline --no-session -p --no-tools --provider probe --model probe-model "hello" </dev/null` exit `0`; mock request had 2 messages, and system message contained both markers (`AGENTS=true APPEND=true`, system length 2042). This confirms agent-dir rules/append-system paths load without needing an extension.

## 3. What remains unverified / blocked

- OAuth MCP config/auth flow: only docs/schema inspected (`url`, `headers`, `oauth`, `auth.provider`); no live OAuth server flow tested. Unverified.
- Actual model-driven invocation of the 5 `fast` MCP tools through pi's codemode exposure: `pi mcp list` connected and enumerated tools, but no prompt was run that invoked `mcp__fast__*` or verified codemode execution. Unverified.
- Tool exposure mapping: default is `codemode`; Antigravity `tools` eager map is ignored in pi. Whether pi should use `exposure: "direct"`/`"deferred"` or its codemode tool for the desired UX is unverified.
- Project `.pi/mcp.json` discovery after accepting project trust was not exercised; only the untrusted warning and file creation were observed.
- Extension error/rollback behavior, multiple extensions, and package manifest `pi.extensions` discovery were not probed (only default auto-discovery `extensions/*.ts` confirmed).
- Whether real interactive TUI path differs from `-p --mode json`; only non-interactive print/JSON modes were probed.
- `session_start` event reasons other than `startup` not exercised.
- The extension was loaded despite no local `node_modules`; `import type` erasure worked. Runtime imports of pi packages were not tested.

## 4. Recommendation for adapter installer wiring

- Set pi MCP target to `~/.pi/agent/mcp.json` (respect `$PI_CODING_AGENT_DIR` when set), root key `mcpServers`, server key `universal-fast` or `fast`; write JSON merge preserving unrelated servers and `$schema`. Server shape: `{"command":"node","args":["<repo>/dist/mcp-server.mjs"]}`; add `env` only when needed. Do not write Antigravity `mcp_config.json` or its `tools` map to pi.
- Project mode target `.pi/mcp.json` only if installer also communicates/handles pi project trust; otherwise use global agent-dir config.
- Never generate a fake `SessionStart` hook or `hooks.json` for pi. Either (a) install a pi extension TS module into `$PI_CODING_AGENT_DIR/extensions/` that registers `session_start` and calls `pi.sendMessage` (or `before_agent_start` returning a system-prompt append), or (b) rely on marked blocks in `$PI_CODING_AGENT_DIR/AGENTS.md` and/or `APPEND_SYSTEM.md` (confirmed loaded) for rules-only context. Preferred for session-start text delivery: extension using `pi.sendMessage({customType, content, display})` in `session_start`, with a marked/owned module file and uninstall removing only that owned file. Avoid whole-prompt replacement unless intentionally chosen.
- Keep `HOST_ADAPTERS.pi.hooks.stdout` as `unsupported`; `event: "session_start"`, `mechanism: "plugin-extension"`, `configPath: ".pi/agent/extensions"` matches observed behavior. Update installer/doctor to validate through `pi mcp list --json` with isolated or user env, report OAuth/tool-invocation/trust caveats as unverified, and never claim SessionStart stdout contract.
- MCP key name constraint: use an accepted pi server key (e.g. `fast` or `universal-fast`, only letters/digits/`_`/`-`); avoid spaces/dots. `exposure` defaults to `codemode`; if direct tool names are required, explicitly set `exposure` after confirming desired UX.

## Exact command log (representative)

- `command -v pi` -> `/home/hyper/.local/bin/pi`; `pi --version` -> `1.10.0` (exit 0).
- Empty isolated `pi mcp list --json` -> exit 0, `{"servers":[],"errors":[]}`.
- Isolated `pi mcp add fast -- node /home/hyper/universal-fast/dist/mcp-server.mjs` -> exit 0; wrote `/tmp/pi-proto-20261218/agent/mcp.json` with `mcpServers.fast.{command,args}`.
- Isolated `pi mcp list --json` -> exit 0; `state: "connected"`, `exposure: "codemode"`, tools `[batch_search, apply_edits, read_slices, quick_outline, run_checks]`.
- Isolated `pi mcp add fast --local -- ...` in temp project -> exit 0; wrote `.pi/mcp.json`, printed untrusted-project ignore warning.
- Isolated `pi mcp list --json` with invalid server name -> exit 1; error `invalid server name "bad name" (use letters, digits, "_" and "-")`.
- Isolated extension + mock provider run above -> exit 0; marker log `factory`, `session_start:startup:<cwd>`, `before_agent_start:user`; model request had `SYSTEM_PROMPT_APPENDED_XYZ` in system and `SESSION_CONTEXT_INJECTED_XYZ` as custom user message.
- Isolated rules probe with agent-dir `AGENTS.md` + `APPEND_SYSTEM.md` -> exit 0; both markers in model system message.
