import { describe, expect, it } from 'vitest';
import type { Browser } from '../src/model';
import { isRunning, restartBrowser } from '../src';
import { createMemDeps } from './helpers/memDeps';

const chromeBrowser: Browser = {
  id: 'chrome',
  name: 'Google Chrome',
  engine: 'chromium',
  exePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  installDir: 'C:\\Program Files\\Google\\Chrome\\Application',
  arch: 'x64',
  processNames: ['chrome.exe'],
};

const heliumBrowser: Browser = {
  id: 'helium',
  name: 'Helium',
  engine: 'chromium',
  exePath: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe',
  installDir: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application',
  arch: 'x64',
  processNames: ['chrome.exe'],
};

describe('process.isRunning', () => {
  it('distinguishes Chrome from Helium even though both use chrome.exe', async () => {
    const deps = createMemDeps({
      platform: 'windows',
      exec: async (cmd, args) => {
        if (cmd === 'powershell' && args.join(' ').includes("Name='chrome.exe'")) {
          return {
            code: 0,
            stdout: 'c:\\program files\\google\\chrome\\application\\chrome.exe\r\n',
            stderr: '',
          };
        }
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    expect(await isRunning(deps, chromeBrowser)).toBe(true);
    expect(await isRunning(deps, heliumBrowser)).toBe(false);
  });

  it('matches full paths on macOS/Linux via ps -axo comm=', async () => {
    const linuxChrome: Browser = {
      id: 'chrome',
      name: 'Google Chrome',
      engine: 'chromium',
      exePath: '/opt/google/chrome/chrome',
      installDir: '/opt/google/chrome',
      arch: 'x64',
      processNames: ['chrome'],
    };
    const linuxChromium: Browser = {
      id: 'chromium',
      name: 'Chromium',
      engine: 'chromium',
      exePath: '/usr/bin/chromium',
      installDir: '/usr/lib/chromium',
      arch: 'x64',
      processNames: ['chromium'],
    };

    const deps = createMemDeps({
      platform: 'linux',
      exec: async (cmd) => {
        if (cmd === 'sh') {
          return {
            code: 0,
            stdout: '11 /opt/google/chrome/chrome\n12 /usr/bin/bash\n',
            stderr: '',
          };
        }
        return { code: 1, stdout: '', stderr: '' };
      },
    });

    expect(await isRunning(deps, linuxChrome)).toBe(true);
    expect(await isRunning(deps, linuxChromium)).toBe(false);
  });

  it('restartBrowser gracefully closes only target PIDs (no /F) and relaunches', async () => {
    let heliumRunning = true;
    const killedPids: string[] = [];
    const launchedCmds: string[] = [];

    const pe = new Uint8Array(0xa4);
    const view = new DataView(pe.buffer);
    pe[0] = 0x4d;
    pe[1] = 0x5a;
    view.setUint32(0x3c, 0x80, true);
    pe[0x80] = 0x50;
    pe[0x81] = 0x45;
    view.setUint16(0x84, 0x8664, true);

    const deps = createMemDeps({
      platform: 'windows',
      files: {
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe': pe,
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll': pe,
      },
      exec: async (cmd, args) => {
        const joined = args.join(' ');
        if (cmd === 'powershell' && joined.includes('ProcessId')) {
          return {
            code: 0,
            stdout: [
              '101|C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
              '202|C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe',
            ].join('\r\n'),
            stderr: '',
          };
        }
        if (cmd === 'taskkill') {
          expect(args).not.toContain('/F');
          killedPids.push(args[1]);
          if (args[1] === '202') heliumRunning = false;
          return { code: 0, stdout: '', stderr: '' };
        }
        if (cmd === 'powershell' && joined.includes('Select-Object -ExpandProperty ExecutablePath')) {
          return {
            code: 0,
            stdout: heliumRunning
              ? 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe\r\n'
              : 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe\r\n',
            stderr: '',
          };
        }
        if (cmd === 'powershell' && joined.includes('Start-Process')) {
          launchedCmds.push(joined);
          return { code: 0, stdout: '', stderr: '' };
        }
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    const res = await restartBrowser(deps, 'helium', { timeoutMs: 200, pollIntervalMs: 10 });
    expect(res).toEqual({ ok: true });
    expect(killedPids).toEqual(['202']);
    expect(launchedCmds).toHaveLength(1);
    expect(launchedCmds[0]).toContain('Helium\\Application\\chrome.exe');
  });

  it('restartBrowser returns error if browser does not close in time without force-killing', async () => {
    let nowMs = 1_000_000;
    const pe = new Uint8Array(0xa4);
    const view = new DataView(pe.buffer);
    pe[0] = 0x4d;
    pe[1] = 0x5a;
    view.setUint32(0x3c, 0x80, true);
    pe[0x80] = 0x50;
    pe[0x81] = 0x45;
    view.setUint16(0x84, 0x8664, true);

    const deps = createMemDeps({
      platform: 'windows',
      now: () => {
        nowMs += 50;
        return new Date(nowMs);
      },
      files: {
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe': pe,
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll': pe,
      },
      exec: async (cmd, args) => {
        const joined = args.join(' ');
        if (cmd === 'powershell' && joined.includes('ProcessId')) {
          return {
            code: 0,
            stdout: '303|C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe\r\n',
            stderr: '',
          };
        }
        if (cmd === 'taskkill') {
          expect(args).not.toContain('/F');
          return { code: 0, stdout: '', stderr: '' };
        }
        if (cmd === 'powershell' && joined.includes('Select-Object -ExpandProperty ExecutablePath')) {
          return {
            code: 0,
            stdout: 'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe\r\n',
            stderr: '',
          };
        }
        return { code: 0, stdout: '', stderr: '' };
      },
    });

    const res = await restartBrowser(deps, 'helium', { timeoutMs: 80, pollIntervalMs: 5 });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('did not close');
  });
});
