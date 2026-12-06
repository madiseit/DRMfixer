export type VersionTuple = [number, number, number, number];

const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/;

export function parseVersion(version: string): VersionTuple | null {
  const match = VERSION_RE.exec(version);
  if (!match) return null;

  const parts: VersionTuple = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
  ];

  if (parts.some((n) => !Number.isSafeInteger(n) || n < 0)) {
    return null;
  }

  return parts;
}

export function isVersionDirName(name: string): boolean {
  return parseVersion(name) !== null;
}

export function compareVersions(a: string | VersionTuple, b: string | VersionTuple): number {
  const ta = typeof a === 'string' ? parseVersion(a) : a;
  if (!ta) {
    throw new Error(`Invalid version: ${String(a)}`);
  }
  const tb = typeof b === 'string' ? parseVersion(b) : b;
  if (!tb) {
    throw new Error(`Invalid version: ${String(b)}`);
  }

  for (let i = 0; i < 4; i++) {
    if (ta[i] < tb[i]) return -1;
    if (ta[i] > tb[i]) return 1;
  }
  return 0;
}
