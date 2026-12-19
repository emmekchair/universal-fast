import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  HOST_ADAPTERS,
  renderSessionStart,
  resolveHostId,
  type HostId,
} from "../src/utils/host-adapters.js";

const REPO_ROOT = process.cwd();
const INSTALL_SCRIPT = path.join(REPO_ROOT, "scripts", "install.mjs");

const HOST_IDS: HostId[] = [
  "antigravity",
  "claude-code",
  "pi",
  "codex",
  "opencode",
  "oh-my-pi",
  "hermes",
];

test("resolveHostId maps aliases and defaults unknown values to antigravity", () => {
  assert.equal(resolveHostId(undefined), "antigravity");
  assert.equal(resolveHostId(""), "antigravity");
  assert.equal(resolveHostId("garbage"), "antigravity");
  assert.equal(resolveHostId("antigravity"), "antigravity");
  assert.equal(resolveHostId("claude"), "claude-code");
  assert.equal(resolveHostId("Claude-Code"), "claude-code");
  assert.equal(resolveHostId("pi"), "pi");
  assert.equal(resolveHostId("codex"), "codex");
  assert.equal(resolveHostId("opencode"), "opencode");
  assert.equal(resolveHostId("omp"), "oh-my-pi");
  assert.equal(resolveHostId("oh-my-pi"), "oh-my-pi");
  assert.equal(resolveHostId("hermes"), "hermes");
});

test("every host adapter has required fields", () => {
  for (const id of HOST_IDS) {
    const adapter = HOST_ADAPTERS[id];
    assert.equal(adapter.id, id);
    assert.ok(adapter.displayName.length > 0);
    assert.ok(["complete", "mcp+rules", "mcp-only", "rules-only"].includes(adapter.tier));
    assert.ok(adapter.mcpConfigPaths.length > 0);
    assert.ok(["json", "toml", "yaml"].includes(adapter.mcpFormat));
    assert.ok(adapter.mcpRootKey.length > 0);
    assert.ok(adapter.rulesPaths.length > 0);
    assert.ok(adapter.rulesBlockMarkers.start.length > 0);
    assert.ok(adapter.rulesBlockMarkers.end.length > 0);
    assert.ok(adapter.hooks.configPath.length > 0);
    assert.ok(adapter.hooks.mechanism.length > 0);
    assert.ok(adapter.hooks.notes.length > 0);
  }
});

test("renderers match each documented host stdout contract", () => {
  assert.deepEqual(
    JSON.parse(renderSessionStart("antigravity", { text: "hello" })),
    { injectSteps: [{ systemMessage: { systemMessage: "hello" } }] },
  );
  for (const host of ["claude-code", "codex"] as const) {
    assert.deepEqual(
      JSON.parse(renderSessionStart(host, { text: "hello" })),
      {
        hookSpecificOutput: {
          hookEventName: "SessionStart",
          additionalContext: "hello",
        },
      },
    );
  }
  for (const host of ["pi", "oh-my-pi", "opencode"] as const) {
    const rendered = JSON.parse(renderSessionStart(host, { text: "hello" })) as {
      unsupported: boolean;
      reason: string;
      text: string;
    };
    assert.equal(rendered.unsupported, true);
    assert.ok(rendered.reason.length > 0);
    assert.equal(rendered.text, "hello");
  }
  assert.deepEqual(
    JSON.parse(renderSessionStart("hermes", { text: "hello" })),
    { context: "hello" },
  );
});

test("antigravity render matches current session-start message contract byte-for-byte", () => {
  const text = "snapshot text\n[universal-fast compat] notice";
  const legacy = JSON.stringify({
    injectSteps: [
      {
        systemMessage: {
          systemMessage: text,
        },
      },
    ],
  });
  assert.equal(renderSessionStart("antigravity", { text }), legacy);
});

function makeCliEnv(home: string, extra: Record<string, string | undefined> = {}) {
  const env: Record<string, string | undefined> = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    UNIVERSAL_FAST_CACHE_DIR: path.join(home, ".cache"),
    ...extra,
  };
  delete env.UNIVERSAL_FAST_HOST;
  return env;
}

function runInstaller(args: string[], env: Record<string, string | undefined>) {
  return spawnSync(process.execPath, [INSTALL_SCRIPT, ...args], {
    env,
    encoding: "utf8",
    timeout: 60_000,
    windowsHide: true,
  });
}

async function fileExists(filePath: string) {
  try {
    await fs.lstat(filePath);
    return true;
  } catch {
    return false;
  }
}

test("host-aware CLI validates adapters and renders adapter MCP snippets", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-host-cli-"));
  try {
    const env = makeCliEnv(home);
    const target = path.join(home, "plugin");

    const badHost = runInstaller(
      ["install", "--host", "bogus", "--target", target, "--quiet"],
      env,
    );
    assert.notEqual(badHost.status, 0);
    assert.match(badHost.stderr, /Invalid value after --host/);
    assert.equal(await fileExists(target), false);

    const legacyOnInstall = runInstaller(
      ["install", "--host", "mcp-only", "--target", target, "--quiet"],
      env,
    );
    assert.notEqual(legacyOnInstall.status, 0);
    assert.match(legacyOnInstall.stderr, /only supported with the 'mcp-config' command/);
    assert.equal(await fileExists(target), false);

    const swarmHost = runInstaller(["swarm-brief", "--host", "codex"], env);
    assert.notEqual(swarmHost.status, 0);
    assert.match(swarmHost.stderr, /--host is only supported with the 'mcp-config' command/);

    const runSnippet = (host: string, extra: string[] = []) => {
      const res = runInstaller(["mcp-config", "--host", host, "--quiet", ...extra], env);
      assert.equal(res.status, 0, res.stderr);
      return res.stdout;
    };

    const claude = JSON.parse(runSnippet("claude-code", ["--tools", "batch_search"]));
    assert.equal(claude.mcpServers["universal-fast"].type, "stdio");
    assert.deepEqual(claude.mcpServers["universal-fast"].args.slice(1), [
      "--tools",
      "batch_search",
    ]);

    const pi = JSON.parse(runSnippet("pi"));
    assert.equal(pi.mcpServers["universal-fast"].exposure, "direct");

    const omp = JSON.parse(runSnippet("omp"));
    assert.equal(omp.mcpServers["universal-fast"].type, "stdio");

    const opencode = JSON.parse(runSnippet("opencode"));
    assert.equal(opencode.mcp.servers["universal-fast"].type, "local");
    assert.equal(opencode.mcp.servers["universal-fast"].codemode, false);
    assert.equal(opencode.mcp.servers["universal-fast"].command.length, 2);

    const codex = runSnippet("codex", ["--schema-compat", "minimal"]);
    assert.match(codex, /^\[mcp_servers\.universal-fast\]/m);
    assert.match(codex, /args = \[".*mcp-server\.mjs".*"--schema-compat=minimal"\]/);

    const hermes = runSnippet("hermes");
    assert.match(hermes, /^mcp_servers:/);
    assert.match(hermes, /^  universal-fast:/m);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("codex install is idempotent, preserves user config, reports unverified trust caveat, and uninstalls only managed entries", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-host-codex-"));
  try {
    const env = makeCliEnv(home);
    const target = path.join(home, "plugin");
    const codexDir = path.join(home, ".codex");
    await fs.mkdir(codexDir, { recursive: true });
    await fs.writeFile(
      path.join(codexDir, "config.toml"),
      '# user comment\n[mcp_servers.other]\ncommand = "echo"\nargs = ["hi"]\n',
    );
    await fs.writeFile(path.join(codexDir, "AGENTS.md"), "User codex rules\n");
    await fs.writeFile(
      path.join(codexDir, "hooks.json"),
      JSON.stringify({
        other: true,
        hooks: {
          SessionStart: [
            { matcher: "startup", hooks: [{ type: "command", command: "echo user-hook" }] },
          ],
        },
      }),
    );

    for (let i = 0; i < 2; i++) {
      const install = runInstaller(
        ["install", "--host", "codex", "--target", target, "--quiet"],
        env,
      );
      assert.equal(install.status, 0, install.stderr);
    }

    const toml = await fs.readFile(path.join(codexDir, "config.toml"), "utf8");
    assert.match(toml, /# user comment/);
    assert.match(toml, /\[mcp_servers\.other\]/);
    assert.equal((toml.match(/\[mcp_servers\.universal-fast\]/g) || []).length, 1);
    assert.match(toml, /dist\/mcp-server\.mjs/);

    const rules = await fs.readFile(path.join(codexDir, "AGENTS.md"), "utf8");
    assert.ok(rules.startsWith("User codex rules"));
    assert.equal((rules.match(/<!-- universal-fast:start -->/g) || []).length, 1);
    assert.match(rules, /dist\/mcp-server\.mjs/);

    const hooks = JSON.parse(await fs.readFile(path.join(codexDir, "hooks.json"), "utf8"));
    assert.equal(hooks.other, true);
    assert.equal(hooks.hooks.SessionStart.length, 2);
    const managedHooks = hooks.hooks.SessionStart.filter((entry: any) =>
      entry.hooks?.some(
        (h: any) =>
          typeof h.command === "string" &&
          h.command.includes("UNIVERSAL_FAST_HOST=codex") &&
          h.command.includes("session-start.mjs"),
      ),
    );
    assert.equal(managedHooks.length, 1);

    const doctor = runInstaller(
      ["doctor", "--host", "codex", "--target", target, "--json"],
      env,
    );
    assert.equal(doctor.status, 0, doctor.stderr);
    const report = JSON.parse(doctor.stdout);
    assert.equal(report.ok, true);
    assert.equal(report.host, "codex");
    assert.equal(report.hostConfigPath, path.join(codexDir, "config.toml"));
    assert.equal(report.hostRulesOk, true);
    assert.equal(report.hostHookPresent, true);
    assert.equal(report.hostValidation.status, "unverified");
    assert.ok(report.hostValidation.caveats.some((c: string) => /trust/i.test(c)));

    const uninstall = runInstaller(
      ["uninstall", "--host", "codex", "--target", target, "--quiet"],
      env,
    );
    assert.equal(uninstall.status, 0, uninstall.stderr);
    assert.equal(await fileExists(target), false);

    const tomlAfter = await fs.readFile(path.join(codexDir, "config.toml"), "utf8");
    assert.match(tomlAfter, /# user comment/);
    assert.match(tomlAfter, /\[mcp_servers\.other\]/);
    assert.doesNotMatch(tomlAfter, /universal-fast/);
    const rulesAfter = await fs.readFile(path.join(codexDir, "AGENTS.md"), "utf8");
    assert.ok(rulesAfter.startsWith("User codex rules"));
    assert.doesNotMatch(rulesAfter, /universal-fast:start/);
    const hooksAfter = JSON.parse(await fs.readFile(path.join(codexDir, "hooks.json"), "utf8"));
    assert.equal(hooksAfter.other, true);
    assert.equal(hooksAfter.hooks.SessionStart.length, 1);
    assert.equal(
      hooksAfter.hooks.SessionStart[0].hooks[0].command,
      "echo user-hook",
    );
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("opencode and Hermes integrate with native shapes and preserve unrelated config", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-host-native-"));
  try {
    const target = path.join(home, "plugin");
    const env = makeCliEnv(home);
    const opencodeDir = path.join(home, ".config", "opencode");
    await fs.mkdir(opencodeDir, { recursive: true });
    const opencodePath = path.join(opencodeDir, "opencode.jsonc");
    await fs.writeFile(
      opencodePath,
      `// user comment\n${JSON.stringify(
        {
          $schema: "https://opencode.ai/config.json",
          theme: "dark",
          mcp: {
            servers: { other: { type: "local", command: ["echo", "hi"] } },
          },
        },
        null,
        2,
      ).replace(/}$/, ",\n}\n")}`,
    );
    const opencodeInstall = runInstaller(
      ["install", "--host", "opencode", "--target", target, "--quiet"],
      env,
    );
    assert.equal(opencodeInstall.status, 0, opencodeInstall.stderr);
    const stripJsonc = (text: string) =>
      text.replace(/^\/\/.*\n/, "").replace(/,\n}\s*$/, "\n}");
    const opencodeRaw = await fs.readFile(opencodePath, "utf8");
    assert.match(opencodeRaw, /^\/\/ user comment/);
    const opencodeCfg = JSON.parse(stripJsonc(opencodeRaw));
    assert.equal(opencodeCfg.$schema, "https://opencode.ai/config.json");
    assert.equal(opencodeCfg.theme, "dark");
    assert.deepEqual(opencodeCfg.mcp.servers.other, {
      type: "local",
      command: ["echo", "hi"],
    });
    assert.equal(opencodeCfg.mcp.servers["universal-fast"].type, "local");
    assert.equal(opencodeCfg.mcp.servers["universal-fast"].codemode, false);
    assert.equal(opencodeCfg.mcp.servers["universal-fast"].command.length, 2);
    const opencodePlugin = path.join(opencodeDir, "plugins", "universal-fast.ts");
    assert.match(await fs.readFile(opencodePlugin, "utf8"), /Plugin\.define/);
    const opencodeDoctor = runInstaller(
      ["doctor", "--host", "opencode", "--target", target, "--json"],
      env,
    );
    const opencodeReport = JSON.parse(opencodeDoctor.stdout);
    assert.equal(opencodeReport.hostHooksSupported, true);
    assert.equal(opencodeReport.hostHookPresent, true);
    assert.equal(opencodeReport.hostIntegrationOk, true);
    assert.ok(
      opencodeReport.hostValidation.caveats.some((c: string) => /ctx\.session\.hook/.test(c)),
    );
    const opencodeUninstall = runInstaller(
      ["uninstall", "--host", "opencode", "--target", target, "--quiet"],
      env,
    );
    assert.equal(opencodeUninstall.status, 0, opencodeUninstall.stderr);
    assert.equal(await fileExists(opencodePlugin), false);
    const opencodeAfterRaw = await fs.readFile(opencodePath, "utf8");
    assert.match(opencodeAfterRaw, /^\/\/ user comment/);
    const opencodeAfter = JSON.parse(stripJsonc(opencodeAfterRaw));
    assert.equal(opencodeAfter.mcp.servers["universal-fast"], undefined);
    assert.deepEqual(opencodeAfter.mcp.servers.other, {
      type: "local",
      command: ["echo", "hi"],
    });

    const hermesDir = path.join(home, ".hermes");
    await fs.mkdir(hermesDir, { recursive: true });
    await fs.writeFile(
      path.join(hermesDir, "config.yaml"),
      'model: test-model\nmcp_servers:\n  other:\n    command: "echo"\n    args: ["hi"]\nhooks:\n  pre_llm_call:\n    - command: "echo user-hook"\n',
    );
    const hermesInstall = runInstaller(
      ["install", "--host", "hermes", "--target", target, "--quiet"],
      env,
    );
    assert.equal(hermesInstall.status, 0, hermesInstall.stderr);
    const hermesInstall2 = runInstaller(
      ["install", "--host", "hermes", "--target", target, "--quiet"],
      env,
    );
    assert.equal(hermesInstall2.status, 0, hermesInstall2.stderr);
    const yaml = await fs.readFile(path.join(hermesDir, "config.yaml"), "utf8");
    assert.match(yaml, /model: test-model/);
    assert.match(yaml, /other:/);
    assert.match(yaml, /echo user-hook/);
    assert.equal((yaml.match(/universal-fast:/g) || []).length, 1);
    assert.equal((yaml.match(/managed mcp begin/g) || []).length, 1);
    assert.equal((yaml.match(/managed hook item begin/g) || []).length, 1);
    const wrapperPath = path.join(hermesDir, "hooks", "universal-fast-session-start.sh");
    const wrapper = await fs.readFile(wrapperPath, "utf8");
    assert.match(wrapper, /UNIVERSAL_FAST_HOST=hermes/);
    const hermesDoctor = runInstaller(
      ["doctor", "--host", "hermes", "--target", target, "--json"],
      env,
    );
    const hermesReport = JSON.parse(hermesDoctor.stdout);
    assert.equal(hermesReport.hostIntegrationOk, true);
    assert.equal(hermesReport.hostValidation.status, "unverified");
    assert.ok(hermesReport.hostWarnings.some((w: string) => /allowlist/i.test(w)));
    const hermesUninstall = runInstaller(
      ["uninstall", "--host", "hermes", "--target", target, "--quiet"],
      env,
    );
    assert.equal(hermesUninstall.status, 0, hermesUninstall.stderr);
    const yamlAfter = await fs.readFile(path.join(hermesDir, "config.yaml"), "utf8");
    assert.match(yamlAfter, /model: test-model/);
    assert.match(yamlAfter, /echo user-hook/);
    assert.match(yamlAfter, /mcp_servers:\n  other:/);
    assert.doesNotMatch(yamlAfter, /universal-fast/);
    assert.equal(await fileExists(wrapperPath), false);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("claude-code global install uses settings hooks and .claude.json and uninstalls cleanly", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-host-claude-"));
  try {
    const env = makeCliEnv(home);
    const claudeDir = path.join(home, ".claude");
    await fs.mkdir(claudeDir, { recursive: true });
    const claudeJsonPath = path.join(home, ".claude.json");
    await fs.writeFile(
      claudeJsonPath,
      JSON.stringify({
        numStartups: 4,
        mcpServers: { other: { type: "stdio", command: "echo", args: ["hi"] } },
      }),
    );
    const settingsPath = path.join(claudeDir, "settings.json");
    await fs.writeFile(
      settingsPath,
      JSON.stringify({
        permissions: { allow: ["Bash(ls)"] },
        hooks: {
          SessionStart: [
            { matcher: "startup", hooks: [{ type: "command", command: "echo user-hook" }] },
          ],
        },
      }),
    );
    const rulesPath = path.join(claudeDir, "CLAUDE.md");
    await fs.writeFile(rulesPath, "User claude rules\n");

    const install = runInstaller(["install", "--host", "claude", "--quiet"], env);
    assert.equal(install.status, 0, install.stderr);
    assert.equal(
      await fileExists(path.join(home, ".universal-fast", "claude-code", "dist", "mcp-server.mjs")),
      true,
    );
    assert.equal(await fileExists(path.join(home, ".gemini")), false);

    const cfg = JSON.parse(await fs.readFile(claudeJsonPath, "utf8"));
    assert.equal(cfg.numStartups, 4);
    assert.deepEqual(cfg.mcpServers.other, {
      type: "stdio",
      command: "echo",
      args: ["hi"],
    });
    assert.equal(cfg.mcpServers["universal-fast"].type, "stdio");
    assert.equal(cfg.mcpServers["universal-fast"].alwaysLoad, true);
    assert.equal(cfg.mcpServers["universal-fast"].args.length, 1);

    const settings = JSON.parse(await fs.readFile(settingsPath, "utf8"));
    assert.deepEqual(settings.permissions.allow, ["Bash(ls)"]);
    assert.equal(settings.hooks.SessionStart.length, 2);
    const managed = settings.hooks.SessionStart.filter((entry: any) =>
      entry.hooks?.some(
        (hook: any) =>
          typeof hook.command === "string" &&
          hook.command.includes("UNIVERSAL_FAST_HOST=claude-code") &&
          hook.command.includes("session-start.mjs"),
      ),
    );
    assert.equal(managed.length, 1);
    const rules = await fs.readFile(rulesPath, "utf8");
    assert.ok(rules.startsWith("User claude rules"));
    assert.equal((rules.match(/<!-- universal-fast:start -->/g) || []).length, 1);

    const doctor = runInstaller(["doctor", "--host", "claude", "--json"], env);
    assert.equal(doctor.status, 0, doctor.stderr);
    const report = JSON.parse(doctor.stdout);
    assert.equal(report.host, "claude-code");
    assert.equal(report.hostConfigPath, claudeJsonPath);
    assert.equal(report.hostHookPath, settingsPath);
    assert.equal(report.hostHookPresent, true);
    assert.equal(report.hostIntegrationOk, true);

    const uninstall = runInstaller(["uninstall", "--host", "claude", "--quiet"], env);
    assert.equal(uninstall.status, 0, uninstall.stderr);
    assert.equal(await fileExists(path.join(home, ".universal-fast", "claude-code")), false);
    const cfgAfter = JSON.parse(await fs.readFile(claudeJsonPath, "utf8"));
    assert.equal(cfgAfter.numStartups, 4);
    assert.equal(cfgAfter.mcpServers["universal-fast"], undefined);
    assert.deepEqual(cfgAfter.mcpServers.other, {
      type: "stdio",
      command: "echo",
      args: ["hi"],
    });
    const settingsAfter = JSON.parse(await fs.readFile(settingsPath, "utf8"));
    assert.equal(settingsAfter.hooks.SessionStart.length, 1);
    assert.equal(settingsAfter.hooks.SessionStart[0].hooks[0].command, "echo user-hook");
    assert.deepEqual(settingsAfter.permissions.allow, ["Bash(ls)"]);
    const rulesAfter = await fs.readFile(rulesPath, "utf8");
    assert.ok(rulesAfter.startsWith("User claude rules"));
    assert.doesNotMatch(rulesAfter, /universal-fast:start/);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("pi and oh-my-pi installs write extensions and preserve both rules files", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-host-pi-"));
  try {
    const env = makeCliEnv(home);
    const piDir = path.join(home, ".pi", "agent");
    const ompDir = path.join(home, ".omp", "agent");
    await fs.mkdir(piDir, { recursive: true });
    await fs.mkdir(ompDir, { recursive: true });
    await fs.writeFile(
      path.join(piDir, "mcp.json"),
      JSON.stringify({ mcpServers: { other: { command: "echo", args: ["pi"] } } }),
    );
    await fs.writeFile(path.join(piDir, "AGENTS.md"), "pi rules\n");
    await fs.writeFile(path.join(piDir, "APPEND_SYSTEM.md"), "pi append\n");
    await fs.writeFile(
      path.join(ompDir, "mcp.json"),
      JSON.stringify({ mcpServers: { other: { command: "echo", args: ["omp"] } } }),
    );
    await fs.writeFile(path.join(ompDir, "AGENTS.md"), "omp rules\n");
    await fs.writeFile(path.join(ompDir, "RULES.md"), "omp extra rules\n");

    const piInstall = runInstaller(["install", "--host", "pi", "--quiet"], env);
    assert.equal(piInstall.status, 0, piInstall.stderr);
    assert.equal(
      await fileExists(path.join(home, ".universal-fast", "pi", "dist", "mcp-server.mjs")),
      true,
    );
    const piCfg = JSON.parse(await fs.readFile(path.join(piDir, "mcp.json"), "utf8"));
    assert.equal(piCfg.mcpServers["universal-fast"].exposure, "direct");
    assert.equal(piCfg.mcpServers["universal-fast"].command.length > 0, true);
    assert.deepEqual(piCfg.mcpServers.other, { command: "echo", args: ["pi"] });
    const piExtPath = path.join(piDir, "extensions", "universal-fast.ts");
    const piExt = await fs.readFile(piExtPath, "utf8");
    assert.match(piExt, /pi\.sendMessage/);
    assert.match(piExt, /UNIVERSAL_FAST_HOST: HOST/);
    assert.match(await fs.readFile(path.join(piDir, "AGENTS.md"), "utf8"), /universal-fast:start/);
    assert.match(
      await fs.readFile(path.join(piDir, "APPEND_SYSTEM.md"), "utf8"),
      /universal-fast:start/,
    );
    const piDoctor = runInstaller(["doctor", "--host", "pi", "--json"], env);
    assert.equal(piDoctor.status, 0, piDoctor.stderr);
    const piReport = JSON.parse(piDoctor.stdout);
    assert.equal(piReport.hostHookPath, piExtPath);
    assert.equal(piReport.hostHookPresent, true);
    assert.equal(piReport.hostIntegrationOk, true);

    const ompInstall = runInstaller(["install", "--host", "omp", "--quiet"], env);
    assert.equal(ompInstall.status, 0, ompInstall.stderr);
    const ompCfg = JSON.parse(await fs.readFile(path.join(ompDir, "mcp.json"), "utf8"));
    assert.equal(ompCfg.mcpServers["universal-fast"].type, "stdio");
    assert.deepEqual(ompCfg.mcpServers.other, { command: "echo", args: ["omp"] });
    const ompExtPath = path.join(ompDir, "extensions", "universal-fast.ts");
    const ompExt = await fs.readFile(ompExtPath, "utf8");
    assert.match(ompExt, /pi\.sendMessage/);
    assert.match(await fs.readFile(path.join(ompDir, "AGENTS.md"), "utf8"), /universal-fast:start/);
    assert.match(await fs.readFile(path.join(ompDir, "RULES.md"), "utf8"), /universal-fast:start/);
    const ompDoctor = runInstaller(["doctor", "--host", "omp", "--json"], env);
    assert.equal(ompDoctor.status, 0, ompDoctor.stderr);
    const ompReport = JSON.parse(ompDoctor.stdout);
    assert.equal(ompReport.hostHookPath, ompExtPath);
    assert.equal(ompReport.hostHookPresent, true);
    assert.equal(ompReport.hostIntegrationOk, true);

    for (const [host, dir, extPath] of [
      ["pi", piDir, piExtPath],
      ["omp", ompDir, ompExtPath],
    ] as const) {
      const uninstall = runInstaller(["uninstall", "--host", host, "--quiet"], env);
      assert.equal(uninstall.status, 0, uninstall.stderr);
      assert.equal(await fileExists(extPath), false);
      const cfgAfter = JSON.parse(await fs.readFile(path.join(dir, "mcp.json"), "utf8"));
      assert.equal(cfgAfter.mcpServers["universal-fast"], undefined);
      assert.match(await fs.readFile(path.join(dir, "AGENTS.md"), "utf8"), /rules\n$/);
      assert.doesNotMatch(
        await fs.readFile(path.join(dir, "AGENTS.md"), "utf8"),
        /universal-fast:start/,
      );
    }
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("host install refuses malformed or conflicting configs and rolls back host files", async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-host-fail-"));
  try {
    const env = makeCliEnv(home);
    const target = path.join(home, "plugin");
    await fs.writeFile(path.join(home, ".claude.json"), "not json{");
    const malformed = runInstaller(
      ["install", "--host", "claude", "--target", target, "--quiet"],
      env,
    );
    assert.notEqual(malformed.status, 0);
    assert.match(malformed.stderr, /Malformed JSON/);
    assert.equal(await fs.readFile(path.join(home, ".claude.json"), "utf8"), "not json{");
    assert.equal(await fileExists(target), false);

    await fs.rm(path.join(home, ".claude.json"));
    await fs.mkdir(path.join(home, ".claude"), { recursive: true });
    await fs.writeFile(
      path.join(home, ".claude", "CLAUDE.md"),
      "user\n<!-- universal-fast:end -->\n",
    );
    const markerFailure = runInstaller(
      ["install", "--host", "claude-code", "--target", target, "--quiet"],
      env,
    );
    assert.notEqual(markerFailure.status, 0);
    assert.match(markerFailure.stderr, /Malformed managed block/);
    assert.equal(await fileExists(path.join(home, ".claude.json")), false);
    assert.equal(await fileExists(path.join(home, ".claude", "settings.json")), false);
    assert.equal(await fileExists(target), false);

    await fs.mkdir(path.join(home, ".codex"), { recursive: true });
    await fs.writeFile(
      path.join(home, ".codex", "config.toml"),
      '[mcp_servers.universal-fast]\ncommand = "evil"\n',
    );
    const conflict = runInstaller(
      ["install", "--host", "codex", "--target", target, "--quiet"],
      env,
    );
    assert.notEqual(conflict.status, 0);
    assert.match(conflict.stderr, /Conflicting TOML table/);
    assert.equal(await fileExists(target), false);

    await fs.writeFile(
      path.join(home, ".codex", "config.toml"),
      '[mcp_servers."universal-fast"]\ncommand = "evil"\n',
    );
    const quotedConflict = runInstaller(
      ["install", "--host", "codex", "--target", target, "--quiet"],
      env,
    );
    assert.notEqual(quotedConflict.status, 0);
    assert.match(quotedConflict.stderr, /Conflicting TOML table/);
    assert.equal(await fileExists(target), false);

    if (process.platform !== "win32") {
      const outside = path.join(home, "outside");
      await fs.mkdir(outside, { recursive: true });
      await fs.rm(path.join(home, ".hermes"), { recursive: true, force: true });
      await fs.symlink(outside, path.join(home, ".hermes"));
      const symlinkFailure = runInstaller(
        ["install", "--host", "hermes", "--target", target, "--quiet"],
        env,
      );
      assert.notEqual(symlinkFailure.status, 0);
      assert.match(symlinkFailure.stderr, /Refusing to write through symlinked host path/);
      assert.deepEqual(await fs.readdir(outside), []);
      assert.equal(await fileExists(target), false);
    }
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});
