import { describe, expect, it } from 'vitest';
import { buildTaskXml, parseSchtasksCsv, schedule, WINDOWS_TASK_NAME } from '../src';
import { createMemDeps } from './helpers/memDeps';

describe('schedule', () => {
  it('builds valid Windows Task Scheduler XML with LeastPrivilege and PT168H', () => {
    const deps = createMemDeps({
      platform: 'windows',
      now: new Date('2026-12-06T06:00:00.000Z'),
    });

    const xml = buildTaskXml(deps, {
      exePath: 'C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\DRMfixer.exe',
      intervalHours: 168,
    });

    expect(xml).toContain('<LogonTrigger>');
    expect(xml).toContain('<Interval>PT168H</Interval>');
    expect(xml).toContain('<RunLevel>LeastPrivilege</RunLevel>');
    expect(xml).toContain('<StartWhenAvailable>true</StartWhenAvailable>');
    expect(xml).toContain('<DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>');
    expect(xml).toContain('<ExecutionTimeLimit>PT5M</ExecutionTimeLimit>');
    expect(xml).toContain(
      '<Command>C:\\Users\\TestUser\\AppData\\Local\\DRMfixer\\DRMfixer.exe</Command>',
    );
    expect(xml).toContain('<Arguments>--headless repair --all --quiet</Arguments>');
  });

  it('installs, queries CSV status, and removes Windows scheduled task', async () => {
    let installed = false;
    let capturedXml = '';
    const deps = createMemDeps({
      platform: 'windows',
      exec: async (cmd, args) => {
        if (cmd !== 'powershell') return { code: 1, stdout: '', stderr: '' };
        const joined = args.join(' ');
        if (joined.includes('schtasks /Create')) {
          expect(joined).toContain(WINDOWS_TASK_NAME);
          const match = /\/XML '([^']+)'/.exec(joined);
          const xmlPath = match?.[1] ?? '';
          capturedXml = await deps.fs.readText(xmlPath);
          installed = true;
          return { code: 0, stdout: 'SUCCESS', stderr: '' };
        }
        if (joined.includes('schtasks /Query')) {
          if (!installed) return { code: 1, stdout: '', stderr: 'ERROR: The system cannot find the file specified.' };
          return {
            code: 0,
            stdout: '"\\DRMfixer\\Repair","07.12.2026 11:00:00","Ready"\r\n',
            stderr: '',
          };
        }
        if (joined.includes('schtasks /Delete')) {
          installed = false;
          return { code: 0, stdout: 'SUCCESS', stderr: '' };
        }
        return { code: 1, stdout: '', stderr: '' };
      },
    });

    expect(await schedule.status(deps)).toEqual({ installed: false });

    await schedule.install(deps, {
      exePath: 'C:\\Program Files\\DRMfixer\\DRMfixer.exe',
      intervalHours: 168,
    });
    expect(installed).toBe(true);
    expect(capturedXml).toContain('<Interval>PT168H</Interval>');

    // Temp XML should be cleaned up
    const dirEntries = await deps.fs.readDir(`${deps.env.appDataDir}\\DRMfixer`);
    expect(dirEntries.some((e) => e.name.endsWith('.xml'))).toBe(false);

    expect(await schedule.status(deps)).toEqual({
      installed: true,
      nextRunTime: '07.12.2026 11:00:00',
      status: 'Ready',
    });

    await schedule.remove(deps);
    expect(await schedule.status(deps)).toEqual({ installed: false });
  });

  it('parses schtasks CSV with optional header row', () => {
    const withHeader = [
      '"TaskName","Next Run Time","Status"',
      '"\\DRMfixer\\Repair","N/A","Disabled"',
    ].join('\r\n');
    expect(parseSchtasksCsv(withHeader)).toEqual({
      installed: true,
      nextRunTime: 'N/A',
      status: 'Disabled',
    });
    expect(parseSchtasksCsv('')).toEqual({ installed: false });
  });

  it('reports not installed on macOS and Linux when nothing is set up', async () => {
    const macDeps = createMemDeps({ platform: 'macos' });
    const linuxDeps = createMemDeps({ platform: 'linux' });

    expect((await schedule.status(macDeps)).installed).toBe(false);
    expect((await schedule.status(linuxDeps)).installed).toBe(false);
    await expect(schedule.remove(linuxDeps)).resolves.toBeUndefined();
  });
});
