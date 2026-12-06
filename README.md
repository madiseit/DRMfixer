# DRMfixer

**Защищённое видео в любом браузере.**  
*Protected video in any browser.*

Сайт / Website: [drmfixer.madiseit.com](https://drmfixer.madiseit.com)

Включает защищённое видео (DRM, Widevine) в браузерах, где оно не работает, и следит, чтобы оно не слетало после обновлений.

## Скачать и запустить

| Система | Файл |
| --- | --- |
| Windows | [DRMfixer.exe](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer.exe) |
| macOS, Apple Silicon (бета) | [DRMfixer-macos-arm64.dmg](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer-macos-arm64.dmg) |
| macOS, Intel (бета) | [DRMfixer-macos-x64.dmg](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer-macos-x64.dmg) |
| Linux (бета) | [DRMfixer-linux-x64.AppImage](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer-linux-x64.AppImage) |

Все версии и контрольные суммы: [Releases](https://github.com/madiseit/DRMfixer/releases). Скачайте файл для вашей системы и запустите.
Включите переключатель у нужного браузера и перезапустите браузер.
Программа не требует установки и прав администратора.
Включение «Следить в фоне» копирует программу в `%LOCALAPPDATA%\DRMfixer` и создаёт задачу в планировщике.
Закройте браузер, если видео играло в фоне: приложение спросит само.

## Видео не играет, а в Chrome всё работает?

Фильмы, сериалы, музыка и трансляции в интернете часто защищены от копирования. Эта защита называется **DRM**. Чтобы браузер мог показать такое видео, ему нужен специальный модуль, который называется **Widevine**.

В Chrome и Edge этот модуль уже встроен. А во многих других браузерах на основе Chromium (Helium, Thorium, ungoogled-chromium и похожих) его нет. Тогда вместо видео вы видите чёрный экран или сообщение вроде «Playback of protected content is not enabled», «Не удалось воспроизвести защищённое видео», «Требуется Widevine».

**Что делает DRMfixer.** Берёт модуль Widevine из Chrome, Edge или другого браузера, который уже стоит на вашем компьютере, и подключает его к тому браузеру, где видео не играет. Ничего не скачивается из интернета. Включили переключатель, перезапустили браузер, и видео играет.

**Чтобы не слетало.** Браузеры обновляются, и подключённый модуль может пропасть или устареть. DRMfixer сам проверяет это при входе в систему и раз в неделю и тихо чинит.

Полные тексты (RU/EN, вопросы и ответы): [docs/copy.md](docs/copy.md).

## Что будет работать

- Обычно работает: YouTube (фильмы и защищённый контент), Spotify в браузере, Crunchyroll, Deezer и многие другие сервисы.
- Может не работать или показывать низкое качество: Netflix, Prime Video, Disney+ и похожие. Им нужен браузер, прошедший сертификацию, а DRMfixer даёт программный уровень защиты (L3). Обойти это нельзя, и мы не пытаемся.

**Zen и другие браузеры на Firefox** (Waterfox, Floorp, LibreWolf) тоже видны в списке. Если у Zen нет модуля, включите переключатель, и DRMfixer положит проверенный модуль в профиль. Поддержка экспериментальная: часть сайтов может отклонять лицензию независимо от модуля.

**Платформы.** Основная платформа Windows. Сборки для macOS и Linux экспериментальные, инструкция для macOS: [docs/build-macos.md](docs/build-macos.md).

DRMfixer **не снимает DRM, не получает ключи и не скачивает модуль из интернета**. Он копирует между браузерами на вашем компьютере тот же подписанный Google модуль, которым пользуется Chrome, и проверяет подпись перед каждым копированием.

## Разработка

Стек: Tauri 2 + TypeScript (ядро в `packages/core`, интерфейс в `app/`).
- `pnpm dev:ui`: запуск интерфейса в браузере (Vite + моки)
- `pnpm dev`: запуск Tauri-приложения
- `pnpm test`: запуск тестов (`vitest`)
- `pnpm lint`: проверка ESLint
- `pnpm typecheck`: проверка типов TypeScript
- `pnpm build`: сборка приложения (`tauri build --no-bundle`)

## Автор

**madiseit** · [madiseit.com](https://madiseit.com)

Лицензия: MIT. Условия использования и обращения правообладателей: [docs/terms.md](docs/terms.md). Приватность: [docs/privacy.md](docs/privacy.md).

---

Widevine является товарным знаком Google LLC. Chrome, Edge и другие названия принадлежат их владельцам. DRMfixer независимый проект, он не связан с Google и другими упомянутыми компаниями и не одобрен ими.
