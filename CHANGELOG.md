## 0.2.1 (2026-12-07)

### Русский

- Zen и другие браузеры на Gecko с собственным рабочим модулем больше не подменяются: они показываются в строке «DRM уже есть, чинить нечего».
- Firefox без установленной программы, у которого остался только профиль, не попадает в список.
- Новые скриншоты с иконками браузеров, английский README первым.
- Известное ограничение: некоторые сервисы, например Кинопоиск, могут отказывать Zen независимо от модуля.

### English

- Zen and other Gecko browsers that already have a working module of their own are no longer replaced. They appear in the "Already have DRM, nothing to fix" line.
- Firefox that is uninstalled but left a profile behind no longer shows up in the list.
- New screenshots with browser icons, English README first.
- Known limitation: some services, for example Kinopoisk, may reject Zen regardless of the module.

## 0.2.0 (2026-12-07)

### Русский

- Список показывает все браузеры на компьютере, в том числе портативные и малоизвестные. Те, у кого DRM уже есть, вынесены в отдельную строку «DRM уже есть, чинить нечего».
- Поиск браузеров работает и на Windows с русским языком: реестр читается в UTF-8.
- Находит форки Chromium без версионной папки и с нестандартной папкой профиля. Приложения на Electron не считаются браузерами.
- Zen и другие браузеры на Gecko (Waterfox, Floorp, LibreWolf) появились в списке. Для Zen поддержка экспериментальная: на некоторых сайтах лицензия может быть отклонена, и замена модуля не поможет.
- Firefox без установленной программы, у которого остался только старый профиль, больше не попадает в список.
- Быстрая загрузка списка (около секунды) за счёт кэша проверенных библиотек.
- Исправлена ошибка, из-за которой не сохранялись настройки и не переключалась тема.
- Добавлены сборки для macOS и Linux (экспериментально).

### English

- The list now shows every browser on the computer, including portable and little-known ones. Browsers that already have DRM are grouped in a separate line: "Already have DRM, nothing to fix".
- Browser discovery works on non-English Windows: the registry is read as UTF-8.
- Finds Chromium forks without a version folder or with a non-standard profile folder. Electron apps are not treated as browsers.
- Zen and other Gecko browsers (Waterfox, Floorp, LibreWolf) now appear in the list. Zen support is experimental: some sites may still reject the license, and swapping the module will not help there.
- Firefox that is uninstalled but left an old profile behind no longer shows up in the list.
- Faster list loading (about one second) thanks to a cache of verified libraries.
- Fixed settings not being saved and the theme not switching.
- Added macOS and Linux builds (experimental).

## 0.1.0 (2026-12-06)

### Русский

- Первый выпуск DRMfixer для Windows.
- Копирование установленного модуля Widevine из Chrome, Edge и других обнаруженных браузеров на Chromium.
- Автопроверка и восстановление при входе в систему и раз в неделю.
- Интерфейс на 12 языках.
- Используется программный уровень защиты L3. Netflix, Prime Video и Disney+ могут не работать или ограничивать качество; macOS, Linux, Zen и Firefox не поддерживаются.

### English

- First DRMfixer release for Windows.
- Copies the installed Widevine component from Chrome, Edge, and other detected Chromium browsers.
- Automatically checks and repairs at sign-in and once a week.
- Interface available in 12 languages.
- Uses software-level L3 protection. Netflix, Prime Video, and Disney+ may not work or may limit quality; macOS, Linux, Zen, and Firefox are not supported.
