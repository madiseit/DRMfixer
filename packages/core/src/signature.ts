import { sha256 } from './cdm';
import type { Deps } from './deps';
import { join } from './paths';

export type SignatureStatus = 'valid' | 'unsigned-platform' | 'invalid';

export interface SignatureCheck {
  ok: boolean;
  signature: SignatureStatus;
  subject?: string;
  reason?: string;
}

const memoryCaches = new WeakMap<Deps, Map<string, SignatureCheck>>();

function getMemoryCache(deps: Deps): Map<string, SignatureCheck> {
  let cache = memoryCaches.get(deps);
  if (!cache) {
    cache = new Map<string, SignatureCheck>();
    memoryCaches.set(deps, cache);
  }
  return cache;
}

function signaturesCachePath(deps: Deps): string {
  return join(deps.env.appDataDir, 'DRMfixer', 'signatures.json');
}

async function readDiskCache(deps: Deps): Promise<Record<string, SignatureCheck>> {
  const path = signaturesCachePath(deps);
  if (!(await deps.fs.exists(path))) return {};
  try {
    const parsed: unknown = JSON.parse(await deps.fs.readText(path));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, SignatureCheck>;
    }
  } catch {
    // ignore corrupt cache
  }
  return {};
}

async function writeDiskCache(
  deps: Deps,
  cache: Record<string, SignatureCheck>,
): Promise<void> {
  const dir = join(deps.env.appDataDir, 'DRMfixer');
  const path = signaturesCachePath(deps);
  try {
    await deps.fs.mkdir(dir);
    await deps.fs.writeFile(path, JSON.stringify(cache, null, 2));
  } catch {
    // best-effort cache write
  }
}

export async function verifySignature(
  deps: Deps,
  filePath: string,
): Promise<SignatureCheck> {
  const hash = await sha256(deps, filePath);
  const mem = getMemoryCache(deps);
  const cached = mem.get(hash);
  if (cached) return cached;

  const diskCache = await readDiskCache(deps);
  if (diskCache[hash]) {
    mem.set(hash, diskCache[hash]);
    return diskCache[hash];
  }

  let result: SignatureCheck;

  if (deps.env.platform === 'linux') {
    result = { ok: true, signature: 'unsigned-platform' };
  } else if (deps.env.platform === 'macos') {
    const execRes = await deps.exec('codesign', ['-dv', '--verbose=2', filePath]);
    const combined = `${execRes.stdout}\n${execRes.stderr}`;
    if (execRes.code === 0 && combined.includes('TeamIdentifier=EQHXZ8M8AV')) {
      result = { ok: true, signature: 'valid', subject: 'EQHXZ8M8AV' };
    } else {
      result = { ok: false, signature: 'invalid', reason: 'signature' };
    }
  } else {
    const escaped = filePath.replace(/'/g, "''");
    const psCmd = `Get-AuthenticodeSignature -LiteralPath '${escaped}' | Select-Object Status, @{n='Subject';e={$_.SignerCertificate.Subject}} | ConvertTo-Json -Compress`;
    const execRes = await deps.exec('powershell', ['-NoProfile', '-Command', psCmd]);

    let valid = false;
    let subject: string | undefined;

    if (execRes.code === 0 && execRes.stdout.trim().length > 0) {
      try {
        const parsed = JSON.parse(execRes.stdout.trim()) as {
          Status?: unknown;
          Subject?: unknown;
        };
        const statusValid = parsed.Status === 0 || parsed.Status === 'Valid';
        const subj = typeof parsed.Subject === 'string' ? parsed.Subject : '';
        if (statusValid && subj.includes('O=Google LLC')) {
          valid = true;
          subject = subj;
        }
      } catch {
        valid = false;
      }
    }

    result = valid
      ? { ok: true, signature: 'valid', subject }
      : { ok: false, signature: 'invalid', reason: 'signature' };
  }

  mem.set(hash, result);
  diskCache[hash] = result;
  await writeDiskCache(deps, diskCache);
  return result;
}
