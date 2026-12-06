import { describe, expect, it } from 'vitest';
import { compareVersions, isVersionDirName, parseVersion } from '../src/version';

describe('version', () => {
  it('parses 4-part versions', () => {
    expect(parseVersion('158.0.8127.91')).toEqual([158, 0, 8127, 91]);
    expect(parseVersion('0.22.6.1')).toEqual([0, 22, 6, 1]);
    expect(parseVersion('4.10.3112.0')).toEqual([4, 10, 3112, 0]);
  });

  it('rejects invalid versions', () => {
    expect(parseVersion('158.0.8127')).toBeNull();
    expect(parseVersion('158.0.8127.91.1')).toBeNull();
    expect(parseVersion('v158.0.8127.91')).toBeNull();
    expect(parseVersion('158.0.8127.91-beta')).toBeNull();
    expect(parseVersion('WidevineCdm')).toBeNull();
    expect(parseVersion('')).toBeNull();
  });

  it('validates directory names', () => {
    expect(isVersionDirName('158.0.8127.91')).toBe(true);
    expect(isVersionDirName('4.10.3112.0')).toBe(true);
    expect(isVersionDirName('locales')).toBe(false);
    expect(isVersionDirName('1.2.3')).toBe(false);
  });

  it('compares versions numerically rather than lexicographically', () => {
    expect(compareVersions('158.0.9.0', '158.0.10.0')).toBe(-1);
    expect(compareVersions('158.0.10.0', '158.0.9.0')).toBe(1);
    expect(compareVersions('4.10.3112.0', '4.10.3112.0')).toBe(0);
    expect(compareVersions('0.22.6.1', '0.22.6.2')).toBe(-1);
    expect(() => compareVersions('invalid', '1.0.0.0')).toThrow();
  });
});
