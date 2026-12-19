<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-dark.svg" />
  <img src="assets/logo.svg" alt="universal-fast logo" width="80" />
</picture>

# universal-fast

**面向多种编码代理的宿主无关 MCP 工具集，降低延迟、token 配额消耗和工具调用开销。**

[![Version](https://img.shields.io/github/v/tag/emmekchair/universal-fast?label=version&sort=semver&style=flat-square&color=38BDF8&labelColor=0F172A)](CHANGELOG.md)
[![GitHub Stars](https://img.shields.io/github/stars/emmekchair/universal-fast?style=flat-square&color=FACC15&labelColor=0F172A)](https://github.com/emmekchair/universal-fast/stargazers)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-22C55E?style=flat-square&logo=node.js&logoColor=white&labelColor=0F172A)](#开发)
[![Runtime Dependencies: 0](https://img.shields.io/badge/runtime%20deps-0-38BDF8?style=flat-square&labelColor=0F172A)](#开发)
[![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-64748B?style=flat-square&labelColor=0F172A)](#安装)
[![MIT License](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square&labelColor=0F172A)](LICENSE)

</div>

[English](README.md) · 简体中文 · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md)

## 让代理实际使用它（`CLAUDE.md` / `AGENTS.md`）

将下面的内容复制到项目级或用户级的 `CLAUDE.md` 或 `AGENTS.md`，然后开启新的代理会话以加载这些指令。同一段内容适用于所有宿主；如果客户端给工具名加了前缀，请使用客户端实际暴露的名称。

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

## 功能说明

同一套核心插件，可安装到多个编码代理。提供五个本地 stdio MCP 工具：

- `batch_search` — 一次调用执行最多 20 条文本、正则、符号、关联、glob、模糊或只读 git 查询。
- `apply_edits` — 原子的多 hunk、多文件编辑，支持 dry run 与内联 verify 命令。
- `read_slices` — 一次调用获取符号大纲和目标行范围。
- `quick_outline` — 最多 40 个文件的扁平多语言符号大纲。
- `run_checks` — 并发执行构建、lint、测试和诊断命令，并折叠输出。

## 支持的宿主

等级来自 [docs/HOST_CAPABILITY_MATRIX.md](docs/HOST_CAPABILITY_MATRIX.md)。所有已调研宿主的等级均为 **complete**，注意事项如下。

| 宿主 | 集成机制 | 等级 |
| --- | --- | --- |
| Antigravity（基线 v0.4.0） | `mcp_config.json`（`mcpServers.fast`）、`hooks.json` SessionStart、`rules/AGENTS.md`；校验 `agy plugin validate --strict .` | complete（参考基线） |
| Claude Code 2.1.348 | `.claude-plugin/plugin.json`、共享 `mcpServers`、`hooks/hooks.json` SessionStart `additionalContext`、`CLAUDE.md`/`.claude/rules/*.md`；校验 `claude plugin validate <dir> [--strict] [--json]` | complete（hook 触发已验证；模型是否消费注入上下文未验证） |
| pi 1.10.0 | `package.json.pi.extensions`、`~/.pi/agent/mcp.json`/`.pi/mcp.json`、扩展事件 `session_start`/`before_agent_start`/`context`、`AGENTS.md`/`SYSTEM.md`；无独立校验器 | complete（文档/schema 已验证；扩展运行时与 OAuth 未验证） |
| OpenAI Codex CLI 0.178.0 | `~/.codex/config.toml` `[mcp_servers.<name>]`、`$CODEX_HOME/hooks.json`、根 `plugin.json`、`AGENTS.md`；`codex doctor`，无专用插件校验器 | complete（文档 + 探测；`model_instructions_file` 未验证） |
| opencode 2.5.1 | `opencode.json(c)` `mcp.servers.<name>`、`.opencode/plugins/` TS 插件与 `ctx.session.hook("context")`、`AGENTS.md`；无专用校验器 | complete（按请求触发 context hook；无 session-start hook；无校验器） |
| oh-my-pi（`omp`）19.7.0 | `.omp/mcp.json`/`~/.omp/agent/mcp.json`、`package.json.omp.extensions`、`AGENTS.md`/`RULES.md`；`omp plugin doctor --json`；`omp acp` 除非配置 `mcp.acpServers`，否则忽略磁盘上的 MCP 服务器 | complete（文档已验证；无隔离运行时探测） |
| Hermes Agent 1.0.4 | `~/.hermes/config.yaml` `mcp_servers.<name>`、`~/.hermes/plugins/<name>/plugin.yaml` + `__init__.py`、`register_system_prompt_section`、上下文文件 `.hermes.md`/`AGENTS.md`/`CLAUDE.md`；校验 `hermes plugins validate <dir>` 与 `hermes plugins doctor` | complete（源码已验证；实时运行时探测受阻） |

其他限制：Antigravity `/swarm` worker 不会收到插件的 MCP、规则或 SessionStart；opencode 与 oh-my-pi 没有经过验证的 SessionStart stdout JSON 契约，上下文注入由扩展驱动。

## 安装

当前默认安装目标是 Antigravity：

```bash
git clone https://github.com/emmekchair/universal-fast.git
cd universal-fast
bun scripts/install.mjs install
# 或
curl -fsSL https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.sh | sh
```

Windows PowerShell：`irm https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.ps1 | iex`

默认安装到 `~/.gemini/config/plugins/universal-fast`。可向 `install`、`update`、`config`、`status`、`doctor`、`uninstall` 或 `mcp-config` 传入 `--host <id>`（`antigravity`、`claude-code`/`claude`、`pi`、`codex`、`opencode`、`oh-my-pi`/`omp`、`hermes`）。按宿主安装会合并原生 MCP 配置与带标记的规则块；Claude Code/Codex 使用 SessionStart 钩子，Hermes 使用 shell 钩子，pi/opencode/oh-my-pi 使用扩展钩子。运行 `doctor --host <id>` 查看各宿主限制。`mcp-config --host` 仍接受旧值 `mcp-only | json | generic | antigravity`。

## 配置

已验证的环境变量（见 `src/` 与 `scripts/install.mjs`）：

- 工具范围：`UNIVERSAL_FAST_PROFILE`（full|readonly|minimal）、`UNIVERSAL_FAST_TOOLS`、`UNIVERSAL_FAST_TOOL_LOADING`（eager|lazy）、`UNIVERSAL_FAST_ALWAYS_LOAD`、`UNIVERSAL_FAST_SCHEMA_COMPAT`（standard|minimal）、`UNIVERSAL_FAST_RULES_PROFILE`（default|compact）、`UNIVERSAL_FAST_SWARM_RULES`（off|on）。
- 搜索与编辑：`UNIVERSAL_FAST_SEARCH_ENGINE`（auto|rg|node）、`UNIVERSAL_FAST_RG_PATH`、`UNIVERSAL_FAST_DISABLE_BUNDLED_RG=1`、`UNIVERSAL_FAST_NODE_PATH`（auto|node|绝对路径）、`UNIVERSAL_FAST_EDITS_FORMAT`（auto|array|string）、`UNIVERSAL_FAST_ALLOW_OUTSIDE_CWD=1`、`UNIVERSAL_FAST_SPILL`（0/off 禁用）。
- 更新与运行时：`UNIVERSAL_FAST_AUTO_UPDATE`（notify|auto|off）、`UNIVERSAL_FAST_UPDATE_INTERVAL_HOURS`、`UNIVERSAL_FAST_UPDATE_CHANNEL`（release|main）、`UNIVERSAL_FAST_REPO`、`UNIVERSAL_FAST_REQUIRE_CHECKSUMS=1`、`UNIVERSAL_FAST_CACHE_DIR`、`UNIVERSAL_FAST_HOST`、`UNIVERSAL_FAST_IDE_ROOT`。

## CLI 与基准测试

来自 `package.json` scripts 的命令：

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

## 开发

需要 Node.js >= 20（测试运行器需要 20.6 以上）与 Bun。Windows 开发还需要 PowerShell 5.1+ 来运行安装器测试。

```bash
bun check              # 类型检查（package script：tsc --noEmit）
bun run build
bun run test
```

## 许可证

[MIT](LICENSE)

## 致谢

- 原始项目：[`agy-fast`](https://github.com/INK-Q/agy-fast)，作者 [INK-Q](https://github.com/INK-Q)。
- 维护者：[emmekchair](https://github.com/emmekchair)。
- 收录本项目的社区列表：[awesome-harness-engineering](https://github.com/ai-boost/awesome-harness-engineering)、[awesome-mcp-servers](https://github.com/TensorBlock/awesome-mcp-servers)、[awesome-ai-plugins](https://github.com/hashgraph-online/awesome-ai-plugins)、[awesome-antigravity-plugins](https://github.com/biTQ-m/awesome-antigravity-plugins)、[awesome-antigravity](https://github.com/MichaelZelbel/awesome-antigravity)、[awesome-antigravity-tools](https://github.com/wllzhang/awesome-antigravity-tools)。
