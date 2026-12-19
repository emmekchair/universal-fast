# OpenCode real-CLI prototype

Status: PASS (core MCP config + plugin/context injection confirmed in isolated temp env)

Tested binary: `/home/hyper/.opencode/bin/opencode` v2.5.1.
All probes used isolated `HOME`/`XDG_*` under `/tmp/oc-probe` and `/tmp/oc-probe-jsonc`.
No repo source/config/test files or user real host config were modified.

## Commands run and observed results

### 1. `opencode mcp add` shape and target

Isolated env: `HOME=/tmp/oc-probe/home`, `XDG_CONFIG_HOME=/tmp/oc-probe/config`, `XDG_DATA_HOME=/tmp/oc-probe/data`, `XDG_STATE_HOME=/tmp/oc-probe/state`, `XDG_CACHE_HOME=/tmp/oc-probe/cache`, cwd `/tmp/oc-probe/proj`.

Project-scope command:

```bash
opencode mcp add fast --env FOO=bar -- node /home/hyper/universal-fast/dist/mcp-server.mjs
```

Exit: `0`. Stdout:

```
MCP server "fast" added to /tmp/oc-probe/proj/opencode.json
```

Written `/tmp/oc-probe/proj/opencode.json`:

```json
{
  "mcp": {
    "servers": {
      "fast": {
        "type": "local",
        "command": ["node", "/home/hyper/universal-fast/dist/mcp-server.mjs"],
        "environment": { "FOO": "bar" }
      }
    }
  }
}
```

Global-scope command:

```bash
opencode mcp add fast --global --env FOO=bar -- node /home/hyper/universal-fast/dist/mcp-server.mjs
```

Exit: `0`. Stdout:

```
MCP server "fast" added to /tmp/oc-probe/config/opencode/opencode.json
```

`mcp add` without `--global` in a directory outside an OpenCode project wrote `opencode.json` in cwd (verified `/tmp/oc-probe/config/opencode/globalproj/opencode.json`), not the global config. Therefore installer wiring must pass `--global` for user-wide config.

On `/tmp/oc-probe-jsonc` with pre-existing `/tmp/oc-probe-jsonc/config/opencode/opencode.jsonc` containing a comment, `opencode mcp add fast --global ...` exited `0` and wrote to `opencode.jsonc`, preserving the comment and `mcp.servers.fast` shape. Therefore `opencode.jsonc` is supported when already present; if absent, CLI creates `opencode.json`.

### 2. Config discovery and path confirmation

`opencode --standalone debug paths` exit `0`:

```
home       /tmp/oc-probe/home
data       /tmp/oc-probe/data/opencode
cache      /tmp/oc-probe/cache/opencode
config     /tmp/oc-probe/config/opencode
state      /tmp/oc-probe/state/opencode
log        /tmp/oc-probe/data/opencode/log
db         /tmp/oc-probe/data/opencode/opencode.db
```

`opencode --standalone debug config` exit `0` returned the resolved project or global document. With project config it listed `/tmp/oc-probe/proj/opencode.json` and its `info.mcp.servers.fast`; with global-only config it listed `/tmp/oc-probe/config/opencode/opencode.json` and its `info.mcp.servers.fast`.

Note: `opencode --standalone mcp list` returned exit `0` with stdout `No MCP servers configured` in both cases, despite config discovery showing the server. This appears to be a CLI/standalone behavior gap; not used as evidence that config was missing. Authenticated server API `/api/mcp` did confirm the server as connected (see below).

Real user config inspection (read-only): `/home/hyper/.config/opencode/opencode.jsonc` has `mcp.servers` with local server `codegraph` (`type:"local"`, `command:["codegraph","serve","--mcp"]`, `disabled:false`, `codemode:false`) and remote server `web` (`type:"remote"`, `url:"http://127.0.0.1:8000/mcp"`, `oauth:false`). It also has `plugins` array (e.g. `"@plannotator/opencode@latest"`) and legacy `plugin` key.

### 3. Live MCP connection through isolated server

Started isolated server:

```bash
opencode serve --hostname 127.0.0.1 --port 45679 --print-logs --log-level debug
```

Startup printed `server listening on http://127.0.0.1:45679` and a generated `server password ...`.

Server log (`/tmp/oc-probe/data/opencode/log/opencode.log`) showed:

```
spawning process command=node args="[\"/home/hyper/universal-fast/dist/mcp-server.mjs\"]" cwd=/tmp/oc-probe/proj ... server=fast
mcp connected server=fast tools=5
```

Authenticated HTTP API probe (`Authorization: Basic base64("opencode:<password>")`, endpoint `/api/mcp`) returned exit `0`, HTTP `200`:

```json
{
  "location": { "directory": "/tmp/oc-probe/proj" },
  "data": [{ "name": "fast", "status": { "status": "connected" } }]
}
```

So project `opencode.json` MCP config was loaded by the server and the real server process connected to `universal-fast` MCP with 5 tools exposed.

### 4. Plugin discovery and context-injection mechanism

Project plugin created at `/tmp/oc-probe/proj/.opencode/plugins/probe-context.ts` using `@opencode/plugin` `Plugin.define({ id, setup(ctx) })` and `ctx.session.hook("context", event => event.system.push({ type: "text", text: "PROBE_CONTEXT_INJECTION" }))`.

Global plugin also created at `/tmp/oc-probe/config/opencode/plugins/global-probe.ts`.

`opencode --standalone plugin list` with plugins present returned exit `0` and `No plugins found`. This CLI command does not reflect local `.ts` plugin discovery; server API `/api/plugin` did report the project plugin:

```json
{ "id": "probe-context", "source": { "type": "local" }, "state": { "status": "active" } }
```

Both project and global plugins executed in `opencode run --standalone`; event log showed both `GLOBAL_SETUP` and project `setup`:

```
GLOBAL_SETUP dir=/tmp/oc-probe/proj
setup directory=/tmp/oc-probe/proj
hooks registered=1
context hooks fired keys=sessionID,model,system,messages,options,agent,tools session=ses_d76401098ffeqVhTil9G8kHJAe
```

### 5. End-to-end context injection proof

Started local mock OpenAI-compatible provider on `127.0.0.1:45677` (isolated temp script `/tmp/oc-probe/mock-server.py`) and configured isolated global config provider `mock` (`package: "aisdk:@ai-sdk/openai-compatible"`, `baseURL: "http://127.0.0.1:45677/v1"`, model `mock-model`).

First attempt with wrong package name `aisdk:@ai/openai-compatible` failed exit `1`:

```
{"type":"error",...,"error":{"type":"provider.no-route","message":"Cannot initialize mock/mock-model: Failed to install @ai/openai-compatible: 404 Not Found - GET https://registry.npmjs.org/@ai%2fopenai-compatible - Not found"}}
```

After correcting package to `aisdk:@ai-sdk/openai-compatible`, command:

```bash
opencode run --standalone --model mock/mock-model --auto --format json "PROBE_PING"
```

Exit `0`. Response JSON included `"text":"MOCK_OK"`. Mock server captured 2 requests:

- Request 0: internal title-generation call; system prompt did not contain injected text (`PROBE_CONTEXT_INJECTION=False`).
- Request 1: agent request. Captured system message length `6711`, contained `PROBE_CONTEXT_INJECTION=True` (once), and included MCP server catalog line `- fast (5 tools, none shown)`. `tools` list had 12 top-level tools including `execute` (Code Mode runtime), `edit`, `glob`, `grep`, `question`, `read`, `shell`, `skill`, `subagent`, `webfetch`, `websearch`, `write`.

This confirms real CLI plugin loading from project `.opencode/plugins/` and global `${XDG_CONFIG_HOME}/opencode/plugins/`, and confirms `ctx.session.hook("context")` runs per model request and its `event.system.push(...)` reaches the model request system message.

### 6. CLI behaviors / caveats observed

- `opencode mcp list` without `--standalone` failed exit `1` because background managed service port `49374` was already in use by pre-existing real `opencode serve --service` (PID 1743633). Do not probe/stop real service; use isolated ports/standalone or authenticated API.
- `opencode --standalone mcp list /tmp/oc-probe/proj` exit `1`: `Unexpected positional argument: "/tmp/oc-probe/proj"`.
- `opencode --standalone mcp list` reports no servers even when `debug config` and server API do. Use server API `/api/mcp` for verification.
- `opencode --standalone plugin list` reports no plugins even when `.opencode/plugins/*.ts` are active in server API and `opencode run`.
- `opencode plugin check` is for package update checks, not local plugin validation. No dedicated local plugin validator subcommand confirmed.
- MCP default Code Mode: server MCP tools appear as catalog under `fast (5 tools, none shown)` inside Code Mode `execute`, not as top-level direct tool functions. Existing real config uses `"codemode": false` for codegraph to expose directly. Adapter should choose based on desired injection/use.
- Session-start hook: no dedicated `session.start` hook verified. Use `session.hook("context")` for per-model-request injection; `ctx.event.subscribe()` may listen to `session.created`/`session.idle` (not directly verified in this probe). No dedicated plugin validator confirmed.

## Confirmed MCP config shape/location

- Global config path: `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/opencode.json` (or existing `opencode.jsonc` in same dir; CLI preserves `.jsonc` if it exists). Under real user: `/home/hyper/.config/opencode/opencode.jsonc` exists; `/home/hyper/.config/opencode/opencode.json` also exists.
- Project config path: `<project>/opencode.json` (also `.opencode/opencode.json` documented; not separately tested here).
- Shape confirmed by real CLI and live connection:

```json
{
  "mcp": {
    "servers": {
      "<name>": {
        "type": "local",
        "command": ["<cmd>", "<arg>"],
        "environment": { "KEY": "value" },
        "disabled": false,
        "codemode": false
      }
    }
  }
}
```

`env` CLI flag maps to `environment` object in JSON. Remote shape from real user config: `{"type":"remote","url":"...","oauth":false}`.

## Confirmed plugin/context mechanism

- Plugin file locations confirmed: project `.opencode/plugins/<name>.ts` and global `${XDG_CONFIG_HOME}/opencode/plugins/<name>.ts` (also `~/.config/opencode/plugins`). Both loaded in isolated probe.
- API: `import { Plugin } from "@opencode/plugin"`; `export default Plugin.define({ id, async setup(ctx) { ... } })`.
- Context injection confirmed: register `ctx.session.hook("context", (event) => { event.system.push({ type: "text", text }); })`. Hook event keys observed: `sessionID, model, system, messages, options, agent, tools`.
- Plugin list API `/api/plugin` reports local plugins active; `opencode plugin list` CLI does not list local plugins.
- Global config also supports `plugins` array for package plugins (e.g. `@plannotator/opencode@latest`) and legacy `plugin` key; package plugin install via `opencode plugin add <package>` not needed for local-file prototype.

## Remaining unverified / blocked

- Unverified: exact behavior of `opencode plugin add` for local package paths (only package registry/git spec help inspected, not run).
- Unverified: `ctx.event.subscribe()` for `session.created`/`session.idle`; no session-start hook exists, so if universal-fast hook needs a session-start semantic it must be simulated via a context hook firing on first request per session (cache by `sessionID`) or event subscription probe.
- Unverified: behavior on real user's existing `opencode.jsonc` with both `plugin` and `plugins` keys; all mutations were isolated. Real config must not be edited during tests.
- Unverified: remote MCP server invocation via `opencode mcp add --url`; real config confirms remote shape, but remote call was not tested.
- Unverified: Windows/platform paths and opencode versions other than v2.5.1.
- Blocked/not performed: testing MCP tool invocation through Code Mode from modeled session (only exposure/catalog and connection confirmed). Could be done with a mock model requesting `execute` call, not needed for prototype acceptance.
- Not performed: any mutation of `/home/hyper/universal-fast` source/config/tests or user's real `~/.config/opencode` config; all probes under `/tmp`.

## Recommendation for adapter installer wiring

1. Detect opencode binary/version (`opencode --version`) and config paths via `opencode debug paths` under user's real env.
2. For user-wide MCP registration, invoke `opencode mcp add <name> --global --env KEY=VALUE -- <command> <args>`; this handles existing `opencode.json`/`opencode.jsonc` and preserves `mcp.servers.<name>` shape. Avoid manually rewriting JSONC. Ensure installer does not rely on project-cwd default.
3. If multiple servers or custom `disabled`/`codemode` flags are needed, edit the JSON document directly using JSONC-aware parser; preserve existing `plugins`/`plugin` entries and comments.
4. For context injection, install a plugin file under `${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins/<slug>.ts` (user-wide) or `<project>/.opencode/plugins/<slug>.ts` (project-scope, isolated temp probe confirmed loading), using `ctx.session.hook("context", ...)` to push context into `event.system`; cache any one-time session logic by `event.sessionID`.
5. Verify through isolated server API rather than `opencode --standalone mcp list/plugin list`: start isolated `opencode serve --hostname 127.0.0.1 --port <free> --print-logs`, read generated password, GET `/api/mcp` and `/api/plugin` with `Authorization: Basic base64("opencode:<password>")`, or run `opencode run --standalone --model <model>` against a mock provider as done here.
6. Do not assume `session.start` hook exists; use `session.hook("context")` and guard first-run injection per `sessionID`.
7. Be defensive about the real background service already occupying the managed port; use explicit isolated `--server`/`--standalone` or a free port for probe/verification and never stop the user's service.
