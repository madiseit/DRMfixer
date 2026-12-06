import { describe, expect, it } from 'vitest';
import { basename, dirname, expandPath, join, joinFor, normalize } from '../src/paths';
import { createMemDeps } from './helpers/memDeps';

describe('paths', () => {
  it('normalizes mixed slashes on windows paths with backslashes', () => {
    expect(normalize('C:/Program Files\\Google//Chrome/./Application/../Application')).toBe(
      'C:\\Program Files\\Google\\Chrome\\Application',
    );
    expect(normalize('C:\\')).toBe('C:\\');
    expect(normalize('\\\\server\\share\\a\\..\\b/c')).toBe('\\\\server\\share\\b\\c');
    expect(normalize('a/b/c', 'windows')).toBe('a\\b\\c');
  });

  it('normalizes posix paths with forward slashes', () => {
    expect(normalize('/Applications/Google Chrome.app/Contents/../Contents/MacOS')).toBe(
      '/Applications/Google Chrome.app/Contents/MacOS',
    );
    expect(normalize('/')).toBe('/');
    expect(normalize('a\\b/c', 'linux')).toBe('a/b/c');
    expect(normalize('')).toBe('.');
  });

  it('joins segments with mixed slashes', () => {
    expect(join('C:\\Program Files', 'Google/Chrome', 'Application')).toBe(
      'C:\\Program Files\\Google\\Chrome\\Application',
    );
    expect(join('C:/Users/Test/', '/AppData\\Local')).toBe('C:\\Users\\Test\\AppData\\Local');
    expect(join('/opt/google', 'chrome/', 'WidevineCdm')).toBe('/opt/google/chrome/WidevineCdm');
    expect(joinFor('windows', 'a', 'b/c')).toBe('a\\b\\c');
  });

  it('extracts dirname and basename across platforms', () => {
    expect(dirname('C:\\Program Files\\Google\\chrome.exe')).toBe('C:\\Program Files\\Google');
    expect(dirname('C:\\chrome.exe')).toBe('C:\\');
    expect(dirname('C:\\')).toBe('C:\\');
    expect(dirname('/usr/bin/chromium')).toBe('/usr/bin');
    expect(dirname('/chromium')).toBe('/');
    expect(dirname('file.txt')).toBe('.');

    expect(basename('C:\\Program Files\\Google\\chrome.exe')).toBe('chrome.exe');
    expect(basename('C:\\Program Files\\Google\\chrome.exe', '.exe')).toBe('chrome');
    expect(basename('/usr/bin/chromium/')).toBe('chromium');
    expect(basename('C:\\')).toBe('');
    expect(basename('/')).toBe('');
  });

  it('expands %VAR% and ~ using deps.env', () => {
    const winDeps = createMemDeps({
      platform: 'windows',
      homeDir: 'C:\\Users\\Alice',
      env: { LOCALAPPDATA: 'C:\\Users\\Alice\\AppData\\Local' },
    });

    expect(expandPath('%LOCALAPPDATA%/imput/Helium', winDeps.env)).toBe(
      'C:\\Users\\Alice\\AppData\\Local\\imput\\Helium',
    );
    expect(expandPath('~/Desktop/test', winDeps.env)).toBe('C:\\Users\\Alice\\Desktop\\test');
    expect(expandPath('~', winDeps.env)).toBe('C:\\Users\\Alice');
    expect(expandPath('%UNKNOWN_VAR%/foo', winDeps.env)).toBe('%UNKNOWN_VAR%\\foo');

    const macDeps = createMemDeps({
      platform: 'macos',
      homeDir: '/Users/alice',
    });
    expect(expandPath('~/Library/Application Support/Helium', macDeps.env)).toBe(
      '/Users/alice/Library/Application Support/Helium',
    );
  });
});
