import { loadConfig } from '../config';
import type { Deps } from '../deps';
import { join } from '../paths';
import type { ScheduleInstallOptions, ScheduleStatus } from './windows';

export const LINUX_UNIT_NAME = 'drmfixer-repair';

function xdgConfigDir(deps: Deps): string {
  return deps.env.get('XDG_CONFIG_HOME') || join(deps.env.homeDir, '.config');
}

export function linuxUnitPaths(deps: Deps): { service: string; timer: string; autostart: string } {
  const config = xdgConfigDir(deps);
  return {
    service: join(config, 'systemd', 'user', `${LINUX_UNIT_NAME}.service`),
    timer: join(config, 'systemd', 'user', `${LINUX_UNIT_NAME}.timer`),
    autostart: join(config, 'autostart', 'drmfixer.desktop'),
  };
}

function quoteExec(exePath: string): string {
  return /\s/.test(exePath) ? `"${exePath.replace(/"/g, '\\"')}"` : exePath;
}

export function buildSystemdService(exePath: string): string {
  return `[Unit]
Description=DRMfixer: repair protected video support

[Service]
Type=oneshot
ExecStart=${quoteExec(exePath)} --headless repair --all --quiet
`;
}

export function buildSystemdTimer(intervalHours: number): string {
  const hours = Math.max(1, Math.round(intervalHours));
  return `[Unit]
Description=DRMfixer: check at sign-in and periodically

[Timer]
OnStartupSec=2min
OnUnitActiveSec=${hours}h
Persistent=true

[Install]
WantedBy=timers.target
`;
}

export function buildAutostartDesktop(exePath: string): string {
  return `[Desktop Entry]
Type=Application
Name=DRMfixer
Exec=${quoteExec(exePath)} --headless repair --all --quiet
X-GNOME-Autostart-enabled=true
NoDisplay=true
`;
}

async function hasSystemdUser(deps: Deps): Promise<boolean> {
  const res = await deps.exec('systemctl', ['--user', '--version']);
  return res.code === 0;
}

export async function installScheduleLinux(
  deps: Deps,
  opts: ScheduleInstallOptions,
): Promise<void> {
  const cfg = await loadConfig(deps);
  const intervalHours = opts.intervalHours ?? cfg.settings.intervalHours ?? 168;
  const paths = linuxUnitPaths(deps);

  if (await hasSystemdUser(deps)) {
    await deps.fs.mkdir(join(xdgConfigDir(deps), 'systemd', 'user'));
    await deps.fs.writeFile(paths.service, buildSystemdService(opts.exePath));
    await deps.fs.writeFile(paths.timer, buildSystemdTimer(intervalHours));
    await deps.exec('systemctl', ['--user', 'daemon-reload']);
    const res = await deps.exec('systemctl', [
      '--user',
      'enable',
      '--now',
      `${LINUX_UNIT_NAME}.timer`,
    ]);
    if (res.code !== 0) {
      throw new Error(res.stderr || res.stdout || `systemctl enable exited with code ${res.code}`);
    }
    return;
  }

  // Без systemd: запуск проверки при входе через автозапуск рабочего стола.
  await deps.fs.mkdir(join(xdgConfigDir(deps), 'autostart'));
  await deps.fs.writeFile(paths.autostart, buildAutostartDesktop(opts.exePath));
}

export async function removeScheduleLinux(deps: Deps): Promise<void> {
  const paths = linuxUnitPaths(deps);
  if (await hasSystemdUser(deps)) {
    await deps.exec('systemctl', ['--user', 'disable', '--now', `${LINUX_UNIT_NAME}.timer`]);
  }
  await deps.fs.remove(paths.service);
  await deps.fs.remove(paths.timer);
  await deps.fs.remove(paths.autostart);
  if (await hasSystemdUser(deps)) {
    await deps.exec('systemctl', ['--user', 'daemon-reload']);
  }
}

export async function statusScheduleLinux(deps: Deps): Promise<ScheduleStatus> {
  const paths = linuxUnitPaths(deps);
  if (await hasSystemdUser(deps)) {
    const res = await deps.exec('systemctl', ['--user', 'is-enabled', `${LINUX_UNIT_NAME}.timer`]);
    if (res.code === 0) return { installed: true, status: res.stdout.trim() || 'enabled' };
  }
  if (await deps.fs.exists(paths.autostart)) return { installed: true, status: 'autostart' };
  return { installed: false };
}
