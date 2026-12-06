import type { Deps } from './deps';

export type Platform = Deps['env']['platform'];

const DRIVE_RE = /^([A-Za-z]:)(.*)$/;
const UNC_RE = /^(?:\\\\|\/\/)([^\\/]+)[\\/]([^\\/]+)(.*)$/;

function detectWindows(p: string, platform?: Platform): boolean {
  if (platform !== undefined) {
    return platform === 'windows';
  }
  return DRIVE_RE.test(p) || p.startsWith('\\\\') || p.includes('\\');
}

function splitSegments(rest: string): string[] {
  return rest.split(/[\\/]+/).filter((s) => s.length > 0 && s !== '.');
}

function resolveSegments(segments: string[], isAbsolute: boolean): string[] {
  const out: string[] = [];
  for (const seg of segments) {
    if (seg === '..') {
      if (out.length > 0 && out[out.length - 1] !== '..') {
        out.pop();
      } else if (!isAbsolute) {
        out.push('..');
      }
    } else {
      out.push(seg);
    }
  }
  return out;
}

export function normalize(p: string, platform?: Platform): string {
  if (p === '') return '.';

  const isWin = detectWindows(p, platform);
  const sep = isWin ? '\\' : '/';

  const uncMatch = isWin ? UNC_RE.exec(p) : null;
  if (uncMatch) {
    const [, host, share, rest] = uncMatch;
    const resolved = resolveSegments(splitSegments(rest), true);
    const base = `\\\\${host}\\${share}`;
    return resolved.length > 0 ? `${base}\\${resolved.join('\\')}` : base;
  }

  const driveMatch = DRIVE_RE.exec(p);
  if (driveMatch) {
    const [, drive, rest] = driveMatch;
    const isAbs = rest.startsWith('\\') || rest.startsWith('/');
    const resolved = resolveSegments(splitSegments(rest), isAbs);
    if (isAbs) {
      return `${drive}${sep}${resolved.join(sep)}`;
    }
    return resolved.length > 0 ? `${drive}${resolved.join(sep)}` : `${drive}.`;
  }

  if (p.startsWith('/') || p.startsWith('\\')) {
    const resolved = resolveSegments(splitSegments(p), true);
    return `${sep}${resolved.join(sep)}`;
  }

  const resolved = resolveSegments(splitSegments(p), false);
  return resolved.length > 0 ? resolved.join(sep) : '.';
}

export function join(...parts: string[]): string {
  const nonEmpty = parts.filter((p) => p.length > 0);
  if (nonEmpty.length === 0) return '.';

  const isWin = nonEmpty.some((p) => detectWindows(p));
  const sep = isWin ? '\\' : '/';

  let combined = nonEmpty[0];
  for (let i = 1; i < nonEmpty.length; i++) {
    const part = nonEmpty[i];
    const hasTrailing = combined.endsWith('/') || combined.endsWith('\\');
    const hasLeading = part.startsWith('/') || part.startsWith('\\');
    if (hasTrailing && hasLeading) {
      combined += part.slice(1);
    } else if (hasTrailing || hasLeading) {
      combined += part;
    } else {
      combined += sep + part;
    }
  }

  return normalize(combined, isWin ? 'windows' : undefined);
}

export function joinFor(platform: Platform, ...parts: string[]): string {
  const nonEmpty = parts.filter((p) => p.length > 0);
  if (nonEmpty.length === 0) return '.';
  const sep = platform === 'windows' ? '\\' : '/';
  return normalize(nonEmpty.join(sep), platform);
}

export function dirname(p: string, platform?: Platform): string {
  const isWin = detectWindows(p, platform);
  const sep = isWin ? '\\' : '/';
  const norm = normalize(p, platform);

  const uncMatch = isWin ? UNC_RE.exec(norm) : null;
  if (uncMatch) {
    const [, host, share, rest] = uncMatch;
    const base = `\\\\${host}\\${share}`;
    if (!rest || rest === '\\') return base;
    const idx = norm.lastIndexOf('\\');
    return idx <= base.length ? base : norm.slice(0, idx);
  }

  const driveMatch = DRIVE_RE.exec(norm);
  if (driveMatch) {
    const [, drive, rest] = driveMatch;
    if (rest === '' || rest === sep || rest === '.') {
      return rest === '.' ? `${drive}.` : `${drive}${sep}`;
    }
    const idx = rest.lastIndexOf(sep);
    if (idx === -1) return `${drive}.`;
    if (idx === 0) return `${drive}${sep}`;
    return `${drive}${rest.slice(0, idx)}`;
  }

  if (norm === sep) return sep;
  if (norm === '.') return '.';

  const idx = norm.lastIndexOf(sep);
  if (idx === -1) return '.';
  if (idx === 0) return sep;
  return norm.slice(0, idx);
}

export function basename(p: string, ext?: string): string {
  if (p === '') return '';
  const norm = normalize(p);

  const uncMatch = UNC_RE.exec(norm);
  if (uncMatch && (!uncMatch[3] || uncMatch[3] === '\\')) {
    return '';
  }

  const driveMatch = DRIVE_RE.exec(norm);
  if (driveMatch && (driveMatch[2] === '\\' || driveMatch[2] === '/' || driveMatch[2] === '.')) {
    return '';
  }

  if (norm === '/' || norm === '\\') return '';

  const lastSlash = Math.max(norm.lastIndexOf('/'), norm.lastIndexOf('\\'));
  let base = lastSlash === -1 ? norm : norm.slice(lastSlash + 1);
  if (driveMatch && lastSlash === -1) {
    base = driveMatch[2];
  }

  if (ext && base.endsWith(ext) && base.length > ext.length) {
    return base.slice(0, base.length - ext.length);
  }
  return base;
}

export function expandPath(p: string, env: Deps['env']): string {
  let result = p;

  if (result === '~') {
    result = env.homeDir;
  } else if (result.startsWith('~/') || result.startsWith('~\\')) {
    result = joinFor(env.platform, env.homeDir, result.slice(2));
  }

  result = result.replace(/%([^%]+)%/g, (full, name: string) => {
    const val = env.get(name);
    return val !== undefined ? val : full;
  });

  return normalize(result, env.platform);
}
