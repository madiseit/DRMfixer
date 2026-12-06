import type { Deps } from './deps';
import { discover } from './discover/index';
import type { Browser } from './model';
import { basename, normalize } from './paths';

function isPathInsideDir(filePath: string, dirPath: string, platform: Deps['env']['platform']): boolean {
  const normFile = normalize(filePath, platform);
  const normDir = normalize(dirPath, platform);

  if (platform === 'windows') {
    const f = normFile.toLowerCase();
    const d = normDir.toLowerCase().replace(/\\+$/, '');
    return f === d || f.startsWith(`${d}\\`);
  }

  const d = normDir.replace(/\/+$/, '');
  return normFile === d || normFile.startsWith(`${d}/`);
}

function collectWindowsExeNames(browser: Browser): string[] {
  const seen = new Map<string, string>();
  const add = (raw: string) => {
    const base = basename(raw).trim();
    if (!base) return;
    const withExt = base.toLowerCase().endsWith('.exe') ? base : `${base}.exe`;
    const key = withExt.toLowerCase();
    if (!seen.has(key)) seen.set(key, withExt);
  };

  add(browser.exePath);
  for (const name of browser.processNames) {
    add(name);
  }
  return Array.from(seen.values());
}

interface UnixProcess {
  pid: number;
  path: string;
}

/** Список процессов с полным путём к файлу. На macOS это ps, на Linux читаем /proc/<pid>/exe. */
async function listUnixProcesses(deps: Deps): Promise<UnixProcess[]> {
  const result =
    deps.env.platform === 'linux'
      ? await deps.exec('sh', [
          '-c',
          'for p in /proc/[0-9]*; do e=$(readlink "$p/exe" 2>/dev/null); [ -n "$e" ] && echo "${p#/proc/} $e"; done',
        ])
      : await deps.exec('ps', ['-axo', 'pid=,comm=']);
  if (result.code !== 0) return [];

  const list: UnixProcess[] = [];
  for (const rawLine of result.stdout.split(/\r?\n/)) {
    const match = /^\s*(\d+)\s+(.+)$/.exec(rawLine);
    if (!match) continue;
    const pid = Number.parseInt(match[1], 10);
    if (Number.isInteger(pid) && pid > 0) {
      list.push({ pid, path: match[2].trim().replace(/ \(deleted\)$/, '') });
    }
  }
  return list;
}
async function listMatchingPids(deps: Deps, browser: Browser): Promise<number[]> {
  const pids = new Set<number>();

  if (deps.env.platform === 'windows') {
    const exeNames = collectWindowsExeNames(browser);
    for (const exeName of exeNames) {
      const safeName = exeName.replace(/'/g, "''");
      const cmd = `Get-CimInstance Win32_Process -Filter "Name='${safeName}'" | ForEach-Object { if ($_.ExecutablePath) { "$($_.ProcessId)|$($_.ExecutablePath)" } }`;
      const result = await deps.exec('powershell', ['-NoProfile', '-Command', cmd]);
      if (result.code !== 0) continue;

      for (const rawLine of result.stdout.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        const sep = line.indexOf('|');
        if (sep === -1) continue;
        const pid = Number.parseInt(line.slice(0, sep), 10);
        const procPath = line.slice(sep + 1).trim();
        if (Number.isInteger(pid) && pid > 0 && isPathInsideDir(procPath, browser.installDir, 'windows')) {
          pids.add(pid);
        }
      }
    }
    return Array.from(pids);
  }

  for (const proc of await listUnixProcesses(deps)) {
    if (isPathInsideDir(proc.path, browser.installDir, deps.env.platform)) {
      pids.add(proc.pid);
    }
  }
  return Array.from(pids);
}

export async function isRunning(deps: Deps, browser: Browser): Promise<boolean> {
  if (deps.env.platform === 'windows') {
    const exeNames = collectWindowsExeNames(browser);
    for (const exeName of exeNames) {
      const safeName = exeName.replace(/'/g, "''");
      const cmd = `Get-CimInstance Win32_Process -Filter "Name='${safeName}'" | Select-Object -ExpandProperty ExecutablePath`;
      const result = await deps.exec('powershell', ['-NoProfile', '-Command', cmd]);
      if (result.code !== 0) continue;

      const lines = result.stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      for (const procPath of lines) {
        if (isPathInsideDir(procPath, browser.installDir, 'windows')) {
          return true;
        }
      }
    }
    return false;
  }

  return (await listUnixProcesses(deps)).some((proc) =>
    isPathInsideDir(proc.path, browser.installDir, deps.env.platform),
  );
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** Запускает браузер отдельным процессом (не ждёт его завершения), при желании сразу с адресом. */
export async function launchBrowser(
  deps: Deps,
  target: Browser,
  opts: { url?: string } = {},
): Promise<RestartResult> {
  let res;
  if (deps.env.platform === 'windows') {
    const escapedExe = target.exePath.replace(/'/g, "''");
    const args = opts.url ? ` -ArgumentList '--new-window','${opts.url.replace(/'/g, "''")}'` : '';
    res = await deps.exec('powershell', [
      '-NoProfile',
      '-Command',
      `Start-Process -FilePath '${escapedExe}'${args}`,
    ]);
  } else if (deps.env.platform === 'macos') {
    res = await deps.exec('open', opts.url ? ['-a', target.installDir, opts.url] : ['-a', target.installDir]);
  } else {
    const urlPart = opts.url ? ` --new-window ${shellQuote(opts.url)}` : '';
    res = await deps.exec('sh', [
      '-c',
      `nohup ${shellQuote(target.exePath)}${urlPart} >/dev/null 2>&1 &`,
    ]);
  }
  if (res.code !== 0) {
    return { ok: false, error: res.stderr || `Failed to start ${target.name}` };
  }
  return { ok: true };
}

export interface RestartOptions {
  timeoutMs?: number;
  pollIntervalMs?: number;
}

export interface RestartResult {
  ok: boolean;
  error?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Вежливо закрывает браузер (без принудительного завершения) и ждёт, пока он выйдет. */
async function closeTarget(
  deps: Deps,
  target: Browser,
  opts: RestartOptions = {},
): Promise<RestartResult> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const pollIntervalMs = opts.pollIntervalMs ?? 250;

  const pids = await listMatchingPids(deps, target);
  if (pids.length > 0) {
    for (const pid of pids) {
      if (deps.env.platform === 'windows') {
        await deps.exec('taskkill', ['/PID', String(pid)]);
      } else {
        await deps.exec('kill', [String(pid)]);
      }
    }

    const deadline = deps.now().getTime() + timeoutMs;
    while (await isRunning(deps, target)) {
      if (deps.now().getTime() >= deadline) {
        return {
          ok: false,
          error: `${target.name} did not close within ${Math.round(timeoutMs / 1000)}s`,
        };
      }
      await sleep(pollIntervalMs);
    }
  }
  return { ok: true };
}

export async function closeBrowser(
  deps: Deps,
  target: Browser,
  opts: RestartOptions = {},
): Promise<RestartResult> {
  return closeTarget(deps, target, opts);
}

export async function restartBrowser(
  deps: Deps,
  targetId: string,
  opts: RestartOptions = {},
): Promise<RestartResult> {
  const browsers = await discover(deps);
  const target = browsers.find((b) => b.id === targetId);
  if (!target) {
    return { ok: false, error: `Browser "${targetId}" not found` };
  }

  const closed = await closeTarget(deps, target, opts);
  if (!closed.ok) return closed;

  return launchBrowser(deps, target);
}
