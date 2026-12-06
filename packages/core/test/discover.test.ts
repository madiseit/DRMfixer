import { describe, expect, it } from 'vitest';
import { addCustom, discover, discoverWindows } from '../src/discover';
import { createMemDeps } from './helpers/memDeps';

function makePeExe(machine: number): Uint8Array {
  const buf = new Uint8Array(0xa0);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  view.setUint32(0x3c, 0x80, true);
  buf[0x80] = 0x50;
  buf[0x81] = 0x45;
  view.setUint16(0x84, machine, true);
  return buf;
}

const PE_X64 = makePeExe(0x8664);
const PE_X86 = makePeExe(0x014c);
const PE_ARM64 = makePeExe(0xaa64);

const REG_HKLM_OUTPUT = `
HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\Google Chrome\\shell\\open\\command
    (Default)    REG_SZ    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"

HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\Firefox-Zen
    (Default)    REG_SZ    Zen Browser

HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\Firefox-Zen\\shell\\open\\command
    (Default)    REG_SZ    "C:\\Program Files\\Zen Browser\\zen.exe"
`;

const REG_HKCU_OUTPUT = `
HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\MyFork.ABC
    (Default)    REG_SZ    MyFork

HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\MyFork.ABC\\Capabilities
    ApplicationName    REG_SZ    MyFork Browser

HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\MyFork.ABC\\shell\\open\\command
    (Default)    REG_SZ    "C:\\Users\\TestUser\\AppData\\Local\\MyFork\\Application\\myfork.exe" --flag
`;

describe('discover', () => {
  it('discovers Chrome, Helium, Opera, and unlisted Chromium from registry', async () => {
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        // Chrome with two versions -> should pick 158.0.8127.91
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe': PE_X64,
        'C:\\Program Files\\Google\\Chrome\\Application\\157.0.9.0\\chrome.dll': PE_X64,
        'C:\\Program Files\\Google\\Chrome\\Application\\158.0.8127.91\\chrome.dll': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\Google\\Chrome\\User Data\\Local State': '{}',

        // Helium
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\Application\\0.22.6.1\\chrome.dll':
          PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data\\Local State': '{}',

        // Opera (version in <installDir>\<ver>)
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Opera\\114.0.5282.154\\opera.exe': PE_X86,
        'C:\\Users\\TestUser\\AppData\\Roaming\\Opera Software\\Opera Stable\\Preferences': '{}',

        // Non-Chromium in registry (Zen) -> must be ignored
        'C:\\Program Files\\Zen Browser\\zen.exe': PE_X64,

        // Unlisted Chromium fork in HKCU registry -> must be discovered as custom:*
        'C:\\Users\\TestUser\\AppData\\Local\\MyFork\\Application\\myfork.exe': PE_ARM64,
        'C:\\Users\\TestUser\\AppData\\Local\\MyFork\\Application\\2.1.0.5\\chrome.dll': PE_ARM64,
        'C:\\Users\\TestUser\\AppData\\Local\\MyFork\\User Data\\Local State': '{}',
      },
      exec: async (cmd, args) => {
        if (cmd === 'reg' && args[0] === 'query') {
          if (args[1].startsWith('HKLM\\')) {
            return { code: 0, stdout: REG_HKLM_OUTPUT, stderr: '' };
          }
          if (args[1].startsWith('HKCU\\')) {
            return { code: 0, stdout: REG_HKCU_OUTPUT, stderr: '' };
          }
        }
        return { code: 1, stdout: '', stderr: 'not found' };
      },
    });

    const browsers = await discoverWindows(deps);

    const chrome = browsers.find((b) => b.id === 'chrome');
    expect(chrome).toBeDefined();
    expect(chrome?.version).toBe('158.0.8127.91');
    expect(chrome?.arch).toBe('x64');
    expect(chrome?.userDataDir).toBe(
      'C:\\Users\\TestUser\\AppData\\Local\\Google\\Chrome\\User Data',
    );

    const helium = browsers.find((b) => b.id === 'helium');
    expect(helium).toBeDefined();
    expect(helium?.version).toBe('0.22.6.1');
    expect(helium?.arch).toBe('x64');
    expect(helium?.userDataDir).toBe(
      'C:\\Users\\TestUser\\AppData\\Local\\imput\\Helium\\User Data',
    );

    const opera = browsers.find((b) => b.id === 'opera');
    expect(opera).toBeDefined();
    expect(opera?.version).toBe('114.0.5282.154');
    expect(opera?.arch).toBe('x86');
    expect(opera?.userDataDir).toBe(
      'C:\\Users\\TestUser\\AppData\\Roaming\\Opera Software\\Opera Stable',
    );

    // Chrome should not be duplicated from registry
    expect(browsers.filter((b) => b.exePath.toLowerCase().includes('google\\chrome'))).toHaveLength(
      1,
    );

    // Zen must not appear
    expect(browsers.some((b) => b.name.includes('Zen'))).toBe(false);

    // MyFork from HKCU must appear as custom:*
    const myFork = browsers.find((b) => b.name === 'MyFork Browser');
    expect(myFork).toBeDefined();
    expect(myFork?.id.startsWith('custom:')).toBe(true);
    expect(myFork?.arch).toBe('arm64');
    expect(myFork?.version).toBe('2.1.0.5');
    expect(myFork?.userDataDir).toBe('C:\\Users\\TestUser\\AppData\\Local\\MyFork\\User Data');
  });

  it('находит форк Chromium без версионной папки и без chrome.dll', async () => {
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        'C:\\Users\\TestUser\\AppData\\Local\\SolBrowser\\current\\sol.exe': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\SolBrowser\\current\\chrome_elf.dll': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\SolBrowser\\current\\icudtl.dat': 'x',
        'C:\\Users\\TestUser\\AppData\\Local\\Sol\\User Data\\Local State': '{}',
      },
      exec: async (cmd, args) => {
        if (cmd === 'reg' && args[1].startsWith('HKCU\\')) {
          return {
            code: 0,
            stdout: [
              'HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\Sol\\Capabilities',
              '    ApplicationName    REG_SZ    Sol',
              '',
              'HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\Sol\\shell\\open\\command',
              '    (Default)    REG_SZ    "C:\\Users\\TestUser\\AppData\\Local\\SolBrowser\\current\\sol.exe"',
            ].join('\n'),
            stderr: '',
          };
        }
        return { code: 1, stdout: '', stderr: '' };
      },
    });
    const sol = (await discoverWindows(deps)).find((b) => b.name === 'Sol');
    expect(sol?.id.startsWith('custom:')).toBe(true);
    expect(sol?.versionDir).toBeUndefined();
    expect(sol?.userDataDir).toBe('C:\\Users\\TestUser\\AppData\\Local\\Sol\\User Data');
  });

  it('понимает реестр на русской Windows: «(По умолчанию)» вместо «(Default)»', async () => {
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\ilo\\chrome.exe': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\ilo\\chrome.dll': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\ilo\\User Data\\Local State': '{}',
      },
      exec: async (cmd, args) => {
        if (cmd === 'reg' && args[1].startsWith('HKCU\\')) {
          return {
            code: 0,
            stdout: [
              'HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\ilo',
              '    (По умолчанию)    REG_SZ    ilo',
              '',
              'HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\ilo\\shell\\open\\command',
              '    (По умолчанию)    REG_SZ    "C:\\Users\\TestUser\\AppData\\Local\\Programs\\ilo\\chrome.exe"',
            ].join('\n'),
            stderr: '',
          };
        }
        return { code: 1, stdout: '', stderr: '' };
      },
    });
    const ilo = (await discoverWindows(deps)).find((b) => b.name === 'ilo');
    expect(ilo?.id.startsWith('custom:')).toBe(true);
    expect(ilo?.userDataDir).toBe('C:\\Users\\TestUser\\AppData\\Local\\ilo\\User Data');
  });

  it('пропускает приложения на Electron и находит профиль по имени папки', async () => {
    const reg = (name: string, exe: string) =>
      [
        `HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\${name}`,
        `    (Default)    REG_SZ    ${name}`,
        '',
        `HKEY_CURRENT_USER\\SOFTWARE\\Clients\\StartMenuInternet\\${name}\\shell\\open\\command`,
        `    (Default)    REG_SZ    "${exe}"`,
        '',
      ].join('\n');
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Luma Browser\\Luma.exe': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Luma Browser\\electron_wer.dll': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Luma Browser\\icudtl.dat': 'x',
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Ardia\\Ardia.exe': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Ardia\\chrome.dll': PE_X64,
        'C:\\Users\\TestUser\\AppData\\Local\\Ardia WebUI\\Chromium\\Local State': '{}',
      },
      exec: async (cmd, args) => {
        if (cmd === 'reg' && args[1].startsWith('HKCU\\')) {
          return {
            code: 0,
            stdout:
              reg('Luma', 'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Luma Browser\\Luma.exe') +
              reg('Ardia', 'C:\\Users\\TestUser\\AppData\\Local\\Programs\\Ardia\\Ardia.exe'),
            stderr: '',
          };
        }
        return { code: 1, stdout: '', stderr: '' };
      },
    });
    const found = await discoverWindows(deps);
    expect(found.some((b) => b.name === 'Luma')).toBe(false);
    expect(found.find((b) => b.name === 'Ardia')?.userDataDir).toBe(
      'C:\\Users\\TestUser\\AppData\\Local\\Ardia WebUI\\Chromium',
    );
  });

  it('adds a custom browser and guesses User Data', async () => {
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        'C:\\Portable\\CustomEdge\\Application\\msedge.exe': PE_X64,
        'C:\\Portable\\CustomEdge\\Application\\140.0.1.2\\msedge.dll': PE_X64,
        'C:\\Portable\\CustomEdge\\User Data\\Local State': '{}',
      },
    });

    const browser = await addCustom(deps, 'C:\\Portable\\CustomEdge\\Application\\msedge.exe');
    expect(browser.id.startsWith('custom:')).toBe(true);
    expect(browser.name).toBe('CustomEdge');
    expect(browser.arch).toBe('x64');
    expect(browser.version).toBe('140.0.1.2');
    expect(browser.userDataDir).toBe('C:\\Portable\\CustomEdge\\User Data');

    await expect(addCustom(deps, 'C:\\missing\\browser.exe')).rejects.toThrow();
  });

  it('returns [] on macos and linux for now', async () => {
    expect(await discover(createMemDeps({ platform: 'macos' }))).toEqual([]);
    expect(await discover(createMemDeps({ platform: 'linux' }))).toEqual([]);
  });
});
