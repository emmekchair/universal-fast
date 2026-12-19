import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildTestEnv } from "./test-env.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const testDir = path.join(rootDir, "test");
const isBun = Boolean(process.versions.bun);
const forwardedArgs = process.argv.slice(2);

const entries = (await fs.readdir(testDir))
  .filter((f) => f.endsWith(".test.ts"))
  .sort();

if (entries.length === 0) {
  console.error("No test files found in test/");
  process.exit(1);
}

let testHome = "";
let testOutDir = "";
let status = 1;
try {
  const testTargets = [];
  if (isBun) {
    // Bun runs TypeScript tests natively; keeping the sources avoids esbuild
    // bundling and preserves real import.meta.url values.
    testTargets.push(...entries.map((file) => path.join("test", file)));
  } else {
    // Node's test runner still needs JS output on Node 20; use an isolated
    // per-run directory so concurrent local runs cannot delete each other's files.
    testOutDir = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-tests-"));
    for (const file of entries) {
      const outFile = path.join(testOutDir, file.replace(/\.ts$/, ".mjs"));
      await build({
        entryPoints: [path.join(testDir, file)],
        outfile: outFile,
        bundle: true,
        platform: "node",
        target: "node20",
        format: "esm",
        sourcemap: "inline",
      });
      testTargets.push(outFile);
    }
  }

  const envConcurrency = Number.parseInt(process.env.UNIVERSAL_FAST_TEST_CONCURRENCY ?? "", 10);
  const hasConcurrency = Number.isInteger(envConcurrency) && envConcurrency > 0;
  const nodeHelp = isBun
    ? ""
    : (spawnSync(process.execPath, ["--help"], { encoding: "utf8" }).stdout ?? "");
  const supportsTestTimeout = nodeHelp.includes("--test-timeout");
  const supportsTestConcurrency = nodeHelp.includes("--test-concurrency");

  const testArgs = isBun
    ? [
        "test",
        "--timeout=20000",
        "--isolate",
        ...(hasConcurrency ? [`--parallel=${envConcurrency}`] : []),
        ...forwardedArgs,
        ...testTargets,
      ]
    : [
        "--test",
        ...(supportsTestTimeout ? ["--test-timeout=20000"] : []),
        ...(supportsTestConcurrency
          ? hasConcurrency
            ? [`--test-concurrency=${envConcurrency}`]
            : !process.env.CI && process.platform === "win32"
              ? ["--test-concurrency=2"]
              : []
          : []),
        ...forwardedArgs,
        ...testTargets,
      ];

  testHome = await fs.mkdtemp(path.join(os.tmpdir(), "universal-fast-test-home-"));
  await fs.writeFile(path.join(testHome, ".gitconfig"), "[safe]\n\tdirectory = *\n", "utf8");
  const testEnv = buildTestEnv(process.env, testHome);

  const res = spawnSync(process.execPath, testArgs, {
    cwd: rootDir,
    env: testEnv,
    stdio: "inherit",
  });
  status = res.status ?? 1;
} finally {
  if (testHome) {
    await fs.rm(testHome, { recursive: true, force: true }).catch(() => {});
  }
  if (testOutDir) {
    await fs.rm(testOutDir, { recursive: true, force: true }).catch(() => {});
  }
}

process.exit(status);
