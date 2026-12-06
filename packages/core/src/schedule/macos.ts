import { loadConfig } from '../config';
import type { Deps } from '../deps';
import { dirname, join } from '../paths';
import type { ScheduleInstallOptions, ScheduleStatus } from './windows';

export const MACOS_LAUNCHD_LABEL = 'com.madiseit.drmfixer.repair';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function macosPlistPath(deps: Deps): string {
  return join(deps.env.homeDir, 'Library', 'LaunchAgents', `${MACOS_LAUNCHD_LABEL}.plist`);
}

export function buildLaunchdPlist(exePath: string, intervalHours: number): string {
  const seconds = Math.max(3600, Math.round(intervalHours * 3600));
  const args = [exePath, '--headless', 'repair', '--all', '--quiet']
    .map((a) => `    <string>${escapeXml(a)}</string>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${MACOS_LAUNCHD_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
${args}
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>StartInterval</key>
  <integer>${seconds}</integer>
  <key>ProcessType</key>
  <string>Background</string>
</dict>
</plist>
`;
}

async function currentUid(deps: Deps): Promise<string> {
  const res = await deps.exec('id', ['-u']);
  const uid = res.stdout.trim();
  if (res.code !== 0 || !/^\d+$/.test(uid)) {
    throw new Error(res.stderr || 'Cannot determine user id');
  }
  return uid;
}

export async function installScheduleMacos(
  deps: Deps,
  opts: ScheduleInstallOptions,
): Promise<void> {
  const cfg = await loadConfig(deps);
  const intervalHours = opts.intervalHours ?? cfg.settings.intervalHours ?? 168;
  const plistPath = macosPlistPath(deps);
  const uid = await currentUid(deps);

  await deps.fs.mkdir(dirname(plistPath, 'macos'));
  await deps.fs.writeFile(plistPath, buildLaunchdPlist(opts.exePath, intervalHours));

  // Если задача уже загружена, сначала выгружаем (ошибку «не загружена» игнорируем).
  await deps.exec('launchctl', ['bootout', `gui/${uid}/${MACOS_LAUNCHD_LABEL}`]);
  const res = await deps.exec('launchctl', ['bootstrap', `gui/${uid}`, plistPath]);
  if (res.code !== 0) {
    throw new Error(res.stderr || res.stdout || `launchctl bootstrap exited with code ${res.code}`);
  }
}

export async function removeScheduleMacos(deps: Deps): Promise<void> {
  try {
    const uid = await currentUid(deps);
    await deps.exec('launchctl', ['bootout', `gui/${uid}/${MACOS_LAUNCHD_LABEL}`]);
  } catch {
    // не загружена или нет uid: просто удаляем файл
  }
  await deps.fs.remove(macosPlistPath(deps));
}

export async function statusScheduleMacos(deps: Deps): Promise<ScheduleStatus> {
  try {
    const uid = await currentUid(deps);
    const res = await deps.exec('launchctl', ['print', `gui/${uid}/${MACOS_LAUNCHD_LABEL}`]);
    return res.code === 0 ? { installed: true, status: 'Loaded' } : { installed: false };
  } catch {
    return { installed: false };
  }
}
