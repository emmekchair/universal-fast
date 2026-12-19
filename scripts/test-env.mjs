import path from "node:path";

// Names are matched case-insensitively so Windows duplicates such as `Home` + `HOME` cannot survive.
const DROPPED_ENV = new RegExp(
  `^(?:${[
    "UNIVERSAL_FAST_.*",
    "NODE_USE_ENV_PROXY",
    "NODE_OPTIONS",
    "BUN_OPTIONS",
    "RIPGREP_CONFIG_PATH",
    "HOME|USERPROFILE|HOMEDRIVE|HOMEPATH|XDG_CONFIG_HOME",
    "GEMINI_HOME|PLUGIN_ROOT|AGY_PLUGIN_ROOT|ANTIGRAVITY_.*",
    "GIT_CONFIG_(?:GLOBAL|SYSTEM|NOSYSTEM|PARAMETERS|COUNT|KEY_.*|VALUE_.*)",
    "GIT_(?:DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|COMMON_DIR|NAMESPACE|PREFIX)",
  ].join("|")})$`,
  "i",
);

export function isDroppedTestEnvKey(key) {
  return DROPPED_ENV.test(key);
}

export function buildTestEnv(baseEnv, home, platform = process.platform) {
  const testEnv = { ...baseEnv };
  for (const key of Object.keys(testEnv)) {
    if (DROPPED_ENV.test(key)) delete testEnv[key];
  }
  testEnv.HOME = home;
  testEnv.USERPROFILE = home;
  testEnv.GIT_CONFIG_NOSYSTEM = "1";
  if (platform === "win32") {
    const drive = path.parse(home).root.replace(/[\\/]+$/, "");
    testEnv.HOMEDRIVE = drive;
    testEnv.HOMEPATH = home.slice(drive.length);
  }
  return testEnv;
}
