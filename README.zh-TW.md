<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-dark.svg" />
  <img src="assets/logo.svg" alt="universal-fast logo" width="80" />
</picture>

# universal-fast

**面向多種程式代理的宿主無關 MCP 工具集，降低延遲、token 配額消耗與工具呼叫開銷。**

[![Version](https://img.shields.io/github/v/tag/emmekchair/universal-fast?label=version&sort=semver&style=flat-square&color=38BDF8&labelColor=0F172A)](CHANGELOG.md)
[![GitHub Stars](https://img.shields.io/github/stars/emmekchair/universal-fast?style=flat-square&color=FACC15&labelColor=0F172A)](https://github.com/emmekchair/universal-fast/stargazers)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-22C55E?style=flat-square&logo=node.js&logoColor=white&labelColor=0F172A)](#開發)
[![Runtime Dependencies: 0](https://img.shields.io/badge/runtime%20deps-0-38BDF8?style=flat-square&labelColor=0F172A)](#開發)
[![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-64748B?style=flat-square&labelColor=0F172A)](#安裝)
[![MIT License](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square&labelColor=0F172A)](LICENSE)

</div>

[English](README.md) · [简体中文](README.zh-CN.md) · 繁體中文 · [日本語](README.ja.md)

## 讓代理實際使用它（`CLAUDE.md` / `AGENTS.md`）

將下列內容複製到專案層級或使用者層級的 `CLAUDE.md` 或 `AGENTS.md`，然後開啟新的代理工作階段以載入這些指令。同一段內容適用於所有宿主；如果用戶端為工具名稱加了前綴，請使用用戶端實際公開的名稱。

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

## 功能說明

同一套核心插件，可安裝到多個程式代理。提供五個本機 stdio MCP 工具：

- `batch_search` — 一次呼叫執行最多 20 條文字、正規表示式、符號、關聯、glob、模糊或唯讀 git 查詢。
- `apply_edits` — 原子的多 hunk、多檔案編輯，支援 dry run 與內嵌 verify 指令。
- `read_slices` — 一次呼叫取得符號大綱與目標行範圍。
- `quick_outline` — 最多 40 個檔案的扁平多語言符號大綱。
- `run_checks` — 並行執行建置、lint、測試與診斷指令，並摺疊輸出。

## 支援的宿主

等級來自 [docs/HOST_CAPABILITY_MATRIX.md](docs/HOST_CAPABILITY_MATRIX.md)。所有已調研宿主的等級皆為 **complete**，注意事項如下。

| 宿主 | 整合機制 | 等級 |
| --- | --- | --- |
| Antigravity（基準 v0.4.0） | `mcp_config.json`（`mcpServers.fast`）、`hooks.json` SessionStart、`rules/AGENTS.md`；驗證 `agy plugin validate --strict .` | complete（參考基準） |
| Claude Code 2.1.348 | `.claude-plugin/plugin.json`、共用 `mcpServers`、`hooks/hooks.json` SessionStart `additionalContext`、`CLAUDE.md`/`.claude/rules/*.md`；驗證 `claude plugin validate <dir> [--strict] [--json]` | complete（hook 觸發已驗證；模型是否消費注入內容未驗證） |
| pi 1.10.0 | `package.json.pi.extensions`、`~/.pi/agent/mcp.json`/`.pi/mcp.json`、擴充事件 `session_start`/`before_agent_start`/`context`、`AGENTS.md`/`SYSTEM.md`；無獨立驗證器 | complete（文件/schema 已驗證；擴充執行時與 OAuth 未驗證） |
| OpenAI Codex CLI 0.178.0 | `~/.codex/config.toml` `[mcp_servers.<name>]`、`$CODEX_HOME/hooks.json`、根目錄 `plugin.json`、`AGENTS.md`；`codex doctor`，無專用外掛驗證器 | complete（文件 + 探測；`model_instructions_file` 未驗證） |
| opencode 2.5.1 | `opencode.json(c)` `mcp.servers.<name>`、`.opencode/plugins/` TS 外掛與 `ctx.session.hook("context")`、`AGENTS.md`；無專用驗證器 | complete（依請求觸發 context hook；無 session-start hook；無驗證器） |
| oh-my-pi（`omp`）19.7.0 | `.omp/mcp.json`/`~/.omp/agent/mcp.json`、`package.json.omp.extensions`、`AGENTS.md`/`RULES.md`；`omp plugin doctor --json`；`omp acp` 除非設定 `mcp.acpServers`，否則忽略磁碟上的 MCP 伺服器 | complete（文件已驗證；無隔離執行時探測） |
| Hermes Agent 1.0.4 | `~/.hermes/config.yaml` `mcp_servers.<name>`、`~/.hermes/plugins/<name>/plugin.yaml` + `__init__.py`、`register_system_prompt_section`、內容檔 `.hermes.md`/`AGENTS.md`/`CLAUDE.md`；驗證 `hermes plugins validate <dir>` 與 `hermes plugins doctor` | complete（原始碼已驗證；即時執行時探測受阻） |

其他限制：Antigravity `/swarm` worker 不會收到外掛的 MCP、規則或 SessionStart；opencode 與 oh-my-pi 沒有經過驗證的 SessionStart stdout JSON 契約，內容注入由擴充驅動。

## 安裝

目前預設安裝目標為 Antigravity：

```bash
git clone https://github.com/emmekchair/universal-fast.git
cd universal-fast
bun scripts/install.mjs install
# 或
curl -fsSL https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.sh | sh
```

Windows PowerShell：`irm https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.ps1 | iex`

預設安裝到 `~/.gemini/config/plugins/universal-fast`。可向 `install`、`update`、`config`、`status`、`doctor`、`uninstall` 或 `mcp-config` 傳入 `--host <id>`（`antigravity`、`claude-code`/`claude`、`pi`、`codex`、`opencode`、`oh-my-pi`/`omp`、`hermes`）。依宿主安裝會合併原生 MCP 設定與帶標記的規則區塊；Claude Code/Codex 使用 SessionStart 鉤子，Hermes 使用 shell 鉤子，pi/opencode/oh-my-pi 使用擴充鉤子。執行 `doctor --host <id>` 查看各宿主限制。`mcp-config --host` 仍接受舊值 `mcp-only | json | generic | antigravity`。

## 設定

已驗證的環境變數（見 `src/` 與 `scripts/install.mjs`）：

- 工具範圍：`UNIVERSAL_FAST_PROFILE`（full|readonly|minimal）、`UNIVERSAL_FAST_TOOLS`、`UNIVERSAL_FAST_TOOL_LOADING`（eager|lazy）、`UNIVERSAL_FAST_ALWAYS_LOAD`、`UNIVERSAL_FAST_SCHEMA_COMPAT`（standard|minimal）、`UNIVERSAL_FAST_RULES_PROFILE`（default|compact）、`UNIVERSAL_FAST_SWARM_RULES`（off|on）。
- 搜尋與編輯：`UNIVERSAL_FAST_SEARCH_ENGINE`（auto|rg|node）、`UNIVERSAL_FAST_RG_PATH`、`UNIVERSAL_FAST_DISABLE_BUNDLED_RG=1`、`UNIVERSAL_FAST_NODE_PATH`（auto|node|絕對路徑）、`UNIVERSAL_FAST_EDITS_FORMAT`（auto|array|string）、`UNIVERSAL_FAST_ALLOW_OUTSIDE_CWD=1`、`UNIVERSAL_FAST_SPILL`（0/off 停用）。
- 更新與執行時：`UNIVERSAL_FAST_AUTO_UPDATE`（notify|auto|off）、`UNIVERSAL_FAST_UPDATE_INTERVAL_HOURS`、`UNIVERSAL_FAST_UPDATE_CHANNEL`（release|main）、`UNIVERSAL_FAST_REPO`、`UNIVERSAL_FAST_REQUIRE_CHECKSUMS=1`、`UNIVERSAL_FAST_CACHE_DIR`、`UNIVERSAL_FAST_HOST`、`UNIVERSAL_FAST_IDE_ROOT`。

## CLI 與基準測試

來自 `package.json` scripts 的指令：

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

## 開發

需要 Node.js >= 20（測試執行器需要 20.6 以上）與 Bun。Windows 開發還需要 PowerShell 5.1+ 來執行安裝器測試。

```bash
bun check              # 型別檢查（package script：tsc --noEmit）
bun run build
bun run test
```

## 授權

[MIT](LICENSE)

## 致謝

- 原始專案：[`agy-fast`](https://github.com/INK-Q/agy-fast)，作者 [INK-Q](https://github.com/INK-Q)。
- 維護者：[emmekchair](https://github.com/emmekchair)。
- 收錄本專案的社群清單：[awesome-harness-engineering](https://github.com/ai-boost/awesome-harness-engineering)、[awesome-mcp-servers](https://github.com/TensorBlock/awesome-mcp-servers)、[awesome-ai-plugins](https://github.com/hashgraph-online/awesome-ai-plugins)、[awesome-antigravity-plugins](https://github.com/biTQ-m/awesome-antigravity-plugins)、[awesome-antigravity](https://github.com/MichaelZelbel/awesome-antigravity)、[awesome-antigravity-tools](https://github.com/wllzhang/awesome-antigravity-tools)。
