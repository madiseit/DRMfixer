import type { PlatformId } from './releases';

export interface LocalizedText {
  ru: string;
  en: string;
}

export interface LocalizedList {
  ru: string[];
  en: string[];
}

export interface PlatformSpec {
  id: PlatformId;
  name: string;
  status: 'stable' | 'beta';
  badge: LocalizedText;
  heroCta: LocalizedText;
  packageKind: LocalizedText;
  requirements: LocalizedText;
  statusNote: LocalizedText;
  firstRunSteps?: LocalizedList;
  widevinePaths: LocalizedList;
}

export const PLATFORMS: PlatformSpec[] = [
  {
    id: 'windows',
    name: 'Windows',
    status: 'stable',
    badge: { ru: 'Основная', en: 'Primary' },
    heroCta: { ru: 'Скачать для Windows', en: 'Download for Windows' },
    packageKind: {
      ru: 'Portable (.exe), установка не нужна',
      en: 'Portable (.exe), no installation needed',
    },
    requirements: {
      ru: 'Windows 10 / 11 (x64), WebView2',
      en: 'Windows 10 / 11 (x64), WebView2',
    },
    statusNote: {
      ru: 'Проверено на Windows 11. Автообновление через Планировщик задач и трей.',
      en: 'Verified on Windows 11. Background checks via Task Scheduler and tray.',
    },
    widevinePaths: {
      ru: [
        '%LOCALAPPDATA%\\<Браузер>\\User Data\\WidevineCdm\\<версия>\\ (основной способ)',
        '<Папка браузера>\\Application\\<версия>\\WidevineCdm\\ (встроенный модуль донора)',
      ],
      en: [
        '%LOCALAPPDATA%\\<Browser>\\User Data\\WidevineCdm\\<version>\\ (primary path)',
        '<Browser>\\Application\\<version>\\WidevineCdm\\ (bundled donor path)',
      ],
    },
  },
  {
    id: 'macos',
    name: 'macOS',
    status: 'beta',
    badge: { ru: 'Бета', en: 'Beta' },
    heroCta: { ru: 'Скачать для macOS', en: 'Download for macOS' },
    packageKind: {
      ru: 'Образ диска (.dmg), без подписи Apple',
      en: 'Disk image (.dmg), unsigned Apple build',
    },
    requirements: {
      ru: 'macOS 12+ (Apple Silicon или Intel)',
      en: 'macOS 12+ (Apple Silicon or Intel)',
    },
    statusNote: {
      ru: 'Экспериментальная сборка (бета): собирается для Apple Silicon/Intel, на живом Mac ещё не проверялась.',
      en: 'Experimental beta build: compiled for Apple Silicon/Intel, not yet verified on Mac hardware.',
    },
    firstRunSteps: {
      ru: [
        'Перетащите DRMfixer.app в «Программы». Приложение без сертификата Apple, поэтому macOS покажет предупреждение.',
        'Откройте через правый клик по DRMfixer.app → «Открыть» → ещё раз «Открыть» (или «Системные настройки» → «Конфиденциальность и безопасность» → «Открыть всё равно»).',
        'Либо снимите карантин в терминале: xattr -dr com.apple.quarantine /Applications/DRMfixer.app',
      ],
      en: [
        'Drag DRMfixer.app into Applications. The build is not Apple-notarized, so Gatekeeper will warn on first launch.',
        'Right-click DRMfixer.app → Open → Open again (or System Settings → Privacy & Security → Open Anyway).',
        'Or clear quarantine in Terminal: xattr -dr com.apple.quarantine /Applications/DRMfixer.app',
      ],
    },
    widevinePaths: {
      ru: [
        '~/Library/Application Support/<Браузер>/WidevineCdm/<версия>/ (например, Google/Chrome)',
        '<App>.app/Contents/Frameworks/<Framework>.framework/Versions/<версия>/Libraries/WidevineCdm/',
      ],
      en: [
        '~/Library/Application Support/<Browser>/WidevineCdm/<version>/ (e.g. Google/Chrome)',
        '<App>.app/Contents/Frameworks/<Framework>.framework/Versions/<version>/Libraries/WidevineCdm/',
      ],
    },
  },
  {
    id: 'linux',
    name: 'Linux',
    status: 'beta',
    badge: { ru: 'Бета', en: 'Beta' },
    heroCta: { ru: 'Скачать для Linux', en: 'Download for Linux' },
    packageKind: {
      ru: 'AppImage (сделать исполняемым через chmod +x)',
      en: 'AppImage (mark executable with chmod +x)',
    },
    requirements: {
      ru: 'Linux x64 (WebKitGTK, FUSE для AppImage)',
      en: 'Linux x64 (WebKitGTK, FUSE for AppImage)',
    },
    statusNote: {
      ru: 'Экспериментальная сборка (бета): собирается в CI, на реальных дистрибутивах ещё не проверялась.',
      en: 'Experimental beta build: built in CI, not yet verified on Linux hardware.',
    },
    firstRunSteps: {
      ru: [
        'Сделайте файл исполняемым: chmod +x DRMfixer*.AppImage',
        'Запустите: ./DRMfixer*.AppImage',
      ],
      en: [
        'Make the binary executable: chmod +x DRMfixer*.AppImage',
        'Run it: ./DRMfixer*.AppImage',
      ],
    },
    widevinePaths: {
      ru: [
        '~/.config/<браузер>/WidevineCdm/<версия>/ + файл-подсказка latest-component-updated-widevine-cdm',
        '/opt/google/chrome/WidevineCdm/ (встроенный модуль Chrome)',
      ],
      en: [
        '~/.config/<browser>/WidevineCdm/<version>/ + hint file latest-component-updated-widevine-cdm',
        '/opt/google/chrome/WidevineCdm/ (bundled Chrome path)',
      ],
    },
  },
];
