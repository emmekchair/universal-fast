<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-light.svg" />
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-dark.svg" />
  <img src="assets/logo.svg" alt="universal-fast logo" width="80" />
</picture>

# universal-fast

**複数のコーディングエージェントで使えるホスト非依存の MCP ツールキット。レイテンシ、トークン配額、ツール呼び出しのオーバーヘッドを削減します。**

[![Version](https://img.shields.io/github/v/tag/emmekchair/universal-fast?label=version&sort=semver&style=flat-square&color=38BDF8&labelColor=0F172A)](CHANGELOG.md)
[![GitHub Stars](https://img.shields.io/github/stars/emmekchair/universal-fast?style=flat-square&color=FACC15&labelColor=0F172A)](https://github.com/emmekchair/universal-fast/stargazers)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-22C55E?style=flat-square&logo=node.js&logoColor=white&labelColor=0F172A)](#開発)
[![Runtime Dependencies: 0](https://img.shields.io/badge/runtime%20deps-0-38BDF8?style=flat-square&labelColor=0F172A)](#開発)
[![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-64748B?style=flat-square&labelColor=0F172A)](#インストール)
[![MIT License](https://img.shields.io/badge/license-MIT-22C55E?style=flat-square&labelColor=0F172A)](LICENSE)

</div>

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · 日本語

## エージェントに確実に使わせる（`CLAUDE.md` / `AGENTS.md`）

このブロックをプロジェクトまたはユーザーの `CLAUDE.md` / `AGENTS.md` にコピーし、指示を読み込ませるために新しいエージェントセッションを開始してください。同じブロックがすべてのホストで使えます。クライアントがツール名にプレフィックスを付ける場合は、実際に公開される名前を使ってください。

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

## 機能

同じコアプラグインを複数のコーディングエージェントに導入できます。ローカル stdio の MCP ツールを 5 つ提供します。

- `batch_search` — 最大 20 件のテキスト、正規表現、シンボル、関連、glob、曖昧、読み取り専用 git クエリを 1 回で実行。
- `apply_edits` — 原子的な複数ハンク・複数ファイル編集。dry run とインライン verify コマンドに対応。
- `read_slices` — シンボルアウトラインと対象行範囲を 1 回で取得。
- `quick_outline` — 最大 40 ファイルのフラットな多言語シンボルアウトライン。
- `run_checks` — ビルド、lint、テスト、診断コマンドを並列実行し、出力を折りたたむ。

## 対応ホスト

ティアは [docs/HOST_CAPABILITY_MATRIX.md](docs/HOST_CAPABILITY_MATRIX.md) に基づきます。調査済みのホストはすべて **complete** で、注意点は下表のとおりです。

| ホスト | 統合方式 | ティア |
| --- | --- | --- |
| Antigravity（基準 v0.4.0） | `mcp_config.json`（`mcpServers.fast`）、`hooks.json` SessionStart、`rules/AGENTS.md`；検証 `agy plugin validate --strict .` | complete（基準） |
| Claude Code 2.1.348 | `.claude-plugin/plugin.json`、共有 `mcpServers`、`hooks/hooks.json` SessionStart `additionalContext`、`CLAUDE.md`/`.claude/rules/*.md`；検証 `claude plugin validate <dir> [--strict] [--json]` | complete（hook 発火は検証済み。注入コンテキストのモデル消費は未検証） |
| pi 1.10.0 | `package.json.pi.extensions`、`~/.pi/agent/mcp.json`/`.pi/mcp.json`、拡張イベント `session_start`/`before_agent_start`/`context`、`AGENTS.md`/`SYSTEM.md`；単体バリデータなし | complete（ドキュメント/schema 検証済み。拡張ランタイムと OAuth は未検証） |
| OpenAI Codex CLI 0.178.0 | `~/.codex/config.toml` `[mcp_servers.<name>]`、`$CODEX_HOME/hooks.json`、ルート `plugin.json`、`AGENTS.md`；`codex doctor`、専用プラグインバリデータなし | complete（ドキュメント + プローブ。`model_instructions_file` は未検証） |
| opencode 2.5.1 | `opencode.json(c)` `mcp.servers.<name>`、`.opencode/plugins/` TS プラグインと `ctx.session.hook("context")`、`AGENTS.md`；専用バリデータなし | complete（リクエストごとの context hook。session-start hook なし。バリデータなし） |
| oh-my-pi（`omp`）19.7.0 | `.omp/mcp.json`/`~/.omp/agent/mcp.json`、`package.json.omp.extensions`、`AGENTS.md`/`RULES.md`；`omp plugin doctor --json`；`omp acp` は `mcp.acpServers` を設定しない限りディスク上の MCP サーバーを無視 | complete（ドキュメント検証済み。分離ランタイムプローブなし） |
| Hermes Agent 1.0.4 | `~/.hermes/config.yaml` `mcp_servers.<name>`、`~/.hermes/plugins/<name>/plugin.yaml` + `__init__.py`、`register_system_prompt_section`、コンテキストファイル `.hermes.md`/`AGENTS.md`/`CLAUDE.md`；検証 `hermes plugins validate <dir>` と `hermes plugins doctor` | complete（ソース検証済み。ライブラリランタイムプローブはブロック） |

その他の制限：Antigravity の `/swarm` worker にはプラグインの MCP、ルール、SessionStart が渡されません。opencode と oh-my-pi には検証済みの SessionStart stdout JSON 契約がなく、コンテキスト注入は拡張ドリブンです。

## インストール

現在のデフォルト導入先は Antigravity です。

```bash
git clone https://github.com/emmekchair/universal-fast.git
cd universal-fast
bun scripts/install.mjs install
# または
curl -fsSL https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.sh | sh
```

Windows PowerShell：`irm https://raw.githubusercontent.com/emmekchair/universal-fast/main/install.ps1 | iex`

既定では `~/.gemini/config/plugins/universal-fast` にインストールします。`install`、`update`、`config`、`status`、`doctor`、`uninstall`、`mcp-config` に `--host <id>`（`antigravity`、`claude-code`/`claude`、`pi`、`codex`、`opencode`、`oh-my-pi`/`omp`、`hermes`）を渡せます。ホスト別インストールはネイティブな MCP 設定とマーカー付きルールブロックをマージします。Claude Code/Codex は SessionStart フック、Hermes は shell フック、pi/opencode/oh-my-pi は拡張フックを書き込みます。ホスト別の制限は `doctor --host <id>` で確認できます。`mcp-config --host` は従来の `mcp-only | json | generic | antigravity` も受け付けます。

## 設定

検証済みの環境変数（`src/` と `scripts/install.mjs` を参照）：

- ツール範囲：`UNIVERSAL_FAST_PROFILE`（full|readonly|minimal）、`UNIVERSAL_FAST_TOOLS`、`UNIVERSAL_FAST_TOOL_LOADING`（eager|lazy）、`UNIVERSAL_FAST_ALWAYS_LOAD`、`UNIVERSAL_FAST_SCHEMA_COMPAT`（standard|minimal）、`UNIVERSAL_FAST_RULES_PROFILE`（default|compact）、`UNIVERSAL_FAST_SWARM_RULES`（off|on）。
- 検索と編集：`UNIVERSAL_FAST_SEARCH_ENGINE`（auto|rg|node）、`UNIVERSAL_FAST_RG_PATH`、`UNIVERSAL_FAST_DISABLE_BUNDLED_RG=1`、`UNIVERSAL_FAST_NODE_PATH`（auto|node|絶対パス）、`UNIVERSAL_FAST_EDITS_FORMAT`（auto|array|string）、`UNIVERSAL_FAST_ALLOW_OUTSIDE_CWD=1`、`UNIVERSAL_FAST_SPILL`（0/off で無効化）。
- 更新とランタイム：`UNIVERSAL_FAST_AUTO_UPDATE`（notify|auto|off）、`UNIVERSAL_FAST_UPDATE_INTERVAL_HOURS`、`UNIVERSAL_FAST_UPDATE_CHANNEL`（release|main）、`UNIVERSAL_FAST_REPO`、`UNIVERSAL_FAST_REQUIRE_CHECKSUMS=1`、`UNIVERSAL_FAST_CACHE_DIR`、`UNIVERSAL_FAST_HOST`、`UNIVERSAL_FAST_IDE_ROOT`。

## CLI とベンチマーク

`package.json` の scripts より：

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

## 開発

Node.js >= 20（テストランナーは 20.6 以上）と Bun が必要です。Windows での開発ではインストーラーテスト用に PowerShell 5.1 以上も必要です。

```bash
bun check              # 型チェック（package script：tsc --noEmit）
bun run build
bun run test
```

## ライセンス

[MIT](LICENSE)

## 謝辞

- オリジナルプロジェクト：[`agy-fast`](https://github.com/INK-Q/agy-fast)（作者 [INK-Q](https://github.com/INK-Q)）。
- メンテナー：[emmekchair](https://github.com/emmekchair)。
- 本プロジェクトを紹介するコミュニティリスト：[awesome-harness-engineering](https://github.com/ai-boost/awesome-harness-engineering)、[awesome-mcp-servers](https://github.com/TensorBlock/awesome-mcp-servers)、[awesome-ai-plugins](https://github.com/hashgraph-online/awesome-ai-plugins)、[awesome-antigravity-plugins](https://github.com/biTQ-m/awesome-antigravity-plugins)、[awesome-antigravity](https://github.com/MichaelZelbel/awesome-antigravity)、[awesome-antigravity-tools](https://github.com/wllzhang/awesome-antigravity-tools)。
