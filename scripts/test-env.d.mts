export function isDroppedTestEnvKey(key: string): boolean;
export function buildTestEnv(
  baseEnv: NodeJS.ProcessEnv,
  home: string,
  platform?: NodeJS.Platform,
): NodeJS.ProcessEnv;
