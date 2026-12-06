# Сборка DRMfixer на macOS

Собрать установщик для macOS можно только на Mac. Проверка идёт в два этапа: сначала сборка, потом проверка на живой машине.

## Что нужно один раз
1. Xcode Command Line Tools: `xcode-select --install`
2. Rust: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`, затем перезапустить терминал.
3. Node.js 24 и pnpm: `brew install node pnpm` (либо `corepack enable`).

## Сборка
```bash
git clone <адрес репозитория> DRMfixer
cd DRMfixer
pnpm install
cd app
pnpm tauri build --bundles dmg
```
Готовый файл лежит в `app/src-tauri/target/release/bundle/dmg/`. На Mac с чипом Apple получится сборка для arm64, на Intel для x64. Если нужны обе, соберите на каждом, либо запустите «Release» вручную в GitHub Actions (там уже есть обе).

## Первый запуск без подписи
Сборка не подписана сертификатом Apple, поэтому macOS предупредит. Откройте приложение так:
- правый клик по DRMfixer в «Программах», затем «Открыть», затем ещё раз «Открыть», или
- в терминале: `xattr -dr com.apple.quarantine /Applications/DRMfixer.app`

## Что проверить на Mac (только чтение, пока не уверены)
1. В списке видны установленные браузеры (Chrome, Edge, Brave и другие).
2. Chrome или Edge показаны как источник защищённого видео, версия модуля читается.
3. Кнопка включения для браузера без защиты ставит модуль, после перезапуска браузера на странице проверки защищённое видео работает.
4. Запланированное обновление: `launchctl print gui/$(id -u)/com.madiseit.drmfixer.repair`.
5. Удаление возвращает всё как было.

Ошибки и расхождения пришлите вместе с логом: `~/Library/Logs/com.madiseit.drmfixer/`.

## Linux
Собирается автоматически в GitHub Actions (AppImage, Ubuntu 22.04). Локально собирать не обязательно.
