# Host Adapter Architecture

## Purpose

`src/utils/host-adapters.ts` is the single source of per-host install and session-start metadata for the shared plugin core. It is pure data plus pure functions: no `fs`, no `process`, no network, no runtime dependencies.

## Descriptor API

`HostId` is `"antigravity" | "claude-code" | "pi" | "codex" | "opencode" | "oh-my-pi" | "hermes"`.

Each `HostAdapter` in `HOST_ADAPTERS: Record<HostId, HostAdapter>` declares:

- identity and tier: `id`, `displayName`, `tier` (`complete`, `mcp+rules`, `mcp-only`, `rules-only`)
- MCP target: `mcpConfigPaths` relative to host home/install base, `mcpFormat` (`json`, `toml`, `yaml`), `mcpRootKey`
- rules target: `rulesPaths` relative to host base, `rulesBlockMarkers` (`<!-- universal-fast:start -->`, `<!-- universal-fast:end -->`)
- session-start wiring: `hooks.configPath`, `hooks.event`, `hooks.mechanism`, `hooks.stdout`, `hooks.notes`

`resolveHostId(raw)` normalizes user/env input (`claude` -> `claude-code`, `omp` -> `oh-my-pi`) and falls back to `antigravity` for undefined or unknown values.

`renderSessionStart(host, { text })` renders the stdout contract:

| Host | Stdout |
| --- | --- |
| antigravity | `{"injectSteps":[{"systemMessage":{"systemMessage":"<text>"}}]}` |
| claude-code, codex | `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"<text>"}}` |
| pi, oh-my-pi, opencode | `{"unsupported":true,"reason":"<one line>","text":"<text>"}` |
| hermes | `{"context":"<text>"}` |

## Why data-driven

All seven hosts share one plugin core but differ in config format, path, MCP root key, rules location and hook stdout. Keeping those differences as descriptors makes installation a table lookup, keeps `session-start.ts` host-agnostic, and lets tests verify every contract without touching the filesystem.

## Installer consumption (`--host <id>`)

Implemented in `scripts/install.mjs` (bundled registry loaded from `dist/host-adapters.mjs`):

- `parseArgs` stores the raw `--host` value; `validateCommandOptions` validates strictly per command (no `resolveHostId` fallback for explicit CLI input). `swarm-brief` rejects `--host`; `mcp-config` accepts legacy values plus adapter IDs/aliases.
- `install`, `update`, `config`, `status`, `doctor`, and `uninstall` accept adapter IDs/aliases (`antigravity`, `claude-code`/`claude`, `pi`, `codex`, `opencode`, `oh-my-pi`/`omp`, `hermes`). Antigravity remains the default and preserves the legacy plugin layout.
- Non-Antigravity installs copy the shared core payload to the target, then transactionally merge host config:
  - JSON hosts: Claude Code (`mcpServers` at `.mcp.json`), pi (`mcpServers` at `.pi/agent/mcp.json`), oh-my-pi (`mcpServers` at `.omp/agent/mcp.json`), opencode (`mcp.servers` at `.config/opencode/opencode.json`).
  - Codex: managed `[mcp_servers.universal-fast]` TOML table in `.codex/config.toml`.
  - Hermes: managed `mcp_servers.universal-fast` block and `hooks.pre_llm_call` shell hook in `.hermes/config.yaml`, plus `~/.hermes/hooks/universal-fast-session-start.{sh,cmd}`.
- Rules are merged as marked blocks in the primary path and any already-marked secondary path (`rulesBlockMarkers`); existing user content is preserved. Malformed/conflicting configs are rejected before host writes where possible; a transaction restores modified host files on failures.
- Claude Code writes `.claude-plugin/plugin.json` and plugin `hooks/hooks.json` (`hookSpecificOutput`); Codex writes `.codex/hooks.json` (`hookSpecificOutput`); Hermes writes the shell hook (`context`). pi/omp/opencode write no fake SessionStart hook (MCP config + rules only), matching `hooks.stdout: "unsupported"`.
- `doctor`/`status --host <id>` report host integration fields without dropping Antigravity fields and always mark runtime/validator support `unverified` with per-host caveats. `UNIVERSAL_FAST_HOST` surface/version override parsing in `src/utils/host-compat.ts` is untouched; `src/session-start.ts` selects the renderer from the adapter registry.

## Per-host session-start table

| Host | Mechanism | Event | Stdout contract |
| --- | --- | --- | --- |
| antigravity | plugin-hook | SessionStart | injectSteps |
| claude-code | plugin-hook | SessionStart | hookSpecificOutput |
| pi | plugin-extension | session_start | unsupported (extension delivers) |
| codex | plugin-hook | SessionStart | hookSpecificOutput |
| opencode | session-context-hook | none (`ctx.session.hook("context")`) | unsupported |
| oh-my-pi | plugin-extension | session_start | unsupported (extension delivers) |
| hermes | shell-hook | none (`hooks:` block) | context |

`UNIVERSAL_FAST_HOST` note: existing surface/version values such as `cli@1.5.14` are still handled by `host-compat`; `resolveHostId` ignores them and defaults to `antigravity`.

## Test plan

`test/host-adapters.test.ts` covers alias resolution and default, required descriptor fields on every host, exact renderer shape per host, and byte-for-byte parity of the antigravity renderer with the legacy session-start response.

## Later installer-wiring touch list

- `src/utils/host-adapters.ts` (new descriptor source of truth)
- `scripts/install.mjs`: `parseArgs` (1084), `validateCommandOptions` (1491), `renderSessionStartHookCommand` (702), `copyRuntimeFiles` (2911), `applyNodeCommandToCopiedHooks` (3209), `applyRulesProfileToCopiedPluginDir` (3240), `runDoctor` (4701), `runInstall` (5643), `runConfig` (5890), `runUpdate` (6169), `renderMcpConfigSnippet` (6692), `runMcpConfig` (6970), `main` (7013)
- `src/session-start.ts`: consumes `resolveHostId` and `renderSessionStart`
