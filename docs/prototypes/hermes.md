# Hermes Agent v1.0.4 isolated prototype evidence

Date: 2026-12-18. Evidence-only probe; no repository source, tests, user `~/.hermes/config.yaml`, or real host files were modified. Temp artifacts live under `/tmp/hermes-probe-home-002` and `/tmp/hermes-probe-*`.

## Result: ISSUES — live pass with one verification gap

Confirmed live isolated CLI behavior for configuration location, MCP stdio discovery, shell hooks, and session hooks. Direct model invocation of the discovered MCP tool through the live chat loop was not completed because Hermes exposed it behind its deferred `tool_search`/`tool_call` bridge and the probe issued a malformed `tool_call` payload. MCP CLI connection/discovery is confirmed; end-to-end MCP tool execution in a live turn remains unverified.

## Baseline and fresh-home blocker

- Binary: `/home/hyper/.local/bin/hermes`
- Real-HOME version check succeeded before isolated probes, but real HOME/config was not used for mutations.
- Fresh isolated home command:
  ```bash
  mkdir -p /tmp/hermes-probe-empty-003
  env HOME=/tmp/hermes-probe-empty-003 \
      HERMES_HOME=/tmp/hermes-probe-empty-003/.hermes \
      /home/hyper/.local/bin/hermes --version
  ```
  Exit: `1`. Stderr exact:
  ```
  hermes: no dependency environment is committed for this install; run `hermes pm repair`
  ```
  No files were created in that fresh home. This confirms the earlier isolated-HOME dependency blocker and does not alter real host state.
- Existing temp workspace `/tmp/hermes-probe-home-002` had already been prepared by a prior safe probe and has a working isolated dependency environment. Subsequent probes used:
  ```bash
  env HOME=/tmp/hermes-probe-home-002 \
      HERMES_HOME=/tmp/hermes-probe-home-002/.hermes \
      /home/hyper/.local/bin/hermes ...
  ```

## YAML MCP configuration

Confirmed location and shape: `/tmp/hermes-probe-home-002/.hermes/config.yaml` (user-home equivalent `~/.hermes/config.yaml`), top-level `mcp_servers.<name>`. Added:

```yaml
mcp_servers:
  probe:
    command: python3
    args:
      - /tmp/hermes-fake-mcp.py
    enabled: true
    timeout: 15
```

Validation commands and outputs:

1. `hermes mcp list`
   - Exit: `0`.
   - Output showed `probe` with `stdio` transport (rendered command `python3 /tmp/hermes-fake-...`), tools `all`, status `✓ enabled`.

2. `hermes mcp get probe --json`
   - Exit: `0`.
   - JSON:
     ```json
     {
       "name": "probe",
       "transport": "stdio",
       "enabled": true,
       "url": null,
       "command": "python3",
       "args": ["/tmp/hermes-fake-mcp.py"],
       "tools": null
     }
     ```

3. `hermes mcp test probe`
   - Exit: `0`.
   - Output: `Transport: stdio → python3`, `Auth: none`, `✓ Connected (4580ms)`, `✓ Tools discovered: 1`, listed `echo_probe`.

4. `hermes mcp add probeadd --command python3 --args /tmp/hermes-fake-mcp.py --env PROBE_ENV=bar`
   - Exit: `0`; tool discovery found 1 tool, then local prompt cancelled without changing config. Confirms CLI syntax; the checked-in isolated config remains the manually inserted `mcp_servers.probe` above.

The fake server `/tmp/hermes-fake-mcp.py` was a Python newline-delimited JSON-RPC stdio server implementing `initialize`, `tools/list`, `tools/call`, `resources/list`, and `prompts/list`; Hermes successfully initialized/list-discovered it. Supported YAML keys from bundled docs include stdio `command/args/env` and HTTP `url/headers`, plus `enabled`, `timeout`, `connect_timeout`, `lazy`, `trust`, `tools.include/exclude`, and auth settings. Only the stdio shape above was live-tested.

## Shell-hook contract

Confirmed config location and accepted schema in isolated `/tmp/hermes-probe-home-002/.hermes/config.yaml`:

```yaml
hooks:
  pre_llm_call:
    - command: /tmp/hermes-probe-hooks/hook.py
      timeout: 10
  pre_tool_call:
    - command: /tmp/hermes-probe-hooks/hook2.py
      timeout: 10
  on_session_start:
    - command: /tmp/hermes-probe-hooks/hook.py
      timeout: 10
  on_session_end:
    - command: /tmp/hermes-probe-hooks/hook.py
      timeout: 10
```

Observed CLI checks:

- `hermes hooks list` — exit `0`; displayed configured hooks and allowlist status.
- `hermes hooks test pre_llm_call` — exit `0`; fired hook, exit=0, parsed `{"context": "PROBE_CONTEXT_INJECTED"}`. Stdin JSON contained `hook_event_name`, `session_id`, `tool_name: null`, `tool_input: null`, `cwd`, `profile: default`, and `extra` fields.
- `hermes hooks test pre_tool_call --for-tool terminal` — exit `0`; hook emitted `{"action":"block","message":"PROBE_BLOCKED"}`, parsed wire shape matched.
- `hermes hooks doctor` — exit `0`; all four configured hooks reported executable, allowlisted, unchanged since approval, and valid.

Live session-hook run command:

```bash
env HOME=/tmp/hermes-probe-home-002 \
    HERMES_HOME=/tmp/hermes-probe-home-002/.hermes \
    PROBE_LOG=/tmp/hermes-probe-hooks/hook.log \
    /home/hyper/.local/bin/hermes chat -q 'session start probe' --oneshot \
      --provider custom --base-url http://127.0.0.1:18765/v1 \
      --api-key probe-key -m probe-model --yolo --accept-hooks \
      --max-turns 2 --format text
```

Exit: `0`. Observed event sequence in hook log:

1. `on_session_start` — top-level hook JSON with `session_id`, `tool_name: null`, `tool_input: null`, `profile`, and `extra` keys `kanban_task_id`, `model`, `platform`, `telemetry_schema_version`.
2. `pre_llm_call` — top-level fields plus `extra` containing `conversation_history`, `is_first_turn`, `model`, `platform`, `task_id`, `turn_id`, `user_message`, and other session metadata. Its returned `context` was appended to the user message sent upstream (`session start probe\n\nPROBE_CONTEXT_INJECTED`).
3. `on_session_end` — top-level fields plus `extra` keys including `completed`, `failed`, `interrupted`, `task_id`, `turn_id`, `turn_exit_reason`.

Allowlist was created at `/tmp/hermes-probe-home-002/.hermes/shell-hooks-allowlist.json` with `approvals` entries containing `event`, `command`, `approved_at`, and `script_mtime_at_approval`; exact event/command pairs were recorded for `pre_llm_call`, `pre_tool_call`, `on_session_start`, and `on_session_end`. Non-interactive run used `--accept-hooks`; no real-host allowlist was touched.

Source corroboration in local Hermes checkout: `/home/hyper/.hermes/hermes-agent/agent/shell_hooks.py` defines `DEFAULT_TIMEOUT_SECONDS = 60`, `MAX_TIMEOUT_SECONDS = 300`, `ALLOWLIST_FILENAME = "shell-hooks-allowlist.json"`, `_BLOCKING_EVENTS = frozenset({"pre_tool_call"})`, and payload serialization/evaluation. Hook CLI test implementation is in `/home/hyper/.hermes/hermes-agent/hermes_cli/hooks.py`. Plugin prompt-section API signature is in `/home/hyper/.hermes/hermes-agent/hermes_cli/plugins_context.py:871` with `register_system_prompt_section(id, content, *, position="after_memory", max_chars=...)`; live plugin section persistence was not tested.

## MCP tool invocation gap

During live chat against a local fake OpenAI-compatible HTTP endpoint, Hermes discovered the MCP server (`tools.mcp.client` log recorded `MCP server 'probe' (stdio): registered 1 tool(s): mcp__probe__echo_probe`), but the chat model request exposed built-in tools plus the deferred bridge `tool_search`, `tool_describe`, and `tool_call` rather than `mcp__probe__echo_probe` directly. A probe response attempting `tool_call` produced:

```text
✗ Unnamed call [tool_call requires 'calls' (an array of {name...]
```

and upstream received `tool_call requires 'calls' (an array of {name, arguments})`. This is a probe payload error, not proof of an MCP failure. End-to-end live MCP tool execution and response delivery through `tool_call` therefore remain unverified.

## Unverified / blocked

- Fresh isolated `HERMES_HOME` launch before dependency preparation is blocked by `hermes: no dependency environment is committed for this install; run \`hermes pm repair\`` (exit 1).
- Live plugin installation, `register_tool`, `register_hook`, and `register_system_prompt_section` behavior were read from source/docs but not exercised against a loaded test plugin; `plugins doctor` on the probe directory reported zero registrations/no valid manifest.
- HTTP/SSE MCP transport, MCP auth, environment interpolation, lazy connection, timeout/failure behavior, and deferred MCP tool execution were not live-tested.
- Hook failure modes (timeout, non-JSON stdout, nonzero exit, exit 2, fail-closed) were not exhaustively probed; standard success, context injection, block response parsing, allowlisting, and session lifecycle firing were observed.
- Session-start context from a plugin prompt section was not live-validated; shell-hook `pre_llm_call` context injection was live-validated.

## Recommendation for adapter installer wiring

Use Hermes's native isolated/declarative surfaces, with explicit preflight and no destructive real-HOME actions:

1. Detect `hermes` version and run `hermes mcp list`/`hermes config path` in a temp or user-approved `HERMES_HOME`; treat the fresh-environment bootstrap failure as a preflight failure and report the exact `pm repair` requirement rather than silently mutating user installs.
2. Install the universal-fast MCP entry as `mcp_servers.<name>` in `~/.hermes/config.yaml` using stdio `command` + `args` (and `env` only when required), preserving existing YAML keys and verifying with `hermes mcp get <name> --json` and `hermes mcp test <name>`.
3. If shell-hook integration is required, write `hooks.<event>` entries with absolute executable hook paths and `timeout`, then require either user consent, `--accept-hooks`, `HERMES_ACCEPT_HOOKS=1`, or explicit `hooks_auto_accept: true` according to deployment policy; verify via `hermes hooks list` and `hermes hooks doctor`.
4. Prefer skill/rule injection or plugin prompt sections only after a loaded-plugin contract test is available; do not claim live plugin/session-prompt support from the currently source-only evidence.
5. Keep installer rollback non-destructive and scoped: back up changed config files, validate with isolated temp-HOME probes, and never run uninstall/remove against the user's real HOME.
