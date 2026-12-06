import type { DonorView, TargetView } from '@/platform/coreApi';

export const MOCK_SOURCE_NAME = 'Chrome';

export const MOCK_DONORS: DonorView[] = [
  {
    id: 'chrome',
    name: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
  },
  {
    id: 'edge',
    name: 'Microsoft Edge',
    cdmVersion: '4.10.3112.1',
  },
];

export const MOCK_TARGETS: TargetView[] = [
  {
    id: 'helium',
    name: 'Helium',
    exePath: 'C:\\Users\\Dev\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe',
    iconHint: 'helium',
    status: 'ok',
    enabled: true,
    adopted: false,
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\imput\\Helium\\User Data\\WidevineCdm\\4.10.3112.0',
  },
  {
    id: 'ungoogled-chromium',
    name: 'Ungoogled Chromium',
    exePath: '',
    iconHint: 'ungoogled-chromium',
    status: 'needs-restart',
    enabled: true,
    adopted: false,
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\Chromium\\User Data\\WidevineCdm\\4.10.3112.0',
  },
  {
    id: 'waterfox',
    name: 'Waterfox',
    exePath: '',
    iconHint: 'waterfox',
    status: 'off',
    enabled: false,
    adopted: false,
    sourceName: 'Google Chrome',
    cdmVersion: '4.10.3112.0',
    filePath: 'C:\\Users\\Dev\\AppData\\Local\\Chromium\\User Data\\WidevineCdm\\4.10.3112.0',
  },
];
