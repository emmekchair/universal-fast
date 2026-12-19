# Claude Code 2.1.348 isolated prototype

Date: 2026-12-18. Probe root: `/tmp/claude-proto-20261218`.
Scope: isolated `HOME=/tmp/claude-proto-20261218/home`, `CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude`, cwd `/home/hyper/universal-fast`. No repository source, config, tests, or user's real `~/.claude` were modified. `CLAUDECODE` was unset for isolated commands. Auth/model routing came from the inherited local proxy environment (`ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL`), not from user config files.

## Binary and version

Command:
```bash
env -u CLAUDECODE HOME=/tmp/claude-proto-20261218/home \
  CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude \
  /home/hyper/.local/bin/claude --version
```
Exit `0`. Output:
```text
2.1.348 (Claude Code)
```
Node available at probe time: `v22.23.4`.

## MCP config shape and location (CONFIRMED via local scope)

Command:
```bash
env -u CLAUDECODE HOME=/tmp/claude-proto-20261218/home \
  CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude \
  /home/hyper/.local/bin/claude mcp add --scope local fast \
  --env FOO=bar -- node /home/hyper/universal-fast/dist/mcp-server.mjs
```
Exit `0`. Stdout:
```text
Added stdio MCP server fast with command: node /home/hyper/universal-fast/dist/mcp-server.mjs to local config
File modified: /tmp/claude-proto-20261218/home/.claude/.claude.json [project: /home/hyper/universal-fast]
```

Generated file: `/tmp/claude-proto-20261218/home/.claude/.claude.json`.
Exact project entry shape:
```json
{
  "projects": {
    "/home/hyper/universal-fast": {
      "mcpServers": {
        "fast": {
          "type": "stdio",
          "command": "node",
          "args": [
            "/home/hyper/universal-fast/dist/mcp-server.mjs"
          ],
          "env": {
            "FOO": "bar"
          }
        }
      }
    }
  }
}
```
No top-level `mcpServers` was written. The `projects` key is the absolute project cwd; run from a different cwd/use another scope to target another project.

Readback commands:
```bash
env -u CLAUDECODE HOME=/tmp/claude-proto-20261218/home \
  CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude \
  /home/hyper/.local/bin/claude mcp get fast
env -u CLAUDECODE HOME=/tmp/claude-proto-20261218/home \
  CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude \
  /home/hyper/.local/bin/claude mcp list
```
Both exit `0`. `mcp get fast` reported Scope `Local`, Status `✔ Connected`, Type `stdio`, Command `node`, Args `/home/hyper/universal-fast/dist/mcp-server.mjs`, Environment `FOO=bar`. `mcp list` output:
```text
fast: node /home/hyper/universal-fast/dist/mcp-server.mjs - ✔ Connected
```
This confirms CLI registration, location, stdio shape, and MCP handshake reachability of the actual `dist/mcp-server.mjs`. It does **not** prove a Claude model tool call through the `fast` server.

The docs snapshot (`/tmp/ccdocs/mcp.md`) also documents project `.mcp.json` with root `mcpServers`, and plugin-root `.mcp.json`; neither project nor plugin `.mcp.json` auto-load was live-tested in this probe. Current repo has `mcp_config.json` with Antigravity-specific `tools`/`eager` metadata; Claude's confirmed shape above has only `type`, `command`, `args`, `env`.

## Plugin packaging and validator (BLOCKED for current repo)

Current repo root has an Antigravity `plugin.json` and no `.claude-plugin/` directory. Command:
```bash
env -u CLAUDECODE HOME=/tmp/claude-proto-20261218/home \
  CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude \
  /home/hyper/.local/bin/claude plugin validate /home/hyper/universal-fast
```
Exit `1`. Output:
```text
Validating plugin manifest: /home/hyper/universal-fast

✘ Found 1 error:

  ❯ directory: No manifest found in directory. Expected .claude-plugin/marketplace.json or .claude-plugin/plugin.json

✘ Validation failed
```
`claude plugin validate /home/hyper/universal-fast --strict --json` also exited `1` with `"success": false` and the same manifest error. Therefore the current repository directory cannot be passed directly to Claude Code as a plugin.

Isolated probe plugin was accepted:
- `/tmp/claude-proto-20261218/plugin/.claude-plugin/plugin.json`:
```json
{"name":"universal-fast-probe","version":"1.0.0","description":"isolated SessionStart probe"}
```
- `/tmp/claude-proto-20261218/plugin/hooks/hooks.json`:
```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup",
        "hooks": [
          {
            "type": "command",
            "command": "/tmp/claude-proto-20261218/sessionstart-hook.sh",
            "timeout": 5
          }
        ]
      }
    ]
  }
}
```

Validator command:
```bash
env -u CLAUDECODE HOME=/tmp/claude-proto-20261218/home \
  CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude \
  /home/hyper/.local/bin/claude plugin validate /tmp/claude-proto-20261218/plugin
```
Exit `0`; final line:
```text
✔ Validation passed with warnings
```
Warnings noted missing `author`, `README.md`, `LICENSE`, and icon (directory/plugin checks). With `--strict` the same minimal fixture exited `1` because warnings are treated as errors; no full strict-clean package was built or validated.

## SessionStart hook contract (CONFIRMED end-to-end in isolated plugin)

Hook script `/tmp/claude-proto-20261218/sessionstart-hook.sh`:
```sh
#!/bin/sh
echo "STDIFFROMHOOK" >&2
cat > /tmp/claude-proto-20261218/hook-stdin.json
printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"CLAUDE_PROTO_MARKER_9127"}}'
exit 0
```

Live prompt command:
```bash
env -u CLAUDECODE HOME=/tmp/claude-proto-20261218/home \
  CLAUDE_CONFIG_DIR=/tmp/claude-proto-20261218/home/.claude \
  /home/hyper/.local/bin/claude -p \
  --plugin-dir /tmp/claude-proto-20261218/plugin \
  --output-format text --max-turns 1 \
  'Reply with exactly the marker token from your SessionStart additional context, or NO_MARKER if absent.' \
  </dev/null
```
Exit `0`. Stdout:
```text
CLAUDE_PROTO_MARKER_9127
```
Stderr included:
```text
[claude-code:unrecognized_model] {"model":"deepseek-v4.1-flash[1m]","query_source":"sdk"}
```

Hook stdin captured verbatim at `/tmp/claude-proto-20261218/hook-stdin.json`:
```json
{"session_id":"4a02ade8-87d9-4ee2-b9c0-0f0f782d6101","transcript_path":"/tmp/claude-proto-20261218/home/.claude/projects/-home-hyper-universal-fast/4a02ade8-87d9-4ee2-b9c0-0f0f782d6101.jsonl","cwd":"/home/hyper/universal-fast","hook_event_name":"SessionStart","source":"startup"}
```
Transcript evidence at `/tmp/claude-proto-20261218/home/.claude/projects/-home-hyper-universal-fast/4a02ade8-87d9-4ee2-b9c0-0f0f782d6101.jsonl`:
- `hook_success` attachment for `SessionStart:startup`, `exitCode: 0`, stdout exactly the JSON above plus newline, stderr `STDIFFROMHOOK\n`.
- `hook_additional_context` attachment with `content: ["CLAUDE_PROTO_MARKER_9127"]`.
- System reminder text: `SessionStart hook additional context: CLAUDE_PROTO_MARKER_9127`.
- Assistant response: `CLAUDE_PROTO_MARKER_9127`.

This confirms, for the isolated fixture plugin and Claude Code `2.1.348`: plugin `hooks/hooks.json` loads via `--plugin-dir`, SessionStart startup hook fires, stdin JSON contains `session_id`, `transcript_path`, `cwd`, `hook_event_name`, and `source`, exit-0 JSON `hookSpecificOutput` with `hookEventName: "SessionStart"` and `additionalContext` is injected, and the model can consume that injected context. Non-JSON stdout before JSON is documented as invalidating JSON; fixture emitted only the JSON line on stdout and kept diagnostics on stderr.

Repo reference (`/home/hyper/universal-fast/src/utils/host-adapters.ts`): `resolveHostId` maps `claude`/`claude-code` to `claude-code`; `renderSessionStart` emits the same `hookSpecificOutput` JSON shape. `src/session-start.ts:292-293` (and current `dist/session-start.mjs` at the corresponding main tail) selects the renderer from `UNIVERSAL_FAST_HOST`. This source is present in the working tree but was not invoked as a Claude plugin in this probe.

## Remaining unverified / blocked

- **Blocked for direct install:** current `/home/hyper/universal-fast` has no Claude `.claude-plugin/plugin.json`; Claude validator fails at directory manifest discovery. Current root `plugin.json` is Antigravity schema and current root `hooks.json` is flat Antigravity schema (`universal-fast-snapshot.SessionStart`), not the accepted Claude `{"hooks":{"SessionStart":[...]}}` shape.
- Project `.mcp.json`, plugin-root `.mcp.json`, user-scope config, and `claude mcp add-json` were not live-probed; only local scope `.claude.json` via `claude mcp add --scope local` was confirmed.
- No Claude model tool call was made against the registered `fast` MCP server (handshake status only).
- Current `mcp_config.json` `tools`/`eager` field compatibility with Claude is untested and should not be assumed. Docs snapshot describes `alwaysLoad: true` (server) or `_meta["anthropic/alwaysLoad"]: true` (tool), but live behavior was not tested.
- Actual universal-fast SessionStart script execution through a Claude plugin, `UNIVERSAL_FAST_HOST` propagation, snapshot byte caps (`MAX_SNAPSHOT_BYTES=1500`, stdin budget `256*1024`), and `SessionStart` matchers `resume|clear|compact|fork` were not live-tested. Probe used only `startup`.
- Strict plugin validation passing with a complete package (author/README/LICENSE/icon and directory checks) was not tested.
- Rules file installation (`src/utils/host-adapters.ts` Claude `rulesPaths: [".claude/CLAUDE.md", ".claude/rules/universal-fast.md"]`) was not live-tested.

## Recommendation for adapter installer wiring

- Treat Claude Code as a plugin package, not a copy of Antigravity root metadata: generate `.claude-plugin/plugin.json` (at minimum valid kebab-case `name`; include `version`, `description`, `author`, README/LICENSE/icon to satisfy stricter validation) and a Claude-shaped `hooks/hooks.json` using `{"hooks":{"SessionStart":[{"matcher":"startup","hooks":[{"type":"command","command":"...","timeout":5}]}]}}`. Do not overwrite Antigravity's root `plugin.json`/`hooks.json`; emit host-specific Claude files or a Claude package directory.
- For Claude plugin MCP config, use `.mcp.json` at the packaged plugin root with `{"mcpServers":{"fast":{"type":"stdio","command":"node","args":["${CLAUDE_PLUGIN_ROOT}/dist/mcp-server.mjs"],"env":{...}}}}` (docs-supported plugin variable), or for user/local scope write `mcpServers.fast` in the confirmed `.claude.json` project entry / invoke `claude mcp add --scope ...`. Do not copy Antigravity `tools`/`eager` metadata; if eager loading is required, test Claude `alwaysLoad`/`_meta` before relying on it.
- Hook command should run the shared `dist/session-start.mjs` with `UNIVERSAL_FAST_HOST=claude-code`, emit only the `hookSpecificOutput` JSON on stdout, send diagnostics to stderr, and fail open with exit 0 (`{}` on failure). Verify via `claude plugin validate <package-dir>` and isolated `claude -p --plugin-dir ...` plus `claude mcp get/list`; use isolated `HOME` and `CLAUDE_CONFIG_DIR` in tests, as this probe did.
- Keep installer logic idempotent and scoped to `claude-code` adapter output; preserve existing user MCP entries and never modify the user's real `~/.claude` during probes. Gate release claims on a packaged-plugin live run, since the current repository does not yet pass Claude plugin validation and only an isolated fixture was end-to-end verified.
