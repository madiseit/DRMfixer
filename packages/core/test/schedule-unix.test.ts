import { describe, expect, it } from 'vitest';
import { schedule } from '../src';
import { buildLaunchdPlist } from '../src/schedule/macos';
import { buildSystemdTimer } from '../src/schedule/linux';
import { createMemDeps } from './helpers/memDeps';

describe('schedule on macOS (launchd)', () => {
  it('writes a LaunchAgent plist with the repair command and loads it', async () => {
    const calls: string[] = [];
    const deps = createMemDeps({
      platform: 'macos',
      exec: async (cmd, args) => {
        calls.push(`${cmd} ${args.join(' ')}`);
        if (cmd === 'id') return { code: 0, stdout: '501\n', stderr: '' };
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    await schedule.install(deps, {
      exePath: '/Applications/DRMfixer.app/Contents/MacOS/DRMfixer',
      intervalHours: 168,
    });

    const plist = await deps.fs.readText(
      '/Users/testuser/Library/LaunchAgents/com.madiseit.drmfixer.repair.plist',
    );
    expect(plist).toContain('<string>--headless</string>');
    expect(plist).toContain('<integer>604800</integer>');
    expect(plist).toContain('<key>RunAtLoad</key>');
    expect(calls.some((c) => c.startsWith('launchctl bootstrap gui/501'))).toBe(true);

    await schedule.remove(deps);
    expect(
      await deps.fs.exists('/Users/testuser/Library/LaunchAgents/com.madiseit.drmfixer.repair.plist'),
    ).toBe(false);
  });

  it('escapes XML in the executable path', () => {
    expect(buildLaunchdPlist('/Apps/A&B/x', 24)).toContain('A&amp;B');
  });
});

describe('schedule on Linux (systemd user timer, autostart fallback)', () => {
  it('installs a user timer when systemd is available', async () => {
    const calls: string[] = [];
    const deps = createMemDeps({
      platform: 'linux',
      exec: async (cmd, args) => {
        calls.push(`${cmd} ${args.join(' ')}`);
        return { code: 0, stdout: 'enabled\n', stderr: '' };
      },
    });

    await schedule.install(deps, { exePath: '/home/testuser/My Apps/DRMfixer', intervalHours: 168 });

    const service = await deps.fs.readText(
      '/home/testuser/.config/systemd/user/drmfixer-repair.service',
    );
    expect(service).toContain('ExecStart="/home/testuser/My Apps/DRMfixer" --headless repair --all --quiet');
    const timer = await deps.fs.readText('/home/testuser/.config/systemd/user/drmfixer-repair.timer');
    expect(timer).toContain('OnUnitActiveSec=168h');
    expect(calls).toContain('systemctl --user enable --now drmfixer-repair.timer');
    expect((await schedule.status(deps)).installed).toBe(true);
  });

  it('falls back to a desktop autostart entry without systemd', async () => {
    const deps = createMemDeps({
      platform: 'linux',
      exec: async () => ({ code: 127, stdout: '', stderr: 'not found' }),
    });

    await schedule.install(deps, { exePath: '/opt/drmfixer/DRMfixer' });
    expect(await deps.fs.exists('/home/testuser/.config/autostart/drmfixer.desktop')).toBe(true);
    expect((await schedule.status(deps)).installed).toBe(true);

    await schedule.remove(deps);
    expect((await schedule.status(deps)).installed).toBe(false);
  });

  it('timer interval is never shorter than one hour', () => {
    expect(buildSystemdTimer(0.1)).toContain('OnUnitActiveSec=1h');
  });
});
