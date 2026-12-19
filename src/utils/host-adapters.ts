export type HostId =
  | "antigravity"
  | "claude-code"
  | "pi"
  | "codex"
  | "opencode"
  | "oh-my-pi"
  | "hermes";

export type HostTier = "complete" | "mcp+rules" | "mcp-only" | "rules-only";

export type HostMcpFormat = "json" | "toml" | "yaml";

export type HostHookMechanism =
  | "plugin-hook"
  | "plugin-extension"
  | "session-context-hook"
  | "shell-hook";

export type HostStdoutContract =
  | "injectSteps"
  | "hookSpecificOutput"
  | "context"
  | "unsupported";

export interface HostRulesBlockMarkers {
  start: string;
  end: string;
}

export interface HostHookDescriptor {
  /** Hook/extension wiring path, relative to the host install or home base. */
  configPath: string;
  /** Native hook event name, or null when the host has no dedicated session-start hook. */
  event: string | null;
  mechanism: HostHookMechanism;
  stdout: HostStdoutContract;
  notes: string;
}

export interface HostAdapter {
  id: HostId;
  displayName: string;
  tier: HostTier;
  /** MCP config target path(s), relative to the host home/plugin install base. */
  mcpConfigPaths: readonly string[];
  mcpFormat: HostMcpFormat;
  /** Top-level key/path for the MCP server entry (e.g. "mcpServers", "mcp.servers"). */
  mcpRootKey: string;
  /** Rules/instructions file path(s), relative to the host home/plugin install base. */
  rulesPaths: readonly string[];
  rulesBlockMarkers: HostRulesBlockMarkers;
  hooks: HostHookDescriptor;
}

export interface HostSessionStartPayload {
  text: string;
}

const RULES_MARKERS: HostRulesBlockMarkers = {
  start: "<!-- universal-fast:start -->",
  end: "<!-- universal-fast:end -->",
};

export const HOST_ADAPTERS: Record<HostId, HostAdapter> = {
  antigravity: {
    id: "antigravity",
    displayName: "Antigravity",
    tier: "complete",
    mcpConfigPaths: [
      ".gemini/config/plugins/universal-fast/mcp_config.json",
      ".agents/plugins/universal-fast/mcp_config.json",
    ],
    mcpFormat: "json",
    mcpRootKey: "mcpServers",
    rulesPaths: [
      ".gemini/config/plugins/universal-fast/rules/AGENTS.md",
      ".gemini/config/plugins/universal-fast/rules/AGENTS.local.md",
    ],
    rulesBlockMarkers: RULES_MARKERS,
    hooks: {
      configPath: ".gemini/config/plugins/universal-fast/hooks.json",
      event: "SessionStart",
      mechanism: "plugin-hook",
      stdout: "injectSteps",
      notes:
        "Reference baseline. Plugin hook universal-fast-snapshot SessionStart; swarm workers do not mount MCP/rules/SessionStart.",
    },
  },
  "claude-code": {
    id: "claude-code",
    displayName: "Claude Code",
    tier: "complete",
    mcpConfigPaths: [".claude.json", ".mcp.json"],
    mcpFormat: "json",
    mcpRootKey: "mcpServers",
    rulesPaths: [".claude/CLAUDE.md", ".claude/rules/universal-fast.md"],
    rulesBlockMarkers: RULES_MARKERS,
    hooks: {
      configPath: ".claude/settings.json",
      event: "SessionStart",
      mechanism: "plugin-hook",
      stdout: "hookSpecificOutput",
      notes:
        "SessionStart command hook in settings.json; hook firing verified by live probe, model consumption of injected stdout unverified (FINDINGS.md:34).",
    },
  },
  pi: {
    id: "pi",
    displayName: "pi",
    tier: "complete",
    mcpConfigPaths: [".pi/agent/mcp.json"],
    mcpFormat: "json",
    mcpRootKey: "mcpServers",
    rulesPaths: [".pi/agent/AGENTS.md", ".pi/agent/APPEND_SYSTEM.md"],
    rulesBlockMarkers: RULES_MARKERS,
    hooks: {
      configPath: ".pi/agent/extensions",
      event: "session_start",
      mechanism: "plugin-extension",
      stdout: "unsupported",
      notes:
        "Extension delivers context via pi.sendMessage/sendUserMessage (session_start -> before_agent_start); no SessionStart stdout JSON contract.",
    },
  },
  codex: {
    id: "codex",
    displayName: "OpenAI Codex CLI",
    tier: "complete",
    mcpConfigPaths: [".codex/config.toml"],
    mcpFormat: "toml",
    mcpRootKey: "[mcp_servers.<name>]",
    rulesPaths: [".codex/AGENTS.md", ".codex/AGENTS.override.md"],
    rulesBlockMarkers: RULES_MARKERS,
    hooks: {
      configPath: ".codex/hooks.json",
      event: "SessionStart",
      mechanism: "plugin-hook",
      stdout: "hookSpecificOutput",
      notes:
        "Codex hooks require trust via /hooks unless managed; model_instructions_file unverified (FINDINGS.md:53).",
    },
  },
  opencode: {
    id: "opencode",
    displayName: "opencode",
    tier: "complete",
    mcpConfigPaths: [
      ".config/opencode/opencode.jsonc",
      ".config/opencode/opencode.json",
    ],
    mcpFormat: "json",
    mcpRootKey: "mcp.servers",
    rulesPaths: [".config/opencode/AGENTS.md"],
    rulesBlockMarkers: RULES_MARKERS,
    hooks: {
      configPath: ".config/opencode/plugins",
      event: null,
      mechanism: "session-context-hook",
      stdout: "unsupported",
      notes:
        "No dedicated session-start hook; local plugin uses ctx.session.hook(\"context\") before each model request and pushes event.system.",
    },
  },
  "oh-my-pi": {
    id: "oh-my-pi",
    displayName: "oh-my-pi (omp)",
    tier: "complete",
    mcpConfigPaths: [".omp/agent/mcp.json"],
    mcpFormat: "json",
    mcpRootKey: "mcpServers",
    rulesPaths: [".omp/agent/AGENTS.md", ".omp/agent/RULES.md"],
    rulesBlockMarkers: RULES_MARKERS,
    hooks: {
      configPath: ".omp/agent/extensions",
      event: "session_start",
      mechanism: "plugin-extension",
      stdout: "unsupported",
      notes:
        "Extension delivers context via pi.sendMessage/sendUserMessage (session_start -> before_agent_start); no SessionStart stdout JSON contract; omp acp ignores on-disk servers unless mcp.acpServers.",
    },
  },
  hermes: {
    id: "hermes",
    displayName: "Hermes Agent",
    tier: "complete",
    mcpConfigPaths: [".hermes/config.yaml"],
    mcpFormat: "yaml",
    mcpRootKey: "mcp_servers",
    rulesPaths: [".hermes/SOUL.md"],
    rulesBlockMarkers: RULES_MARKERS,
    hooks: {
      configPath: ".hermes/config.yaml",
      event: null,
      mechanism: "shell-hook",
      stdout: "context",
      notes:
        "pre_llm_call shell hook wrapper at ~/.hermes/hooks/universal-fast-session-start.sh returns {context}; requires allowlist approval at ~/.hermes/shell-hooks-allowlist.json.",
    },
  },
};

export const HOST_IDS: readonly HostId[] = [
  "antigravity",
  "claude-code",
  "pi",
  "codex",
  "opencode",
  "oh-my-pi",
  "hermes",
];

const HOST_ALIASES: Record<string, HostId> = {
  antigravity: "antigravity",
  claude: "claude-code",
  "claude-code": "claude-code",
  pi: "pi",
  codex: "codex",
  opencode: "opencode",
  omp: "oh-my-pi",
  "oh-my-pi": "oh-my-pi",
  hermes: "hermes",
};

export function resolveHostIdStrict(raw: string | undefined): HostId | null {
  if (typeof raw !== "string") return null;
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  return HOST_ALIASES[key] ?? null;
}

export function resolveHostId(raw: string | undefined): HostId {
  return resolveHostIdStrict(raw) ?? "antigravity";
}

const UNSUPPORTED_REASONS: Record<"pi" | "oh-my-pi" | "opencode", string> = {
  pi: "pi has no SessionStart stdout JSON hook contract; use the extension path (session_start -> pi.sendMessage or before_agent_start).",
  "oh-my-pi":
    "oh-my-pi has no SessionStart stdout JSON hook contract; use the extension path (session_start -> pi.sendMessage or before_agent_start).",
  opencode:
    'opencode has no dedicated session-start hook; use ctx.session.hook("context") before each model request.',
};

export function renderSessionStart(
  host: HostId,
  payload: HostSessionStartPayload,
): string {
  switch (host) {
    case "antigravity":
      return JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: payload.text,
            },
          },
        ],
      });
    case "claude-code":
    case "codex":
      return JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "SessionStart",
          additionalContext: payload.text,
        },
      });
    case "pi":
    case "oh-my-pi":
    case "opencode":
      return JSON.stringify({
        unsupported: true,
        reason: UNSUPPORTED_REASONS[host],
        text: payload.text,
      });
    case "hermes":
      return JSON.stringify({ context: payload.text });
  }
}
