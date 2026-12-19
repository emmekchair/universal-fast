<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-dark.svg" />
  <img src="assets/logo.svg" alt="universal-fast logo" width="80" />
</picture>

# universal-fast

**Host-agnostic MCP toolkit that cuts agent latency, token quota use, and tool-call overhead.**

[![Version](https://img.shields.io/github/v/tag/emmekchair/universal-fast?label=version&sort=semver&style=flat-square&color=38BDF8&labelColor=0F172A)](CHANGELOG.md)
[![GitHub Stars](https://img.shields.io/github/stars/emmekchair/universal-fast?style=flat-square&color=FACC15&labelColor=0F172A)](https://github.com/emmekchair/universal-fast/stargazers)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-22C55E?style=flat-square&logo=node.js&logoColor=white&labelColor=0F172A)](#development)
[![Runtime Dependencies: 0](https://img.shields.io/badge/runtime%20deps-0-38BDF8?style=flat-square&labelColor=0F172A)](#development)
[![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-64748B?style=flat-square&labelColor=0F172A)](#install)
[![MIT License](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square&labelColor=0F172A)](LICENSE)

</div>

English · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md)

## Make your agent actually use it (`CLAUDE.md` / `AGENTS.md`)

Copy this block into your project or user-level `CLAUDE.md` or `AGENTS.md`, then start a fresh agent session so the instructions are loaded. The same block works across hosts; if your client exposes tool names with a prefix, use the exposed names.

```markdown
## universal-fast MCP: default repository workflow

The `universal-fast` MCP server is the preferred toolkit for repository work. At session start, verify that its five tools are exposed (`batch_search`, `quick_outline`, `read_slices`, `apply_edits`, `run_checks`). If they are lazily loaded or prefixed by the client, load/use the exposed names instead of skipping the server. Use universal-fast proactively whenever the triggers below apply—do not wait for the user to ask for it.

- **Search**: use `batch_search` for two or more independent text, regex, symbol, glob, or read-only git queries in one call.
- **Orient**: use `quick_outline` before reading unknown-length or large files (or three or more files); read targeted ranges/symbols with `read_slices` instead of many separate small reads.
- **Edit**: use `apply_edits` for multi-hunk or multi-file changes; use `dryRun: true` for risky edits and include a focused `verify` command when useful.
- **Check**: use `run_checks` for two or more independent build, lint, or test commands; keep checks targeted and use compact output.
- **Discipline**: batch independent operations in the same turn, pass an explicit absolute `cwd` when required, and do not re-read or re-search unchanged files. Native tools remain fine for a single small read or command.
- **Fallback**: in a subagent or script without MCP, use `universal-fast-mcp --cli <search|outline|slice|edit|check> ...` if `universal-fast-mcp` is on `PATH`; otherwise use native tools and state that universal-fast was unavailable.
```

## What it does

Same core plugin, installable into multiple coding agents. It ships five local stdio MCP tools:

- `batch_search` — run up to 20 text, regex, symbol, related, glob, fuzzy, or read-only git queries in one call.
- `apply_edits` — atomic multi-hunk and multi-file edits, optional dry run and inline verify command.
- `read_slices` — symbol outlines plus targeted line ranges in one call.
- `quick_outline` — flat multi-language symbol outlines for up to 40 files.
- `run_checks` — concurrent build, lint, test, and diagnostic commands with folded output.

## Supported hosts

Tiers come from [docs/HOST_CAPABILITY_MATRIX.md](docs/HOST_CAPABILITY_MATRIX.md). All researched hosts are tier **complete** with the caveats noted.

| Host | Integration mechanism | Tier |
| --- | --- | --- |
| Antigravity (baseline, v0.4.0) | `mcp_config.json` (`mcpServers.fast`), `hooks.json` SessionStart, `rules/AGENTS.md`; validator `agy plugin validate --strict .` | complete (reference) |
| Claude Code 2.1.348 | `.claude-plugin/plugin.json`, shared `mcpServers`, `hooks/hooks.json` SessionStart `additionalContext`, `CLAUDE.md`/`.claude/rules/*.md`; validator `claude plugin validate <dir> [--strict] [--json]` | complete (hook fire verified; model consumption of injected context unverified) |
| pi 1.10.0 | `package.json.pi.extensions`, `~/.pi/agent/mcp.json`/`.pi/mcp.json`, extension events `session_start`/`before_agent_start`/`context`, `AGENTS.md`/`SYSTEM.md`; no standalone validator | complete (docs/schema-verified; extension runtime and OAuth unverified) |
| OpenAI Codex CLI 0.178.0 | `~/.codex/config.toml` `[mcp_servers.<name>]`, `$CODEX_HOME/hooks.json`, root `plugin.json`, `AGENTS.md`; `codex doctor`, no dedicated plugin validator | complete (docs + probes; `model_instructions_file` unverified) |
| opencode 2.5.1 | `opencode.json(c)` `mcp.servers.<name>`, `.opencode/plugins/` TS plugin with `ctx.session.hook("context")`, `AGENTS.md`; no dedicated validator | complete (per-request context hook; no session-start hook; no validator) |
| oh-my-pi (`omp`) 19.7.0 | `.omp/mcp.json`/`~/.omp/agent/mcp.json`, `package.json.omp.extensions`, `AGENTS.md`/`RULES.md`; `omp plugin doctor --json`; `omp acp` ignores on-disk MCP servers unless `mcp.acpServers` | complete (docs-verified; no isolated runtime probe) |
| Hermes Agent 1.0.4 | `~/.hermes/config.yaml` `mcp_servers.<name>`, `~/.hermes/plugins/<name>/plugin.yaml` + `__init__.py`, `register_system_prompt_section`, context files `.hermes.md`/`AGENTS.md`/`CLAUDE.md`; validator `hermes plugins validate <dir>` and `hermes plugins doctor` | complete (source-verified; live runtime probe blocked) |

Further limits: Antigravity `/swarm` workers do not receive plugin MCP, rules, or SessionStart; opencode and oh-my-pi have no verified SessionStart stdout JSON contract, so context injection is extension-driven.

## Install

Antigravity is the current default install target:

```bash
git clone https://github.com/emmekchair/universal-fast.git
cd universal-fast
bun scripts/install.mjs install
# or
curl -fsSL https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.sh | sh
```

Windows PowerShell: `irm https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.ps1 | iex`

Installs into `~/.gemini/config/plugins/universal-fast` by default. Pass `--host <id>` (`antigravity`, `claude-code`/`claude`, `pi`, `codex`, `opencode`, `oh-my-pi`/`omp`, or `hermes`) to `install`, `update`, `config`, `status`, `doctor`, `uninstall`, or `mcp-config`. Host installs merge native MCP config, marked rules blocks, and session-start hooks or extensions: Claude Code/Codex use SessionStart hooks, Hermes uses a shell hook, and pi/opencode/oh-my-pi use extension hooks. Run `doctor --host <id>` for per-host caveats. `mcp-config --host` still accepts legacy `mcp-only | json | generic | antigravity` values.

## Configuration

Verified environment variables (see `src/` and `scripts/install.mjs`):

- Tool surface: `UNIVERSAL_FAST_PROFILE` (full|readonly|minimal), `UNIVERSAL_FAST_TOOLS`, `UNIVERSAL_FAST_TOOL_LOADING` (eager|lazy), `UNIVERSAL_FAST_ALWAYS_LOAD`, `UNIVERSAL_FAST_SCHEMA_COMPAT` (standard|minimal), `UNIVERSAL_FAST_RULES_PROFILE` (default|compact), `UNIVERSAL_FAST_SWARM_RULES` (off|on).
- Search and edits: `UNIVERSAL_FAST_SEARCH_ENGINE` (auto|rg|node), `UNIVERSAL_FAST_RG_PATH`, `UNIVERSAL_FAST_DISABLE_BUNDLED_RG=1`, `UNIVERSAL_FAST_NODE_PATH` (auto|node|absolute), `UNIVERSAL_FAST_EDITS_FORMAT` (auto|array|string), `UNIVERSAL_FAST_ALLOW_OUTSIDE_CWD=1`, `UNIVERSAL_FAST_SPILL` (0/off disables).
- Updates and runtime: `UNIVERSAL_FAST_AUTO_UPDATE` (notify|auto|off), `UNIVERSAL_FAST_UPDATE_INTERVAL_HOURS`, `UNIVERSAL_FAST_UPDATE_CHANNEL` (release|main), `UNIVERSAL_FAST_REPO`, `UNIVERSAL_FAST_REQUIRE_CHECKSUMS=1`, `UNIVERSAL_FAST_CACHE_DIR`, `UNIVERSAL_FAST_HOST`, `UNIVERSAL_FAST_IDE_ROOT`.

## CLI and benchmarks

Commands from `package.json` scripts:

```bash
bun run build          # bun scripts/build.mjs
bun run validate       # agy plugin validate --strict .
bun run install:plugin
bun run update:plugin
bun run uninstall:plugin
bun run doctor
bun run benchmark      # bun dist/benchmark.mjs
bun run bench:stress   # bun run build && bun scripts/stress-benchmark.mjs
```

## Development

Requires Node.js >= 20 (>= 20.6 for the test runner) and Bun. Windows development requires PowerShell 5.1+ for installer tests.

```bash
bun check              # type check (package script: tsc --noEmit)
bun run build
bun run test
```

## License

[MIT](LICENSE)

## Credits

- Original project: [`agy-fast`](https://github.com/INK-Q/agy-fast) by [INK-Q](https://github.com/INK-Q).
- Maintainer: [emmekchair](https://github.com/emmekchair).
- Community lists featuring the project: [awesome-harness-engineering](https://github.com/ai-boost/awesome-harness-engineering), [awesome-mcp-servers](https://github.com/TensorBlock/awesome-mcp-servers), [awesome-ai-plugins](https://github.com/hashgraph-online/awesome-ai-plugins), [awesome-antigravity-plugins](https://github.com/biTQ-m/awesome-antigravity-plugins), [awesome-antigravity](https://github.com/MichaelZelbel/awesome-antigravity), [awesome-antigravity-tools](https://github.com/wllzhang/awesome-antigravity-tools).
