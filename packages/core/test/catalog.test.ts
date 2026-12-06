import { describe, expect, it } from 'vitest';
import { loadBrowserCatalog } from '../src/catalog';

const EXPECTED_IDS = [
  'chrome',
  'chrome-beta',
  'chrome-dev',
  'chrome-canary',
  'edge',
  'brave',
  'vivaldi',
  'opera',
  'yandex',
  'helium',
  'ungoogled-chromium',
  'thorium',
  'supermium',
  'cromite',
  'chromium',
];

describe('browser catalog', () => {
  it('loads and validates all 15 expected browsers', () => {
    const catalog = loadBrowserCatalog();
    const ids = catalog.map((b) => b.id);
    for (const expected of EXPECTED_IDS) {
      expect(ids).toContain(expected);
    }
    expect(catalog.find((b) => b.id === 'opera')?.versionDirLayout).toBe('root');
    expect(catalog.find((b) => b.id === 'yandex')?.versionDirLayout).toBe('application');
    expect(catalog.find((b) => b.id === 'helium')?.windows?.exe).toBe('chrome.exe');
    expect(catalog.find((b) => b.id === 'chrome')?.macos?.framework).toBe('Google Chrome Framework');
    expect(catalog.find((b) => b.id === 'chrome')?.linux?.installDirs).toContain('/opt/google/chrome');
  });
});
